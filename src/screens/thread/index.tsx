import {
    threadOpeningRuntimeState,
    useThreadOpeningRuntime,
} from '@/services/telemetry/thread-opening-runtime';
import {
    threadOpeningPolicyApplied,
    threadOpeningSelectionPending,
} from '@/services/telemetry/thread-opening-composer';
import {
    beginThreadOpening,
    threadOpening,
    threadOpeningScope,
} from '@/services/telemetry/thread-opening';
import {
    threadOpeningReadinessOutcome,
    type ThreadOpeningReadiness,
} from '@/services/telemetry/thread-opening-readiness';
import {
    composerResourcesAvailable,
    selectedComposerModelDisplay,
} from '@/client/composer-resources';
import { dispatchComposerCatalog, useComposerCatalog } from '@/client/composer-catalog';
import type { ComposerReplyTarget } from '@/client/generated/composer_reply_target';
import { matchesWorkflowTarget } from '@/services/threads/conversation/workflow-message';
import { beginMessageDeletion } from '@/client/message-deletion';
import { artifactActionPresentation } from '@/services/artifacts/mobile-action-state';
import { useThreadArtifacts } from '@/client/thread-artifacts';
import {
    beginComposerOperation,
    composerSnapshot,
    dispatchComposer,
    completeComposerOperation,
    composerOperationPlan,
    useComposerPublication,
    type ComposerOperationIdentity,
} from '@/client/composer';
import { dispatchNavigation, navigationSnapshot } from '@/client/navigation';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { router, useFocusEffect, useNavigation, usePathname } from 'expo-router';
import { CALL_BANNER_HEIGHT, useCallBanner } from '@/components/calls';
import { useTranslation } from 'react-i18next';
import { type LayoutChangeEvent, Text, View, type ViewInstance } from 'react-native';
import { KeyboardGestureArea, KeyboardStickyView } from 'react-native-keyboard-controller';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useKeyboardChatComposerInset } from '@legendapp/list/keyboard';
import type { LegendListRef } from '@legendapp/list/react-native';
import { customAlphabet } from 'nanoid';

import {
    pioneerClient,
    mobileClientBinding,
    type ComposerSkillChip,
    type ComposerMentionCandidate,
    type ComposerSkillPickerProjection,
    type Thread,
    type VoiceTurnContext,
} from '@/client';
import Spinner from '@/components/feedback/spinner';
import {
    ThreadComposer,
    THREAD_COMPOSER_MIN_INPUT_HEIGHT,
} from '@/components/thread/composer/thread-composer';
import type { ArtifactRef } from '@/client/generated/timeline_snapshot';
import { ArtifactMedia } from '@/components/thread/timeline/rows/generated-media-row';
import { ThreadTimeline } from '@/components/thread/timeline/thread-timeline';
import {
    DEFAULT_TIMELINE_PRESENTATION_CONTEXT,
    TASK_CHILD_TIMELINE_PRESENTATION_CONTEXT,
} from '@/components/thread/timeline/timeline-grouping';
import { useActiveThread } from '@/hooks/use-active-thread';
import { useGateway } from '@/hooks/use-gateway';
import { useThreadTimelineBlocksQuery } from '@/hooks/use-thread-timeline-blocks-query';
import { composerSubmissionPlanForProvider } from '@/services/providers/cli-runtime';
import { speechSelection } from '@/services/providers/model-selector';
import { useTimelineSelector } from '@/hooks/use-timeline-selector';
import { timelineIndex } from '@/client/timeline-index';
import { projectAgentActionCapabilities } from '@/services/threads/agent-capabilities';
import type { TimelineRow } from '@/services/threads/conversation/timeline';
import {
    MobileVoiceCaptureError,
    type MobileVoiceCaptureSession,
    startMobileVoiceCapture,
} from '@/services/voice/mobile-capture';
import { resolveVoiceComposerAvailability } from '@/services/voice-input/composer';
import {
    cancelMobileArtifactDownload,
    downloadAndShareMobileArtifact,
    openMobileArtifact,
} from '@/services/artifacts/mobile-actions';
import { registerThreadFileIntent, releaseThreadFileIntent } from '@/services/thread-files/intent';
import { useActiveThreadStore } from '@/stores/active-thread';
import { WorkflowDraftScope, pruneWorkflowForms } from '@/components/thread/workflow-form-drafts';
import { useGatewayStore } from '@/stores/gateway';
import { useThreadTreeStore } from '@/stores/thread-tree';
import { useWorkspaceStore } from '@/stores/workspace';
import { useThreadCapabilities, retryThreadCapabilities } from '@/client/thread-capabilities';
import {
    MessageMutationModal,
    type MessageMutationTarget,
} from '@/components/thread/timeline/message-mutation-modal';
import { useThreadMembers } from '@/client/thread-members';
import { ThreadActionsSheet } from '@/components/overlays/thread-actions';

type ThreadScreenProps = {
    openingAttempt?: number | null;
    threadId: string;
    initialThread?: Thread | null;
    taskChildThread?: boolean;
    threadActionsOpen?: boolean;
    onThreadActionsClose?: () => void;
    onOpenMembers?: () => void;
};

const THREAD_COMPOSER_INPUT_NATIVE_ID = 'thread-composer-input';
const STICKY_KEYBOARD_OFFSET_CLOSED = 0;
const EMPTY_MCP_SERVER_ID_BY_NAME: Readonly<Record<string, string>> = {};
const EMPTY_SKILL_PICKER: ComposerSkillPickerProjection = { packs: [], standalone: [] };
const VOICE_TURN_ID_LEN = 21;
const VOICE_TURN_ID_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz1234567890';
const generateArtifactOperationId = customAlphabet(VOICE_TURN_ID_ALPHABET, VOICE_TURN_ID_LEN);

const ThreadScreen = ({
    threadId,
    openingAttempt = null,
    initialThread = null,
    taskChildThread = false,
    threadActionsOpen = false,
    onThreadActionsClose,
    onOpenMembers,
}: ThreadScreenProps) => {
    const { t } = useTranslation('threads');
    const openingNavigation = useNavigation();
    const { theme, rt } = useUnistyles();

    const [focused, setFocused] = useState(false);
    const [messageMutationTarget, setMessageMutationTarget] =
        useState<MessageMutationTarget | null>(null);

    const treeSnapshot = useThreadTreeStore((state) => state.snapshot);
    const currentPrincipalId = useGatewayStore((state) => state.sessionPrincipalId);

    const activeWorkspaceId = useWorkspaceStore((state) => state.activeWorkspaceId);

    const thread = treeSnapshot?.threads_by_id[threadId] ?? null;
    const activeThread = thread ?? initialThread ?? null;
    const { connectionId, connectionState } = useGateway();

    const {
        snapshot,
        loading,
        error,
        sending,
        turnCancelling,
        composerError,
        composerText,
        composerAttachments,
        composerCapabilities,
        composerSkillSelections,
        composerReplyTarget,
        composerSelectedMentions,
        connected,
        canSend,
        hasInFlightTurn,
        canStopTurn,
        composerSelectedMode,
        composerSelectedProvider,
        composerSelectedModel,
        composerSelectedReasoningEffort,
        composerSelectedPermissionMode,
        defaultComposerSelectionLoading,
        composerModelManuallySelected,
        open,
        sendText,
        stopTurn,
        setComposerText,
        setExpandedKeys,
    } = useActiveThread(activeThread, activeWorkspaceId, focused, threadId, openingAttempt);

    const dismissedSteerErrorGeneration = useActiveThreadStore(
        (state) => state.dismissedSteerErrorGeneration,
    );
    const dismissedVoiceErrorGeneration = useActiveThreadStore(
        (state) => state.dismissedVoiceErrorGeneration,
    );
    const syncComposerModelSelection = useActiveThreadStore(
        (state) => state.syncComposerModelSelection,
    );
    const setComposerPermissionModeSwitcherOpen = useActiveThreadStore(
        (state) => state.setComposerPermissionModeSwitcherOpen,
    );
    const removeComposerAttachment = useActiveThreadStore(
        (state) => state.removeComposerAttachment,
    );
    const removeComposerCapability = useActiveThreadStore(
        (state) => state.removeComposerCapability,
    );
    const setComposerModeSwitcherOpen = useActiveThreadStore(
        (state) => state.setComposerModeSwitcherOpen,
    );
    const setComposerMode = useActiveThreadStore((state) => state.setComposerMode);
    const composerModeNotice = useActiveThreadStore((state) => state.composerModeNotice);
    const dismissComposerModeNotice = useActiveThreadStore(
        (state) => state.dismissComposerModeNotice,
    );
    const setComposerReplyTarget = useActiveThreadStore((state) => state.setComposerReplyTarget);
    const clearComposerReplyTarget = useActiveThreadStore(
        (state) => state.clearComposerReplyTarget,
    );
    const selectComposerMention = useActiveThreadStore((state) => state.selectComposerMention);
    const removeComposerMention = useActiveThreadStore((state) => state.removeComposerMention);
    const visibleSnapshot = snapshot?.thread_id === threadId ? snapshot : null;
    const visibleThreadId = visibleSnapshot?.thread_id ?? threadId;
    const draftScope = useGatewayStore((s) =>
        s.sessionId && s.sessionPrincipalId
            ? JSON.stringify([s.registry.active_gateway_id, s.sessionPrincipalId, s.sessionId])
            : null,
    );
    useEffect(() => {
        if (visibleSnapshot)
            pruneWorkflowForms(
                draftScope,
                visibleSnapshot.thread_id,
                visibleSnapshot.pending_requests,
            );
    }, [draftScope, visibleSnapshot]);
    const composerPublication = useComposerPublication(visibleThreadId);
    const workflowId = composerReplyTarget?.workflow_request_id;
    const workflowReply = !!workflowId;
    const replyRequest = workflowId
        ? visibleSnapshot?.pending_requests.find((request) => request.request_id === workflowId)
        : null;
    const workflowStale =
        workflowReply && !matchesWorkflowTarget(composerReplyTarget, replyRequest);
    const composerMode = workflowReply ? 'Message' : composerSelectedMode;
    const policy =
        composerPublication?.mode_policy?.mode === composerMode
            ? composerPublication.mode_policy
            : undefined;
    const messageMode = policy ? !policy.uses_model : composerMode === 'Message';
    const agentMode = policy?.allows_tools ?? composerMode === 'Agent';
    const allowsSteering =
        !workflowReply &&
        !composerReplyTarget?.workflow_quote &&
        (policy?.allows_steering ?? (agentMode || messageMode));
    const speechMode = composerMode === 'Speech';
    const allowsAttachments = policy?.allows_attachments ?? !speechMode;
    const speech = speechMode ? speechSelection(composerPublication) : null;
    const showsPermissions = policy?.shows_permissions ?? agentMode;
    const askMode = composerMode === 'Chat';
    const videoMode = composerMode === 'Video';
    const imageMode = composerMode === 'Image';
    const invalidImageAttachment =
        (speechMode && composerAttachments.length > 0) ||
        ((imageMode || videoMode) &&
            composerAttachments.some((attachment) => attachment.kind !== 'Image'));
    const composerModeLabel = t(`mode${composerMode ?? 'Message'}Label` as const);
    const targets = agentMode || askMode ? composerPublication?.targets : null;
    const remote = targets?.saved;
    const remoteModel = remote?.destination;
    const planProvider = remote ? (remoteModel?.provider ?? null) : composerSelectedProvider;
    const renderedComposerSubmissionPlan = useMemo(
        () =>
            composerSubmissionPlanForProvider(
                messageMode ? null : planProvider,
                composerText,
                composerAttachments.length > 0,
                agentMode ? composerCapabilities : [],
            ),
        [
            composerAttachments.length,
            composerCapabilities,
            planProvider,
            composerText,
            agentMode,
            messageMode,
        ],
    );
    const timelineRef = useRef<LegendListRef>(null);
    const composerRef = useRef<ViewInstance>(null);
    const [composerHeight, setComposerHeight] = useState(THREAD_COMPOSER_MIN_INPUT_HEIGHT);
    const [voiceLevel, setVoiceLevel] = useState(0);
    const [voiceCaptureBusy, setVoiceCaptureBusy] = useState(false);
    const [voiceThreadId, setVoiceThreadId] = useState(visibleThreadId);
    if (voiceThreadId !== visibleThreadId) {
        setVoiceThreadId(visibleThreadId);
        setVoiceCaptureBusy(false);
        setVoiceLevel(0);
    }
    const voiceMountedRef = useRef(true);
    const voiceOperationRef = useRef<ComposerOperationIdentity | null>(null);
    const voiceScopeRef = useRef(visibleThreadId);
    const ownsVoiceCapture = useCallback((identity: ComposerOperationIdentity) => {
        const owner = voiceOperationRef.current;
        return (
            voiceMountedRef.current &&
            voiceScopeRef.current === identity.thread_id &&
            useActiveThreadStore.getState().activeComposerThreadId === identity.thread_id &&
            owner?.thread_id === identity.thread_id &&
            owner.draft_id === identity.draft_id &&
            owner.generation === identity.generation
        );
    }, []);
    const ownsVoiceOperation = useCallback(
        (identity: ComposerOperationIdentity) => {
            const current = composerSnapshot(identity.thread_id)?.operation?.identity;
            return (
                ownsVoiceCapture(identity) &&
                current?.thread_id === identity.thread_id &&
                current.draft_id === identity.draft_id &&
                current.generation === identity.generation
            );
        },
        [ownsVoiceCapture],
    );
    const voiceSessionRef = useRef<MobileVoiceCaptureSession | null>(null);
    const voiceStartPromiseRef = useRef<Promise<MobileVoiceCaptureSession> | null>(null);
    const voiceReleaseIntentRef = useRef<'commit' | 'cancel' | null>(null);

    // The composer already includes bottom padding. Leave one gap above the open keyboard.
    const keyboardOffset = rt.insets.bottom > 0 ? rt.insets.bottom - theme.space(2) : 0;
    const timelineContentBottomInset = composerHeight;

    const { contentInsetEndAdjustment, onComposerLayout } = useKeyboardChatComposerInset(
        timelineRef,
        composerRef,
        THREAD_COMPOSER_MIN_INPUT_HEIGHT,
    );

    const keyboardStickyOffset = useMemo(
        () => ({
            closed: STICKY_KEYBOARD_OFFSET_CLOSED,
            opened: keyboardOffset,
        }),
        [keyboardOffset],
    );
    const steerOperation =
        composerPublication?.operation?.kind === 'steer' ? composerPublication.operation : null;
    const steering =
        !!steerOperation && ['pending', 'preparing'].includes(steerOperation.status.kind);
    const steerError =
        steerOperation?.status.kind === 'failed' &&
        steerOperation.identity.generation !== dismissedSteerErrorGeneration
            ? steerOperation.status.message
            : null;
    const messageEditTarget = composerPublication?.message_edit ?? null;
    const messageEditPending =
        composerPublication?.operation?.kind === 'edit_message' &&
        ['pending', 'preparing'].includes(composerPublication.operation.status.kind);
    const messageEditError = messageEditTarget?.failed
        ? t(
              messageEditTarget.conflicted
                  ? 'timelineMessageMutationConflict'
                  : 'timelineMessageEditFailed',
          )
        : null;
    const personal =
        (thread ?? visibleSnapshot?.thread ?? initialThread)?.origin_kind === 'pioneer';
    const rootThreadId = visibleSnapshot?.root_thread_id;
    const pioneerChild =
        rootThreadId && treeSnapshot?.threads_by_id[rootThreadId]?.origin_kind === 'pioneer';
    const [mentionThread, setMentionThread] = useState<string | null>(null);
    const canMention = focused && messageMode && !personal && !workflowReply;
    if (mentionThread !== null && (!canMention || mentionThread !== visibleThreadId)) {
        setMentionThread(null);
    }
    const mentionPickerOpen = canMention && mentionThread === visibleThreadId;
    const threadMembers = useThreadMembers(
        visibleThreadId,
        mentionPickerOpen,
        visibleSnapshot?.workspace_id ?? null,
    );
    const mentionCandidates = threadMembers?.mention_candidates ?? [];

    const threadAuthorization = useThreadCapabilities(
        visibleThreadId,
        focused,
        visibleSnapshot?.workspace_id ?? null,
    );
    const isLiveDraftThread = Boolean(
        visibleSnapshot?.draft_thread_id && visibleSnapshot.draft_thread_id === visibleThreadId,
    );
    const threadTimelineBlocksQuery = useThreadTimelineBlocksQuery({
        threadId: visibleThreadId,
        enabled:
            focused && connected && !isLiveDraftThread && Boolean(visibleSnapshot?.domain_revision),
    });
    const { refetch: refetchThreadTimelineBlocks } = threadTimelineBlocksQuery;
    const composerCatalog = useComposerCatalog(
        focused &&
            connected &&
            agentMode &&
            composerSkillSelections.length > 0 &&
            composerResourcesAvailable(targets) &&
            threadAuthorization?.snapshot?.workspace?.capabilities.can_use_skills === true
            ? visibleThreadId
            : null,
        composerPublication?.draft_id ?? null,
        { kind: 'skills' },
        isLiveDraftThread ||
            threadTimelineBlocksQuery.hasLoadedPage ||
            !!threadTimelineBlocksQuery.error,
        JSON.stringify(remote?.pair ?? null),
    );
    const activeComposerSkillPicker = useMemo(
        () =>
            composerCatalog
                ? pioneerClient.composerSkillPackPicker({
                      thread_id: composerCatalog.thread_id,
                      draft_id: composerCatalog.draft_id,
                      query: '',
                  })
                : EMPTY_SKILL_PICKER,
        [composerCatalog],
    );
    const composerSkillChips = useMemo(
        () =>
            pioneerClient.composerSkillChips({
                selections: agentMode ? composerSkillSelections : [],
                picker: activeComposerSkillPicker,
            }),
        [activeComposerSkillPicker, composerSkillSelections, agentMode],
    );
    const workspaceAgentCapabilities = threadAuthorization?.snapshot?.workspace?.capabilities;
    const threadAgentCapabilities = threadAuthorization?.snapshot?.thread?.capabilities;
    const agentActionCapabilities = projectAgentActionCapabilities({
        isDraftThread: isLiveDraftThread,
        workspace: workspaceAgentCapabilities,
        thread: threadAgentCapabilities,
    });
    const permissionModeOptions = composerPublication?.permission_options ?? [];
    const canReadArtifacts = isLiveDraftThread
        ? (workspaceAgentCapabilities?.can_read_artifacts ?? false)
        : (threadAgentCapabilities?.can_read_artifacts ?? false);
    const canAttachArtifacts = isLiveDraftThread
        ? (threadAuthorization?.snapshot?.workspace?.execution_draft_policy.can_attach_artifacts ??
          false)
        : Boolean(
              threadAgentCapabilities?.can_write_artifacts &&
              threadAgentCapabilities.can_bind_artifacts,
          );
    const artifactPresentationPolicy = useMemo(
        () =>
            pioneerClient.artifactPresentationPolicy({
                can_read_artifacts: canReadArtifacts,
                can_attach_artifacts: canAttachArtifacts,
                connected,
            }),
        [canAttachArtifacts, canReadArtifacts, connected],
    );

    const handleOpenMessageRevisions = useCallback(
        (turnId: string) => {
            router.push({
                pathname: '/message-revisions',
                params: { threadId: visibleThreadId, turnId },
            });
        },
        [visibleThreadId],
    );

    const handleOpenThreadFile = useCallback(
        (turnId: string, itemId: string, href: string) => {
            if (!visibleThreadId) return;

            const intent = registerThreadFileIntent({
                threadId: visibleThreadId,
                turnId,
                itemId,
                href,
            });
            try {
                router.push({
                    pathname: '/source-file',
                    params: { intent },
                });
            } catch {
                releaseThreadFileIntent(intent);
            }
        },
        [visibleThreadId],
    );

    const artifactInput = useThreadArtifacts(
        visibleThreadId,
        focused,
        visibleSnapshot?.workspace_id ?? activeWorkspaceId,
    );
    const artifactActionStateByKey = useMemo(
        () => artifactActionPresentation(artifactInput),
        [artifactInput],
    );
    const artifactWorkspaceId = visibleSnapshot?.workspace_id ?? activeWorkspaceId;
    const [preview, setPreview] = useState<{
        threadId: string;
        workspaceId: string;
        artifact: ArtifactRef;
    } | null>(null);
    const previewImage = useCallback(
        (artifact: ArtifactRef) => {
            if (visibleThreadId && artifactWorkspaceId && artifactPresentationPolicy.can_open) {
                setPreview({
                    threadId: visibleThreadId,
                    workspaceId: artifactWorkspaceId,
                    artifact,
                });
            }
        },
        [visibleThreadId, artifactWorkspaceId, artifactPresentationPolicy.can_open],
    );
    if (
        preview &&
        (!focused ||
            !artifactPresentationPolicy.can_open ||
            preview.threadId !== visibleThreadId ||
            preview.workspaceId !== artifactWorkspaceId)
    ) {
        setPreview(null);
    }
    const handleOpenArtifact = useCallback(
        (artifactId: string, versionId: string | null = null, artifact?: ArtifactRef | null) => {
            if (!artifactWorkspaceId || !artifactPresentationPolicy.can_open) return;
            if (
                artifact?.version_id &&
                (artifact.kind === 'image' || artifact.kind === 'generated_image')
            ) {
                previewImage(artifact);
                return;
            }
            void openMobileArtifact({
                workspaceId: artifactWorkspaceId,
                artifactId,
                versionId,
                threadId: visibleThreadId,
            });
        },
        [artifactPresentationPolicy.can_open, artifactWorkspaceId, visibleThreadId, previewImage],
    );
    const handleShareArtifact = useCallback(
        (artifactId: string, versionId: string | null = null) => {
            if (!artifactWorkspaceId || !artifactPresentationPolicy.can_share) return;
            void downloadAndShareMobileArtifact(
                {
                    workspaceId: artifactWorkspaceId,
                    artifactId,
                    versionId,
                    threadId: visibleThreadId,
                },
                `artifact-${generateArtifactOperationId()}`,
            );
        },
        [artifactPresentationPolicy.can_share, artifactWorkspaceId, visibleThreadId],
    );
    const handleCancelArtifactDownload = useCallback(
        (artifactId: string, versionId: string | null, operationId: string) => {
            const action = artifactInput?.actions.find(
                (a) =>
                    a.identity.artifact_id === artifactId &&
                    (a.identity.version_id ?? null) === versionId &&
                    (a.download?.operation_id ?? '') === operationId,
            );
            if (action) cancelMobileArtifactDownload(action.identity);
        },
        [artifactInput],
    );
    const [composerMeasurement, setComposerMeasurement] = useState<{
        threadId: string;
        measured: boolean;
    } | null>(null);
    const composerMeasured =
        composerMeasurement?.threadId === visibleThreadId && composerMeasurement.measured;
    const timelineIdentityKey = visibleThreadId;
    const visibleTurnId = visibleSnapshot?.projection.in_flight_turn_id ?? null;

    const hasNativeTimelineRows = useTimelineSelector(visibleThreadId, (snapshot) =>
        Boolean(timelineIndex(snapshot)?.ids.length ?? snapshot?.rows.length),
    );
    const voiceOperation =
        composerPublication?.operation?.kind === 'voice' ? composerPublication.operation : null;
    const voiceCommitPendingTurnId = voiceOperation?.voice_committing
        ? voiceOperation.voice_turn_id
        : null;
    const voiceResult =
        voiceOperation?.identity.generation === dismissedVoiceErrorGeneration
            ? null
            : voiceOperation?.voice_result;
    const voiceResultError =
        voiceResult?.action === 'show_no_speech_error'
            ? voiceResult.error?.message || t('voiceNoSpeech')
            : voiceResult?.action === 'show_finalize_error'
              ? voiceResult.error?.message || t('voiceTranscriptionFailed')
              : null;
    const voiceCommitUserMessageVisible = useTimelineSelector(visibleThreadId, (snapshot) =>
        Boolean(
            voiceCommitPendingTurnId &&
            timelineIndex(snapshot)?.hasUserMessage(voiceCommitPendingTurnId),
        ),
    );
    const voiceCommitProcessing = Boolean(
        voiceCommitPendingTurnId && !voiceCommitUserMessageVisible,
    );

    const closed = Boolean(
        visibleSnapshot?.thread?.status === 'Closed' || activeThread?.status === 'Closed',
    );

    const waitingForSnapshot = loading || (connectionState === 'Connected' && !error);

    const semanticTimelineError =
        threadTimelineBlocksQuery.error instanceof Error
            ? threadTimelineBlocksQuery.error.message
            : null;
    const screenError = error ?? semanticTimelineError;

    const waitingForInitialTimelinePage = Boolean(
        visibleSnapshot &&
        !hasNativeTimelineRows &&
        !isLiveDraftThread &&
        !threadTimelineBlocksQuery.hasLoadedPage &&
        threadTimelineBlocksQuery.isLoading &&
        !screenError,
    );
    const showThreadLoader = Boolean(
        (!visibleSnapshot && waitingForSnapshot) || waitingForInitialTimelinePage,
    );
    const callBannerInset = useCallBanner() ? CALL_BANNER_HEIGHT : 0;
    const contentTopInset = theme.screenContentPadding('child').paddingTop + callBannerInset;
    const avatarRailTopInset = theme.screenHeaderHeight() + callBannerInset;

    const shouldUseDraftComposerSelection = isLiveDraftThread && !composerModelManuallySelected;
    const selectedProviderReady = composerPublication?.selected_provider_ready ?? false;
    const destinationError =
        messageMode || !remote || targets?.loading || targets?.failed || selectedProviderReady
            ? null
            : !remoteModel
              ? t('modelSelectionRequired')
              : composerAttachments.length || composerSelectedMentions.length
                ? t('targetPlain')
                : t('targetUnavailable');
    const selectedProvider = remote ? remoteModel?.provider : composerSelectedProvider;
    const selectedModel = remote ? remoteModel?.model : composerSelectedModel;
    const selectedReasoningEffort = composerSelectedReasoningEffort;
    const matchingModelDisplay =
        !remote &&
        composerPublication?.thread_id === visibleThreadId &&
        composerPublication?.draft.domain.selected_provider === selectedProvider &&
        composerPublication?.draft.domain.selected_model === selectedModel &&
        (composerPublication?.draft.domain.selected_reasoning_effort ?? null) ===
            (selectedReasoningEffort ?? null)
            ? selectedComposerModelDisplay(composerPublication, activeWorkspaceId)
            : null;
    const modelSelectionComplete =
        messageMode ||
        Boolean(
            selectedProviderReady &&
            selectedProvider &&
            selectedModel &&
            (remote || matchingModelDisplay?.request.kind === 'ready'),
        );
    const selectedModelDisplayName = remote
        ? remoteModel?.label
        : (matchingModelDisplay?.label ?? selectedModel);
    const modelDisplayNameLoading = matchingModelDisplay?.request.kind === 'loading';
    const selectedReasoningEffortLabel = remote
        ? (remoteModel?.effort ?? null)
        : matchingModelDisplay
          ? matchingModelDisplay.reasoning_effort_label
          : null;
    const reasoningEffortLabelLoading = modelDisplayNameLoading;
    const modelSelectionLoading =
        !remote &&
        threadOpeningSelectionPending(
            composerPublication,
            shouldUseDraftComposerSelection,
            defaultComposerSelectionLoading,
        );
    const runtimeRequest = composerPublication?.runtime_selection?.request.state.kind;
    const waitingForRuntime =
        !remote &&
        !messageMode &&
        !selectedProviderReady &&
        Boolean(selectedProvider?.startsWith('cli_runtime:'));
    const modelCheckFailed =
        !messageMode &&
        (remote
            ? Boolean(targets?.failed)
            : matchingModelDisplay?.request.kind === 'failed' ||
              matchingModelDisplay?.request.kind === 'cancelled' ||
              (waitingForRuntime &&
                  (runtimeRequest === 'failed' || runtimeRequest === 'cancelled')));
    const openingSelectionLoading =
        !messageMode &&
        !modelCheckFailed &&
        (remote
            ? Boolean(targets?.loading)
            : Boolean(
                  selectedProvider &&
                  selectedModel &&
                  (!matchingModelDisplay || modelDisplayNameLoading),
              ) || modelSelectionLoading);
    const openingRuntimes = useThreadOpeningRuntime(
        activeWorkspaceId,
        (openingAttempt !== null || askMode || waitingForRuntime) &&
            !remote &&
            focused &&
            !messageMode &&
            Boolean(composerSelectedProvider?.startsWith('cli_runtime:')),
    );
    const checkingModel =
        openingSelectionLoading ||
        (waitingForRuntime &&
            !modelCheckFailed &&
            threadOpeningRuntimeState(
                composerPublication,
                openingRuntimes,
                activeWorkspaceId,
                messageMode,
            ) === 'pending');
    const modelSelectionLabel = selectedModelDisplayName ?? t('modelSelectorSelectModel');
    const modelSelectionEffortLabel =
        modelSelectionLoading || reasoningEffortLabelLoading ? null : selectedReasoningEffortLabel;
    const askRuntime =
        !remote && askMode && openingRuntimes?.workspace_id === activeWorkspaceId
            ? openingRuntimes?.runtimes.find(
                  (row) => composerSelectedProvider === `cli_runtime:${row.runtime_id}`,
              )
            : undefined;
    const askRuntimeUnavailable =
        askRuntime?.kind === 'opencode' ||
        (askRuntime?.kind === 'acp' &&
            !(askRuntime.binary_path
                ? /(^|[\\/])(grok|agy)(\.exe|\.cmd|\.bat)?$/.test(askRuntime.binary_path)
                : ['grok', 'antigravity'].includes(askRuntime.runtime_id)));
    const selectedPermissionModeAllowed =
        composerPublication?.selected_permission_mode_allowed ?? false;
    const canWriteInActiveThread = Boolean(
        isLiveDraftThread
            ? workspaceAgentCapabilities?.can_create_thread
            : threadAgentCapabilities?.can_write,
    );
    const canUseAgentModels = Boolean(
        agentActionCapabilities.canStart && (!showsPermissions || selectedPermissionModeAllowed),
    );
    const composerDisabled = Boolean(
        !connected ||
        closed ||
        (workflowReply
            ? !threadAgentCapabilities?.can_respond_to_agent_requests
            : messageMode && !canWriteInActiveThread) ||
        (!messageMode && visibleSnapshot?.projection.composer_locked) ||
        (!messageMode && !agentActionCapabilities.canStart) ||
        !composerPublication ||
        composerPublication.thread_id !== visibleThreadId ||
        sending,
    );
    const sendReady =
        canSend &&
        !composerDisabled &&
        !messageEditPending &&
        !workflowStale &&
        !askRuntimeUnavailable &&
        !invalidImageAttachment &&
        (messageMode || (canUseAgentModels && modelSelectionComplete));
    const sendEnabled = sendReady && (!(videoMode || speechMode) || !!composerText.trim());
    useEffect(() => {
        if (openingAttempt === null || !focused || !openingNavigation.isFocused()) return;
        const currentComposer = composerSnapshot(threadId);
        const currentAuthorization = mobileClientBinding
            .scope({ kind: 'thread_capability', thread_id: threadId })
            .getSnapshot()?.payload;
        const needsRuntime =
            !messageMode &&
            !remote &&
            Boolean(composerSelectedProvider?.startsWith('cli_runtime:'));
        const runtimePublicationCurrent =
            !needsRuntime ||
            !activeWorkspaceId ||
            mobileClientBinding
                .scope({ kind: 'provider_runtime', workspace_id: activeWorkspaceId })
                .getSnapshot()?.payload === openingRuntimes;
        const runtimeState = modelCheckFailed
            ? 'degraded'
            : remote
              ? 'ready'
              : runtimePublicationCurrent
                ? threadOpeningRuntimeState(
                      composerPublication,
                      openingRuntimes,
                      activeWorkspaceId,
                      messageMode,
                  )
                : 'pending';
        if (
            visibleSnapshot?.thread_id === threadId &&
            visibleSnapshot?.workspace_id === activeWorkspaceId
        ) {
            threadOpening.mark(openingAttempt, 'snapshot');
            threadOpening.screen(
                openingAttempt,
                messageMode
                    ? 'message'
                    : needsRuntime
                      ? 'cli'
                      : composerSelectedProvider
                        ? 'api'
                        : undefined,
                isLiveDraftThread
                    ? 'draft'
                    : personal
                      ? 'pioneer'
                      : taskChildThread || (rootThreadId && rootThreadId !== threadId)
                        ? 'child'
                        : 'root',
            );
            if (threadTimelineBlocksQuery.hasLoadedPage || isLiveDraftThread)
                threadOpening.mark(openingAttempt, 'page_ready');
            if (!composerDisabled && composerMeasured && !messageEditPending)
                threadOpening.mark(openingAttempt, 'input_ready');
            if (
                currentAuthorization === threadAuthorization &&
                threadAuthorization?.request.kind === 'ready' &&
                threadAuthorization.workspace_id === activeWorkspaceId
            )
                threadOpening.mark(openingAttempt, 'authorization');
            if (modelSelectionComplete) threadOpening.mark(openingAttempt, 'selection');
            if (runtimeState === 'ready') threadOpening.mark(openingAttempt, 'runtime');
        }
        const readiness: ThreadOpeningReadiness = {
            focused: focused && openingNavigation.isFocused(),
            connected: connected && useGatewayStore.getState().sessionConnectionGeneration !== null,
            composerBusy:
                sending ||
                messageEditPending ||
                (!composerDisabled && !composerMeasured) ||
                (!messageMode && Boolean(visibleSnapshot?.projection.composer_locked)),
            snapshotMatches:
                visibleSnapshot?.thread_id === threadId &&
                visibleSnapshot?.workspace_id === activeWorkspaceId,
            composerMatches:
                composerPublication?.thread_id === threadId &&
                currentComposer?.draft_id === composerPublication?.draft_id &&
                currentComposer?.revision === composerPublication?.revision &&
                useActiveThreadStore.getState().activeComposerThreadId === threadId,
            screenLoading: showThreadLoader,
            screenError: Boolean(screenError),
            authorizationReady:
                currentAuthorization === threadAuthorization &&
                threadAuthorization?.request.kind === 'ready' &&
                threadAuthorization.workspace_id === activeWorkspaceId,
            authorizationFailed:
                currentAuthorization === threadAuthorization &&
                threadAuthorization?.request.kind === 'failed',
            authorizationCancelled:
                currentAuthorization === threadAuthorization &&
                threadAuthorization?.request.kind === 'cancelled',
            composerDisabled: composerDisabled || (!messageMode && !canUseAgentModels),
            composerPolicyApplied: threadOpeningPolicyApplied(
                composerPublication,
                threadAuthorization,
                activeWorkspaceId,
                messageMode,
            ),
            messageMode,
            modelSelectionComplete,
            modelSelectionLoading: openingSelectionLoading,
            runtimeState,
        };
        // A diagnostic probe can fail while Send still has a confirmed route.
        // Measure the control independently of the overall opening outcome.
        threadOpening.observe(
            openingAttempt,
            threadOpeningScope(),
            threadOpeningReadinessOutcome(readiness),
            sendReady &&
                composerMeasured &&
                readiness.connected &&
                readiness.snapshotMatches &&
                readiness.composerMatches &&
                readiness.authorizationReady &&
                readiness.composerPolicyApplied,
        );
    }, [
        connected,
        sending,
        openingNavigation,
        openingAttempt,
        focused,
        threadId,
        activeWorkspaceId,
        connectionId,
        composerPublication,
        visibleSnapshot,
        showThreadLoader,
        screenError,
        threadAuthorization,
        composerDisabled,
        sendReady,
        messageMode,
        openingSelectionLoading,
        openingRuntimes,
        composerSelectedModel,
        composerSelectedProvider,
        selectedProvider,
        selectedModel,
        modelSelectionComplete,
        modelCheckFailed,
        canUseAgentModels,
        messageEditPending,
        remote,
        rootThreadId,
        taskChildThread,
        personal,
        threadTimelineBlocksQuery.hasLoadedPage,
        isLiveDraftThread,
        composerMeasured,
    ]);

    const openComposerModeSelector = useCallback(() => {
        if (composerDisabled) {
            return;
        }

        setComposerModeSwitcherOpen(true);
    }, [composerDisabled, setComposerModeSwitcherOpen]);
    const modelSelectionDisabled = Boolean(sending || !agentActionCapabilities.canStart);
    const voiceAvailability = resolveVoiceComposerAvailability({
        online: connected,
        voiceStatus: composerPublication?.voice_readiness?.response?.status,
    });
    const reportOpeningFrame = useCallback(
        (token: number, empty: boolean) => {
            if (openingNavigation.isFocused()) threadOpening.frame(token, empty);
        },
        [openingNavigation],
    );

    const voiceReady = voiceAvailability.kind === 'ready';
    const voiceVisible =
        voiceReady && !speechMode && !workflowReply && !composerReplyTarget?.workflow_quote;
    const voiceEnabled = Boolean(
        !askRuntimeUnavailable &&
        !invalidImageAttachment &&
        !composerDisabled &&
        !voiceCommitProcessing &&
        !hasInFlightTurn &&
        (messageMode || (canUseAgentModels && modelSelectionComplete)) &&
        activeWorkspaceId &&
        visibleThreadId &&
        voiceVisible,
    );

    const activeRuntimeSelection = composerPublication?.runtime_selection;
    const activeCliRuntimeSupportsSteer =
        connected &&
        activeRuntimeSelection?.workspace_id === activeWorkspaceId &&
        activeRuntimeSelection.identity.thread_id === visibleThreadId
            ? (activeRuntimeSelection.active_runtime_supports_steer ?? null)
            : null;
    const activeCliRuntimeCanSteer = activeCliRuntimeSupportsSteer ?? false;
    const canSteerCliRuntimeTurn = Boolean(
        allowsSteering &&
        connected &&
        agentActionCapabilities.canSteer &&
        activeCliRuntimeCanSteer &&
        visibleThreadId &&
        visibleTurnId &&
        composerText.trim().length > 0 &&
        composerAttachments.length === 0 &&
        composerCapabilities.length === 0 &&
        composerSkillSelections.length === 0,
    );

    useFocusEffect(
        useCallback(() => {
            const release = mobileClientBinding.focusTimeline(visibleThreadId);
            setFocused(true);
            return () => {
                release();
                setFocused(false);
            };
        }, [visibleThreadId]),
    );

    useLayoutEffect(() => {
        voiceScopeRef.current = visibleThreadId;
        voiceMountedRef.current = true;
        return () => {
            voiceMountedRef.current = false;
            if (voiceOperationRef.current)
                completeComposerOperation(voiceOperationRef.current, { kind: 'cancelled' });
            voiceOperationRef.current = null;
            voiceReleaseIntentRef.current = 'cancel';
            voiceStartPromiseRef.current = null;
            const session = voiceSessionRef.current;
            voiceSessionRef.current = null;
            if (session) void session.cancel('mobile_screen_unmounted').catch(() => null);
        };
    }, [visibleThreadId]);

    useEffect(() => {
        const identity = voiceOperationRef.current;
        if (!identity || !ownsVoiceCapture(identity)) return;
        const operation = composerPublication?.operation;
        const matching =
            operation?.identity.thread_id === identity.thread_id &&
            operation.identity.draft_id === identity.draft_id &&
            operation.identity.generation === identity.generation;
        if (matching && !['cancelled', 'failed', 'completed'].includes(operation.status.kind))
            return;
        if (matching && operation.status.kind === 'failed' && !operation.voice_result) {
            useActiveThreadStore.getState().setComposerError(t('voiceFailed'));
        }
        voiceReleaseIntentRef.current = 'cancel';
        const session = voiceSessionRef.current;
        // A replaced Client operation still leaves this exact native capture to
        // clean up. Keep it owned until its existing ending task releases resources.
        const cleanup =
            session?.cancel('composer_operation_terminal') ??
            voiceStartPromiseRef.current?.then((started) =>
                started.cancel('composer_operation_terminal'),
            ) ??
            Promise.resolve();
        setVoiceCaptureBusy(true);
        void cleanup
            .catch(() => null)
            .finally(() => {
                if (!ownsVoiceCapture(identity)) return;
                voiceOperationRef.current = null;
                voiceSessionRef.current = null;
                voiceStartPromiseRef.current = null;
                voiceReleaseIntentRef.current = null;
                setVoiceCaptureBusy(false);
                setVoiceLevel(0);
            });
    }, [composerPublication, ownsVoiceCapture, t]);

    const updateComposerHeight = useCallback((height: number) => {
        const nextHeight = Math.max(height, THREAD_COMPOSER_MIN_INPUT_HEIGHT);

        setComposerHeight((currentHeight: number) =>
            Math.abs(currentHeight - nextHeight) < 1 ? currentHeight : nextHeight,
        );
    }, []);

    const handleComposerAreaLayout = useCallback(
        (event: LayoutChangeEvent) => {
            onComposerLayout(event);
            updateComposerHeight(event.nativeEvent.layout.height);
            setComposerMeasurement({ threadId: visibleThreadId, measured: true });
        },
        [onComposerLayout, updateComposerHeight, visibleThreadId],
    );

    const refreshThreadTimeline = useCallback(async () => {
        if (visibleThreadId) retryThreadCapabilities(visibleThreadId);
        await open();
        if (!isLiveDraftThread) {
            await refetchThreadTimelineBlocks();
        }
    }, [isLiveDraftThread, open, refetchThreadTimelineBlocks, visibleThreadId]);

    const voiceReadinessDraftId = composerPublication?.draft_id;
    useEffect(() => {
        if (!visibleThreadId || voiceReadinessDraftId === undefined) return;
        dispatchComposer({
            kind: 'set_voice_readiness_demand',
            thread_id: visibleThreadId,
            draft_id: voiceReadinessDraftId,
            demand: focused && connected && activeWorkspaceId ? 'while_visible' : 'suspended',
        });
        return () => {
            dispatchComposer({
                kind: 'set_voice_readiness_demand',
                thread_id: visibleThreadId,
                draft_id: voiceReadinessDraftId,
                demand: 'suspended',
            });
        };
    }, [
        visibleThreadId,
        voiceReadinessDraftId,
        focused,
        connected,
        connectionId,
        activeWorkspaceId,
    ]);

    const threadHostPath = usePathname();
    const handleOpenTaskThread = useCallback(
        (row: Extract<TimelineRow, { type: 'task-anchor' }>) => {
            if (!row.childThreadId || !visibleThreadId) {
                return;
            }

            const workspaceId = navigationSnapshot()?.workspace_id;
            if (!workspaceId) return;
            const attempt = beginThreadOpening(row.childThreadId);
            const transition = dispatchNavigation(
                {
                    kind: 'push_task_thread',
                    entry: {
                        parent_thread_id: visibleThreadId,
                        child_thread_id: row.childThreadId,
                        workspace_id: workspaceId,
                        title: row.title,
                    },
                },
                null,
                threadOpening.navigationKey(row.childThreadId),
            );
            if (transition.outcome !== 'changed') {
                threadOpening.finish(attempt, 'cancelled');
                return;
            }
            router.push({
                pathname: threadHostPath.startsWith('/inbox/')
                    ? '/inbox/child/[threadId]'
                    : '/thread/child/[threadId]',
                params: {
                    threadId: row.childThreadId,
                    parentThreadId: visibleThreadId,
                    taskTitle: row.title,
                },
            });
        },
        [visibleThreadId, threadHostPath],
    );

    const cancelMessageEdit = useCallback(() => {
        const input = composerSnapshot(visibleThreadId);
        if (
            !input ||
            (input.operation?.kind === 'edit_message' &&
                ['pending', 'preparing'].includes(input.operation.status.kind))
        )
            return;
        dispatchComposer({ kind: 'clear', thread_id: input.thread_id, draft_id: input.draft_id });
    }, [visibleThreadId]);

    const submitMessageEdit = useCallback(() => {
        const input = composerSnapshot(visibleThreadId);
        if (!input?.message_edit) return;
        dispatchComposer({
            kind: 'submit_message_edit',
            thread_id: input.thread_id,
            draft_id: input.draft_id,
        });
    }, [visibleThreadId]);

    const handleSend = useCallback(() => {
        if (!sendEnabled) return;
        if (messageEditTarget) {
            void submitMessageEdit();
            return;
        }

        if (
            !renderedComposerSubmissionPlan.has_composer_payload &&
            !messageMode &&
            composerSkillSelections.length === 0
        ) {
            return;
        }

        void sendText();
    }, [
        sendEnabled,
        composerSkillSelections.length,
        messageEditTarget,
        messageMode,
        renderedComposerSubmissionPlan.has_composer_payload,
        sendText,
        submitMessageEdit,
    ]);

    const handleWorkflowCompose = useCallback(
        (target: ComposerReplyTarget) => {
            const store = useActiveThreadStore.getState();
            if (store.activeComposerThreadId !== visibleThreadId || messageEditPending || sending)
                return;
            if (messageEditTarget) store.clearComposerPayload();
            store.setComposerError(null);
            store.setComposerReplyTarget(target);
        },
        [visibleThreadId, messageEditPending, messageEditTarget, sending],
    );

    const handleReplyToMessage = useCallback(
        (row: Extract<TimelineRow, { type: 'user-message' }>) => {
            if (row.deleted || !row.turnId.trim()) {
                return;
            }
            if (messageEditPending) {
                return;
            }
            if (messageEditTarget) {
                useActiveThreadStore.getState().clearComposerPayload();
            }
            const preview = Array.from(row.text.trim()).slice(0, 160).join('');
            if (composerSelectedMode !== 'Message') {
                setComposerMode('Message');
            }
            setComposerReplyTarget({
                turn_id: row.turnId,
                author_display_name: row.author?.display_name ?? null,
                preview: preview || null,
            });
        },
        [
            composerSelectedMode,
            messageEditTarget,
            messageEditPending,
            setComposerMode,
            setComposerReplyTarget,
        ],
    );

    const handleEditMessage = useCallback(
        (row: Extract<TimelineRow, { type: 'user-message' }>) => {
            const input = composerSnapshot(visibleThreadId);
            if (!input) return;
            dispatchComposer({
                kind: 'start_message_edit',
                thread_id: input.thread_id,
                draft_id: input.draft_id,
                turn_id: row.turnId,
            });
        },
        [visibleThreadId],
    );

    const handleDeleteMessage = useCallback(
        (row: Extract<TimelineRow, { type: 'user-message' }>) => {
            if (!visibleThreadId || row.deleted || row.mode !== 'Message') return;
            const plan = beginMessageDeletion(visibleThreadId, row.turnId, row.revision);
            if (plan) setMessageMutationTarget({ kind: 'delete', plan });
        },
        [visibleThreadId],
    );

    const handleSelectMention = useCallback(
        (candidate: ComposerMentionCandidate) => {
            selectComposerMention(candidate);
        },
        [selectComposerMention],
    );

    const voiceComposerErrorMessage = useCallback(
        (captureError: unknown): string => {
            if (captureError instanceof MobileVoiceCaptureError) {
                switch (captureError.code) {
                    case 'permission_denied':
                        return t('voicePermissionDenied');
                    case 'device_unavailable':
                        return t('voiceDeviceUnavailable');
                    case 'voice_not_ready':
                        return captureError.message || t('voiceNotReady');
                    case 'chunk_send_failed':
                    case 'session_start_failed':
                    case 'recorder_start_failed':
                    case 'finalize_failed':
                    case 'cancel_failed':
                        return t('voiceFailed');
                }
            }

            return t('voiceFailed');
        },
        [t],
    );

    const prepareVoiceContext = useCallback(
        async (operation: ComposerOperationIdentity): Promise<VoiceTurnContext> => {
            const snapshot = await pioneerClient.prepareVoiceComposerSnapshot({
                operation,
            });
            if (!composerOperationPlan(operation)) throw new Error('voice_operation_cancelled');
            return snapshot.context;
        },
        [],
    );

    const finishVoiceCapture = useCallback(
        (intent: 'commit' | 'cancel') => {
            const session = voiceSessionRef.current;
            const identity = voiceOperationRef.current;
            if (!session || !identity) {
                if (voiceStartPromiseRef.current) {
                    voiceReleaseIntentRef.current = intent;
                    // Release before first-audio readiness retires this startup.
                    // No late callback may turn an already released gesture into capture.
                    if (identity) {
                        completeComposerOperation(identity, { kind: 'cancelled' });
                    }
                }
                return;
            }

            voiceReleaseIntentRef.current = null;
            setVoiceCaptureBusy(true);
            if (intent === 'commit') {
                const accepted = dispatchComposer({ kind: 'commit_voice_capture', identity });
                if (accepted.outcome !== 'changed') return;
            }

            if (intent === 'cancel') completeComposerOperation(identity, { kind: 'cancelled' });
            const operation =
                intent === 'commit'
                    ? session.commit(() => prepareVoiceContext(identity))
                    : session.cancel('mobile_release_cancel');

            void operation
                .then(() => undefined)
                .catch((captureError) => {
                    const current = composerSnapshot(identity.thread_id)?.operation;
                    if (
                        !ownsVoiceOperation(identity) ||
                        ['cancelled', 'completed'].includes(current?.status.kind ?? '') ||
                        current?.voice_result
                    )
                        return;
                    completeComposerOperation(identity, {
                        kind: 'failed',
                        message: voiceComposerErrorMessage(captureError),
                    });
                    if (ownsVoiceOperation(identity)) {
                        useActiveThreadStore
                            .getState()
                            .setComposerError(voiceComposerErrorMessage(captureError));
                    }
                })
                .finally(() => {
                    if (!ownsVoiceCapture(identity)) {
                        return;
                    }

                    voiceSessionRef.current = null;
                    voiceOperationRef.current = null;
                    voiceReleaseIntentRef.current = null;
                    setVoiceCaptureBusy(false);
                    setVoiceLevel(0);
                });
        },
        [ownsVoiceCapture, ownsVoiceOperation, prepareVoiceContext, voiceComposerErrorMessage],
    );

    const handleVoiceStart = useCallback(() => {
        if (
            voiceStartPromiseRef.current ||
            voiceSessionRef.current ||
            voiceCaptureBusy ||
            !activeWorkspaceId ||
            !visibleThreadId ||
            !voiceEnabled
        ) {
            return;
        }

        const storeState = useActiveThreadStore.getState();
        const plan = beginComposerOperation(visibleThreadId, 'voice');
        if (!plan) return;
        if (!plan.voice_start) {
            completeComposerOperation(plan.identity, { kind: 'cancelled' });
            return;
        }
        const identity = plan.identity;
        voiceOperationRef.current = identity;
        storeState.setComposerError(null);
        setVoiceLevel(0);
        setVoiceCaptureBusy(true);
        voiceReleaseIntentRef.current = null;

        const startPromise = startMobileVoiceCapture({
            operation: identity,
            callbacks: {
                onLevel: (level) => {
                    if (ownsVoiceOperation(identity)) {
                        setVoiceLevel(level);
                    }
                },
                onError: (captureError) => {
                    const current = composerSnapshot(identity.thread_id)?.operation;
                    if (
                        !ownsVoiceOperation(identity) ||
                        ['cancelled', 'completed'].includes(current?.status.kind ?? '') ||
                        current?.voice_result
                    )
                        return;
                    completeComposerOperation(identity, {
                        kind: 'failed',
                        message: voiceComposerErrorMessage(captureError),
                    });
                    if (ownsVoiceOperation(identity)) {
                        useActiveThreadStore
                            .getState()
                            .setComposerError(voiceComposerErrorMessage(captureError));
                    }
                },
            },
        });
        voiceStartPromiseRef.current = startPromise;

        void startPromise
            .then(async (session) => {
                if (!ownsVoiceOperation(identity) || !composerOperationPlan(identity)) {
                    await session.cancel('mobile_screen_unmounted').catch(() => null);
                    return;
                }

                voiceStartPromiseRef.current = null;
                voiceSessionRef.current = session;
                setVoiceCaptureBusy(false);

                const releaseIntent = voiceReleaseIntentRef.current;
                if (releaseIntent) {
                    finishVoiceCapture(releaseIntent);
                }
            })
            .catch((captureError) => {
                const current = composerSnapshot(identity.thread_id)?.operation;
                if (
                    !ownsVoiceOperation(identity) ||
                    ['cancelled', 'completed'].includes(current?.status.kind ?? '') ||
                    current?.voice_result
                )
                    return;
                completeComposerOperation(identity, {
                    kind: 'failed',
                    message: voiceComposerErrorMessage(captureError),
                });
                if (!ownsVoiceOperation(identity)) {
                    return;
                }

                voiceStartPromiseRef.current = null;
                voiceOperationRef.current = null;
                voiceReleaseIntentRef.current = null;
                setVoiceCaptureBusy(false);
                setVoiceLevel(0);
                useActiveThreadStore
                    .getState()
                    .setComposerError(voiceComposerErrorMessage(captureError));
            });
    }, [
        activeWorkspaceId,
        finishVoiceCapture,
        ownsVoiceOperation,
        visibleThreadId,
        voiceCaptureBusy,
        voiceComposerErrorMessage,
        voiceEnabled,
    ]);

    const handleVoiceCommit = useCallback(() => {
        finishVoiceCapture('commit');
    }, [finishVoiceCapture]);

    const handleVoiceCancel = useCallback(() => {
        finishVoiceCapture('cancel');
    }, [finishVoiceCapture]);

    const handleStopTurn = useCallback(() => {
        void stopTurn();
    }, [stopTurn]);

    const handleSteerTurn = useCallback(() => {
        if (!composerPublication || !allowsSteering) return;
        useActiveThreadStore.getState().setComposerError(null);
        dispatchComposer({
            kind: 'submit_steer',
            thread_id: composerPublication.thread_id,
            draft_id: composerPublication.draft_id,
        });
    }, [allowsSteering, composerPublication]);

    const openModelSelector = useCallback(() => {
        useActiveThreadStore.getState().syncComposerModelSelection();
        router.push({ pathname: '/model-selector' });
    }, []);

    const retryModel = () => {
        if (!composerPublication || !modelCheckFailed) return;
        const { thread_id, draft_id } = composerPublication;
        if (remote) {
            dispatchComposer({ kind: 'target', thread_id, draft_id, action: { kind: 'refresh' } });
            return;
        }
        if (waitingForRuntime)
            dispatchComposer({ kind: 'retry_runtime_selection', thread_id, draft_id });
        dispatchComposer({ kind: 'retry_model_display', thread_id, draft_id });
    };

    const openAttachmentMenu = useCallback(() => {
        useActiveThreadStore.getState().setComposerAttachmentMenuOpen(true);
    }, []);

    const openPermissionModeSelector = useCallback(() => {
        setComposerPermissionModeSwitcherOpen(true);
    }, [setComposerPermissionModeSwitcherOpen]);

    const removeAttachment = useCallback(
        (path: string) => {
            removeComposerAttachment(path);
        },
        [removeComposerAttachment],
    );

    const removeCapability = useCallback(
        (id: string) => {
            removeComposerCapability(id);
        },
        [removeComposerCapability],
    );

    const removeSkillChip = useCallback(
        (chip: ComposerSkillChip) => {
            if (!composerPublication) return;
            dispatchComposerCatalog({
                kind: 'remove_skill_chip',
                thread_id: composerPublication.thread_id,
                draft_id: composerPublication.draft_id,
                key: chip.key,
            });
        },
        [composerPublication],
    );

    useFocusEffect(
        useCallback(() => {
            syncComposerModelSelection();
        }, [syncComposerModelSelection]),
    );

    if (!activeThread && !visibleSnapshot && !treeSnapshot) {
        return <ThreadState loading label={t('loadingThread')} />;
    }

    if (!activeThread && !visibleSnapshot && !loading) {
        return <ThreadState label={t('invalidThread')} />;
    }

    return (
        <View style={styles.container}>
            <KeyboardGestureArea
                interpolator="ios"
                offset={composerHeight}
                style={styles.keyboardWrap}
                textInputNativeID={THREAD_COMPOSER_INPUT_NATIVE_ID}
            >
                <View style={styles.threadWrap}>
                    {showThreadLoader ? (
                        <ThreadState
                            loading
                            label={t('loadingThread')}
                            color={theme.colors.typography}
                        />
                    ) : visibleSnapshot ? (
                        <WorkflowDraftScope.Provider value={draftScope}>
                            <ThreadTimeline
                                ref={timelineRef}
                                conversation={visibleSnapshot}
                                pioneerAvatar={
                                    (personal || pioneerChild) &&
                                    treeSnapshot?.workspace_id === visibleSnapshot.workspace_id
                                        ? treeSnapshot?.pioneer_avatar
                                        : null
                                }
                                timelineIdentityKey={timelineIdentityKey}
                                loading={false}
                                closed={closed}
                                connected={connected}
                                emptyLabel={
                                    visibleThreadId.startsWith('linked/')
                                        ? t('remoteTaskHistoryUnavailable')
                                        : t('threadEmpty')
                                }
                                closedLabel={t('threadClosed')}
                                disconnectedLabel={t('disconnected')}
                                loadingLabel={t('loadingThread')}
                                presentationActive={focused}
                                contentTopInset={contentTopInset}
                                avatarRailTopInset={avatarRailTopInset}
                                contentBottomInset={timelineContentBottomInset}
                                emptyReady={composerMeasured}
                                openingToken={
                                    visibleThreadId === threadId && !screenError
                                        ? openingAttempt
                                        : null
                                }
                                openingEmptyConfirmed={
                                    threadTimelineBlocksQuery.hasLoadedPage || isLiveDraftThread
                                }
                                onOpeningFrame={reportOpeningFrame}
                                ListHeaderComponent={
                                    screenError ? (
                                        <View style={styles.screenErrorWrap}>
                                            <Text numberOfLines={2} style={styles.error}>
                                                {screenError}
                                            </Text>
                                        </View>
                                    ) : null
                                }
                                keyboardOffset={keyboardOffset}
                                contentInsetEndAdjustment={contentInsetEndAdjustment}
                                mcpServerIdByName={EMPTY_MCP_SERVER_ID_BY_NAME}
                                artifactWorkspaceId={artifactWorkspaceId}
                                artifactActionStateByKey={artifactActionStateByKey}
                                currentPrincipalId={currentPrincipalId}
                                canReviewTasks={threadAgentCapabilities?.can_review_tasks ?? false}
                                canCancelTasks={threadAgentCapabilities?.can_cancel_tasks ?? false}
                                canRespondToAgentRequests={
                                    threadAgentCapabilities?.can_respond_to_agent_requests ?? false
                                }
                                presentationContext={
                                    taskChildThread
                                        ? TASK_CHILD_TIMELINE_PRESENTATION_CONTEXT
                                        : DEFAULT_TIMELINE_PRESENTATION_CONTEXT
                                }
                                onOpenArtifact={
                                    artifactPresentationPolicy.can_open
                                        ? handleOpenArtifact
                                        : undefined
                                }
                                onOpenThreadFile={handleOpenThreadFile}
                                onShareArtifact={
                                    artifactPresentationPolicy.can_share
                                        ? handleShareArtifact
                                        : undefined
                                }
                                onCancelArtifactDownload={handleCancelArtifactDownload}
                                onExpandedKeysChange={setExpandedKeys}
                                onOpenTaskThread={handleOpenTaskThread}
                                onOpenMessageRevisions={handleOpenMessageRevisions}
                                onWorkflowCompose={handleWorkflowCompose}
                                onReplyToMessage={personal ? undefined : handleReplyToMessage}
                                onEditMessage={handleEditMessage}
                                onDeleteMessage={handleDeleteMessage}
                                onRefresh={refreshThreadTimeline}
                            />
                        </WorkflowDraftScope.Provider>
                    ) : (
                        <ThreadState
                            loading={false}
                            label={screenError ?? t('disconnected')}
                            color={theme.colors.typography}
                        />
                    )}
                </View>
                {visibleSnapshot ? (
                    <KeyboardStickyView offset={keyboardStickyOffset} style={styles.composerSticky}>
                        <View ref={composerRef} onLayout={handleComposerAreaLayout}>
                            <ThreadComposer
                                value={composerText}
                                preparingSend={composerPublication?.preparing_send ?? null}
                                preparingSendLabel={t('composerPreparingSend')}
                                placeholder={
                                    workflowReply
                                        ? t('workflowMessage.placeholder')
                                        : speechMode
                                          ? t('speechPlaceholder')
                                          : videoMode
                                            ? t('videoPlaceholder')
                                            : imageMode
                                              ? t('imagePlaceholder')
                                              : askMode
                                                ? t('askPlaceholder')
                                                : t('inputPlaceholder')
                                }
                                sendLabel={t('sendMessage')}
                                stopLabel={t('stopTurn')}
                                steerLabel={t('steerTurn')}
                                disabled={composerDisabled}
                                sending={sending || messageEditPending}
                                canSend={sendEnabled}
                                canSteerTurn={canSteerCliRuntimeTurn}
                                steering={steering}
                                hasInFlightTurn={!workflowReply && hasInFlightTurn}
                                canStopTurn={canStopTurn && agentActionCapabilities.canCancel}
                                turnCancelling={turnCancelling}
                                composerMode={composerMode}
                                modePolicy={policy}
                                speechSettings={
                                    speech
                                        ? {
                                              voice: speech.voice,
                                              accessibilityLabel:
                                                  t('speechSettings') + ', ' + speech.voice,
                                              onOpen: () =>
                                                  router.push({ pathname: '/speech-settings' }),
                                          }
                                        : undefined
                                }
                                modeLabel={composerModeLabel}
                                modeAccessibilityLabel={composerModeLabel}
                                modeSwitcherDisabled={workflowReply || composerDisabled}
                                messageMode={messageMode}
                                error={
                                    (workflowStale
                                        ? t(
                                              replyRequest
                                                  ? 'workflowMessage.changed'
                                                  : 'workflowMessage.closed',
                                          )
                                        : null) ??
                                    messageEditError ??
                                    voiceResultError ??
                                    steerError ??
                                    destinationError ??
                                    (invalidImageAttachment
                                        ? speechMode
                                            ? t('speechTextOnly')
                                            : t('imageFilesOnly')
                                        : askRuntimeUnavailable
                                          ? t('askRuntimeUnavailable')
                                          : composerError)
                                }
                                modelRetry={
                                    modelCheckFailed && !composerDisabled
                                        ? {
                                              label: t('retry'),
                                              message: remote
                                                  ? t('targetUnavailable')
                                                  : t('modelSelectorModelsFailed'),
                                              onPress: retryModel,
                                          }
                                        : undefined
                                }
                                modeNotice={
                                    workflowReply
                                        ? null
                                        : checkingModel
                                          ? t('modelSelectorLoadingModels')
                                          : composerModeNotice
                                }
                                replyTarget={composerReplyTarget}
                                editTarget={
                                    messageEditTarget
                                        ? {
                                              turnId: messageEditTarget.presentation.turn_id,
                                              preview: messageEditTarget.preview,
                                          }
                                        : null
                                }
                                selectedMentions={composerSelectedMentions}
                                mentionCandidates={mentionCandidates}
                                mentionPickerOpen={mentionPickerOpen}
                                onMentionOpen={
                                    canMention
                                        ? (open) => setMentionThread(open ? visibleThreadId : null)
                                        : undefined
                                }
                                mentionLoading={
                                    canMention &&
                                    (!threadMembers || threadMembers.request.kind === 'loading')
                                }
                                attachments={composerAttachments}
                                onPreviewImage={
                                    artifactPresentationPolicy.can_open ? previewImage : undefined
                                }
                                capabilities={renderedComposerSubmissionPlan.capabilities}
                                skillChips={composerSkillChips}
                                attachmentsEnabled={
                                    allowsAttachments &&
                                    canWriteInActiveThread &&
                                    artifactPresentationPolicy.can_attach
                                }
                                attachmentMenuAccessibilityLabel={t('composerAttachmentMenuTitle')}
                                dismissLabel={t('dismiss')}
                                replyCancelLabel={t('composerReplyCancel')}
                                editLabel={t('timelineMessageEditTitle')}
                                editCancelLabel={t('cancel')}
                                mentionAddLabel={t('composerMentionAdd')}
                                mentionEmptyLabel={t('composerMentionEmpty')}
                                mentionSearchPlaceholder={t('composerMentionSearch')}
                                mentionSearchDismissLabel={t('composerMentionSearchDismiss')}
                                mentionRemoveLabel={t('composerMentionRemove')}
                                executionTarget={
                                    targets && (remote || targets.active_name)
                                        ? {
                                              accessibilityLabel:
                                                  t('targetTitle') +
                                                  ', ' +
                                                  (remote?.gateway_name ?? targets.active_name),
                                              open: () =>
                                                  router.push({ pathname: '/execution-target' }),
                                          }
                                        : undefined
                                }
                                modelSelectionLabel={modelSelectionLabel}
                                modelSelectionEffortLabel={modelSelectionEffortLabel}
                                modelSelectionLoading={modelSelectionLoading}
                                modelSelectionAccessibilityLabel={t('modelSelectorOpen')}
                                modelSelectionDisabled={modelSelectionDisabled}
                                modelSelectionComplete={modelSelectionComplete}
                                permissionModeOptions={permissionModeOptions}
                                selectedPermissionMode={composerSelectedPermissionMode}
                                inputNativeID={THREAD_COMPOSER_INPUT_NATIVE_ID}
                                voiceVisible={voiceVisible}
                                voiceEnabled={voiceEnabled}
                                voiceBusy={voiceCaptureBusy || voiceCommitProcessing}
                                voiceProcessing={voiceCommitProcessing}
                                voiceLevel={voiceLevel}
                                voiceMicrophoneLabel={t('voiceMicrophone')}
                                voiceKeyboardLabel={t('voiceKeyboard')}
                                voiceHoldLabel={t('voiceHoldToTalk')}
                                voiceReleaseToSendLabel={t('voiceReleaseToSend')}
                                voiceReleaseToCancelLabel={t('voiceReleaseToCancel')}
                                onChangeText={setComposerText}
                                onOpenAttachmentMenu={openAttachmentMenu}
                                onOpenModeSelector={openComposerModeSelector}
                                onDismissModeNotice={dismissComposerModeNotice}
                                onClearReplyTarget={clearComposerReplyTarget}
                                onCancelEdit={cancelMessageEdit}
                                onSelectMention={handleSelectMention}
                                onRemoveMention={removeComposerMention}
                                onOpenModelSelector={openModelSelector}
                                onOpenPermissionModeSelector={openPermissionModeSelector}
                                onRemoveAttachment={removeAttachment}
                                onRemoveCapability={removeCapability}
                                onRemoveSkillChip={removeSkillChip}
                                onSend={handleSend}
                                onSteerTurn={handleSteerTurn}
                                onStopTurn={handleStopTurn}
                                onVoiceStart={handleVoiceStart}
                                onVoiceCommit={handleVoiceCommit}
                                onVoiceCancel={handleVoiceCancel}
                            />
                        </View>
                    </KeyboardStickyView>
                ) : null}
            </KeyboardGestureArea>
            {preview &&
                focused &&
                artifactPresentationPolicy.can_open &&
                preview.threadId === visibleThreadId &&
                preview.workspaceId === artifactWorkspaceId && (
                    <ArtifactMedia
                        threadId={preview.threadId}
                        artifact={preview.artifact}
                        onDismiss={() => setPreview(null)}
                    />
                )}
            {messageMutationTarget &&
            messageMutationTarget.plan.identity.thread_id === visibleThreadId ? (
                <MessageMutationModal
                    key={`${messageMutationTarget.plan.identity.thread_id}:${messageMutationTarget.plan.identity.generation}`}
                    target={messageMutationTarget}
                    onClose={() => setMessageMutationTarget(null)}
                />
            ) : null}
            {onThreadActionsClose && !personal ? (
                <ThreadActionsSheet
                    publication={threadMembers}
                    open={threadActionsOpen}
                    // The tree is updated directly by scope mutations and thread_updated events.
                    // The active snapshot can briefly retain the pre-mutation thread while this
                    // screen is being focused again after returning from Members.
                    thread={thread ?? visibleSnapshot?.thread ?? initialThread}
                    onClose={onThreadActionsClose}
                    onOpenMembers={onOpenMembers}
                />
            ) : null}
        </View>
    );
};

const ThreadState = ({
    color,
    label,
    loading = false,
}: {
    color?: string;
    label: string;
    loading?: boolean;
}) => {
    const { theme, rt } = useUnistyles();

    return (
        <View
            style={[
                styles.stateContainer,
                {
                    paddingTop: theme.screenContentPadding('child').paddingTop,
                    paddingBottom: rt.insets.bottom + theme.space(20),
                },
            ]}
        >
            {loading ? (
                <Spinner size={theme.space(5)} color={color ?? theme.colors.typography} />
            ) : (
                <Text style={styles.stateText}>{label}</Text>
            )}
        </View>
    );
};

const styles = StyleSheet.create((theme) => ({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    keyboardWrap: {
        flex: 1,
    },
    threadWrap: {
        flex: 1,
    },
    composerSticky: {
        position: 'absolute',
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: 1,
    },
    screenErrorWrap: {
        paddingHorizontal: theme.space(4),
        paddingBottom: theme.space(2),
        gap: theme.space(1),
    },
    error: {
        color: theme.colors.dangerText,
        fontSize: theme.fontSize.xs.fontSize,
        lineHeight: theme.fontSize.xs.lineHeight,
        fontWeight: theme.fontWeight.medium.fontWeight,
    },
    stateContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.space(2),
        paddingHorizontal: theme.space(6),
        backgroundColor: theme.colors.background,
    },
    stateText: {
        color: theme.colors.typography,
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
        textAlign: 'center',
        opacity: 0.7,
    },
}));

export default ThreadScreen;
