import { useGatewayStore } from '@/stores/gateway';
import { destinationIndex, visibleEvent, watchVisible, mountView } from '@/services/push/targets';
import type { ComposerReplyTarget } from '@/client/generated/composer_reply_target';
import { workflowMessage } from '@/services/threads/conversation/workflow-message';
import { WorkflowMessageRow } from './rows/workflow-message-row';
import type { ViewInstance } from 'react-native';
import { HtmlViewportContext } from './html-viewport';
import type { PioneerAvatar } from '@/client/generated/thread_tree_publication';
import { useTimelineDemand } from '@/client/timeline-demand';
import { mobileClientBinding } from '@/client/mobile-client-binding';
import { useThreadPresentation, useThreadRow } from '@/hooks/use-thread-presentation';
import {
    forwardRef,
    useCallback,
    useEffect,
    useImperativeHandle,
    useMemo,
    useRef,
    useState,
    type Ref,
    type ReactElement,
} from 'react';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import Reanimated, {
    interpolate,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    type SharedValue,
} from 'react-native-reanimated';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import { KeyboardAwareLegendList } from '@legendapp/list/keyboard';
import type { LegendListRef, OnViewableItemsChanged } from '@legendapp/list/react-native';
import { useTranslation } from 'react-i18next';

import type { ClientActiveThreadSnapshot } from '@/client';
import { formatElapsedMs } from '@/services/threads/conversation/localization';
import type { OpenTimelineArtifact, TimelineRow } from '@/services/threads/conversation/timeline';
import { PendingRequestCard } from '@/components/thread/cli-runtime-pending-requests';
import { Box } from '@/components/primitives/box';
import { HStack } from '@/components/primitives/hstack';
import { Text } from '@/components/primitives/text';
import Spinner from '@/components/feedback/spinner';
import { MessageActionsSheet } from '@/components/overlays/message-actions';

import {
    ArtifactRow,
    AssistantMessageRow,
    CommandExecutionRow,
    FileChangeRow,
    ReasoningRow,
    RunningRow,
    SystemEventRow,
    TaskAnchorRow,
    ToolCallRow,
    ToolGroupRow,
    UnknownRow,
    UserMessageRow,
    WorkGroupRow,
} from './rows';
import { defaultTimelineRowExpanded } from './row-expansion';
import { TIMELINE_SCROLL_BEHAVIOR, useTimelineScroll } from './use-timeline-scroll';
import { withMediaPlaceholders } from './timeline-media';
import { MediaSkeleton } from './rows/media-frame';
import { timelineRowsAreEqual } from './timeline-row-equality';
import {
    latestUserMessageIndex,
    viewedThroughLatestUserTurn,
    viewedTimelineRowIds,
} from './read-viewability';
import { VStack } from '@/components/primitives/vstack';
import {
    mobileArtifactActionKey,
    type MobileArtifactActionState,
} from '@/services/artifacts/mobile-action-state';
import type { RunningAnchors } from './running-anchor';
import { TimelineAvatarRail, TimelineAvatarRailController } from './timeline-avatar-rail';
import {
    TIMELINE_AVATAR_RAIL_WIDTH_UNITS,
    TIMELINE_AVATAR_SIZE_UNITS,
    TIMELINE_GROUP_VERTICAL_PADDING_UNITS,
    TimelineGroupingIndex,
    type TimelineAvatarSource,
    type TimelinePresentationContext,
    type TimelineRowLayout,
} from './timeline-grouping';
import { timelineAgentAuthorLabel, timelineAgentAuthorPresentation } from './timeline-author-label';

export type TimelineConversation = Pick<
    ClientActiveThreadSnapshot,
    'thread_id' | 'workspace_id' | 'thread'
>;

type ThreadTimelineProps = {
    conversation: TimelineConversation;
    pioneerAvatar?: PioneerAvatar | null;
    timelineIdentityKey: string;
    loading: boolean;
    closed: boolean;
    connected: boolean;
    emptyLabel: string;
    closedLabel: string;
    disconnectedLabel: string;
    loadingLabel: string;
    contentTopInset?: number;
    avatarRailTopInset?: number;
    contentBottomInset?: number;
    emptyReady?: boolean;
    openingToken?: number | null;
    openingEmptyConfirmed?: boolean;
    onOpeningFrame?: (token: number, empty: boolean) => void;
    ListHeaderComponent?: ReactElement | null;
    keyboardOffset: number;
    contentInsetEndAdjustment: SharedValue<number>;
    mcpServerIdByName: Readonly<Record<string, string>>;
    artifactWorkspaceId?: string | null;
    onOpenArtifact?: OpenTimelineArtifact;
    onOpenThreadFile?: (turnId: string, itemId: string, href: string) => void;
    onShareArtifact?: (artifactId: string, versionId: string | null) => void;
    onCancelArtifactDownload?: (
        artifactId: string,
        versionId: string | null,
        operationId: string,
    ) => void;
    artifactActionStateByKey?: Readonly<Record<string, MobileArtifactActionState>>;
    currentPrincipalId?: string | null;
    canReviewTasks?: boolean;
    canCancelTasks?: boolean;
    canRespondToAgentRequests?: boolean;
    onWorkflowCompose?: (target: ComposerReplyTarget) => void;
    presentationContext?: TimelinePresentationContext;
    onOpenMessageRevisions?: (turnId: string) => void;
    onReplyToMessage?: (row: Extract<TimelineRow, { type: 'user-message' }>) => void;
    onEditMessage?: (row: Extract<TimelineRow, { type: 'user-message' }>) => void;
    onDeleteMessage?: (row: Extract<TimelineRow, { type: 'user-message' }>) => void;
    onOpenMcpServer?: (serverId: string) => void;
    onOpenTaskThread?: (row: Extract<TimelineRow, { type: 'task-anchor' }>) => void;
    onExpandedKeysChange: (keys: string[]) => void;
    presentationActive?: boolean;
    onRefresh: () => Promise<void>;
};

const TIMELINE_DRAW_DISTANCE = 640;
const TIMELINE_ESTIMATED_ITEM_SIZE = 64;
const TIMELINE_CONTENT_BOTTOM_PADDING_UNITS = 6;
const TIMELINE_KEYBOARD_LIFT_BEHAVIOR = 'whenAtEnd';
const TIMELINE_VIEWABILITY_CONFIG = {
    itemVisiblePercentThreshold: 1,
};
type UserMessageTimelineRow = Extract<TimelineRow, { type: 'user-message' }>;
type AssistantMessageTimelineRow = Extract<TimelineRow, { type: 'assistant-message' }>;
type MessageActionsTimelineRow = UserMessageTimelineRow | AssistantMessageTimelineRow;
type MessageActionsTarget = {
    timelineIdentityKey: string;
    row: MessageActionsTimelineRow;
};
export const ThreadTimeline = forwardRef<LegendListRef, ThreadTimelineProps>((props, ref) => {
    return <ThreadTimelineContent key={props.timelineIdentityKey} {...props} timelineRef={ref} />;
});

ThreadTimeline.displayName = 'ThreadTimeline';

type ThreadTimelineContentProps = ThreadTimelineProps & {
    timelineRef: Ref<LegendListRef>;
};

const ThreadTimelineContent = ({
    conversation,
    pioneerAvatar,
    presentationActive = true,
    timelineIdentityKey,
    loading,
    closed,
    connected,
    emptyLabel,
    closedLabel,
    disconnectedLabel,
    loadingLabel,
    contentTopInset = 0,
    avatarRailTopInset = 0,
    contentBottomInset = 0,
    emptyReady = true,
    openingToken = null,
    openingEmptyConfirmed = false,
    onOpeningFrame,
    ListHeaderComponent,
    keyboardOffset,
    contentInsetEndAdjustment,
    mcpServerIdByName,
    artifactWorkspaceId,
    onOpenArtifact,
    onOpenThreadFile,
    onShareArtifact,
    onCancelArtifactDownload,
    artifactActionStateByKey,
    currentPrincipalId,
    canReviewTasks = false,
    canCancelTasks = false,
    canRespondToAgentRequests = false,
    onWorkflowCompose,
    presentationContext,
    onOpenMessageRevisions,
    onReplyToMessage,
    onEditMessage,
    onDeleteMessage,
    onOpenMcpServer,
    onOpenTaskThread,
    onExpandedKeysChange,
    onRefresh,
    timelineRef,
}: ThreadTimelineContentProps) => {
    const [refreshing, setRefreshing] = useState(false);
    const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
    const [messageActionsTarget, setMessageActionsTarget] = useState<MessageActionsTarget | null>(
        null,
    );
    const internalTimelineRef = useRef<LegendListRef | null>(null);
    const htmlViewportView = useRef<ViewInstance>(null);
    const htmlMeasurements = useRef(new Set<(top: number, height: number) => void>());
    const htmlFrame = useRef<number | null>(null);
    const htmlGeneration = useRef(0);
    const measureHtmlViewport = useCallback(() => {
        if (htmlFrame.current !== null || htmlMeasurements.current.size === 0) return;
        htmlFrame.current = requestAnimationFrame(() => {
            htmlFrame.current = null;
            const generation = ++htmlGeneration.current;
            htmlViewportView.current?.measureInWindow(
                (_x: number, top: number, _width: number, height: number) => {
                    if (generation !== htmlGeneration.current) return;
                    for (const measure of htmlMeasurements.current) measure(top, height);
                },
            );
        });
    }, []);
    const htmlViewport = useMemo(
        () => ({
            subscribe: (measure: (top: number, height: number) => void) => {
                htmlMeasurements.current.add(measure);
                measureHtmlViewport();
                return () => {
                    htmlMeasurements.current.delete(measure);
                };
            },
        }),
        [measureHtmlViewport],
    );
    useEffect(
        () => () => {
            ++htmlGeneration.current;
            if (htmlFrame.current !== null) cancelAnimationFrame(htmlFrame.current);
            htmlMeasurements.current.clear();
        },
        [],
    );

    const avatarRailController = useMemo(() => new TimelineAvatarRailController(), []);
    const { runningAnchors } = avatarRailController;
    const reducedMotion = useReducedMotion();
    const listScrollOffset = useSharedValue(0);
    const listSharedValues = useMemo(
        () => ({ scrollOffset: listScrollOffset }),
        [listScrollOffset],
    );
    useImperativeHandle(timelineRef, () => internalTimelineRef.current as LegendListRef);

    useEffect(() => {
        avatarRailController.setVisibleGroups(timelineIdentityKey, []);
    }, [avatarRailController, timelineIdentityKey]);

    const messageActionsRow =
        messageActionsTarget?.timelineIdentityKey === timelineIdentityKey
            ? messageActionsTarget.row
            : null;
    const messageActionsRowKey = messageActionsRow?.key ?? null;
    const openMessageActions = useCallback(
        (row: MessageActionsTimelineRow) => {
            setMessageActionsTarget({ timelineIdentityKey, row });
        },
        [timelineIdentityKey],
    );
    const closeMessageActions = useCallback(() => {
        setMessageActionsTarget(null);
    }, []);

    const expandedKeys = useMemo(
        () => Object.keys(expandedRows).filter((key) => expandedRows[key]),
        [expandedRows],
    );

    const {
        layoutRows: publishedRows,
        groups,
        snapshot: timelineSnapshot,
    } = useThreadPresentation(conversation.thread_id);
    const publishTimelineDemand = useTimelineDemand(
        timelineSnapshot,
        presentationActive && connected,
    );
    const timelineScroll = useTimelineScroll(
        timelineIdentityKey,
        publishedRows,
        internalTimelineRef,
    );
    const rows = useMemo(
        () =>
            withMediaPlaceholders(
                publishedRows,
                conversation.thread,
                !!presentationContext?.taskChildThread,
            ),
        [publishedRows, conversation.thread, presentationContext?.taskChildThread],
    );
    const timelineGrouping = useMemo(
        () =>
            TimelineGroupingIndex.fromSnapshot(
                rows,
                groups,
                currentPrincipalId,
                presentationContext,
            ),
        [currentPrincipalId, presentationContext, rows, groups],
    );
    const updateVisibleAvatarGroups = useCallback(
        (visibleIndices: number[]) => {
            const nextKeys = timelineGrouping.visibleAvatarGroupKeys(visibleIndices);
            avatarRailController.setVisibleGroups(timelineIdentityKey, nextKeys);
        },
        [avatarRailController, timelineGrouping, timelineIdentityKey],
    );
    const handleTimelineItemSizeChanged = useCallback(
        ({ index }: { index: number }) => {
            runningAnchors.schedule();
            const group = timelineGrouping.avatarGroupAt(index);
            if (group?.endIndex === index) {
                avatarRailController.synchronizeGroup(group.key);
            }
        },
        [avatarRailController, runningAnchors, timelineGrouping],
    );

    useEffect(() => {
        avatarRailController.synchronizeVisibleGroups();
    }, [avatarRailController, timelineGrouping]);

    const rowCount = rows.length;
    // The list is keyed by timelineIdentityKey. Returning to an already visible
    // list may not produce another viewability event, so retain its last result.
    const openingVisible = useRef(false);
    const reportedOpening = useRef<number | null>(null);
    const openingFrame = useRef<number | null>(null);
    const emptyTimeline = rowCount === 0;
    const scheduleOpeningFrame = useCallback(
        (empty: boolean) => {
            if (
                !presentationActive ||
                openingToken === null ||
                reportedOpening.current === openingToken ||
                !onOpeningFrame ||
                openingFrame.current !== null
            )
                return;
            openingFrame.current = requestAnimationFrame(() => {
                openingFrame.current = null;
                if (empty || openingVisible.current) {
                    reportedOpening.current = openingToken;
                    onOpeningFrame(openingToken, empty);
                }
            });
        },
        [openingToken, onOpeningFrame, presentationActive],
    );
    useEffect(() => {
        if (emptyTimeline) {
            openingVisible.current = false;
            if (emptyReady && openingEmptyConfirmed) scheduleOpeningFrame(true);
        } else if (openingVisible.current) scheduleOpeningFrame(false);
        return () => {
            if (openingFrame.current !== null) cancelAnimationFrame(openingFrame.current);
            openingFrame.current = null;
        };
    }, [emptyTimeline, emptyReady, openingEmptyConfirmed, scheduleOpeningFrame]);

    useEffect(() => {
        onExpandedKeysChange(expandedKeys);
    }, [expandedKeys, onExpandedKeysChange]);
    useEffect(() => {
        if (presentationActive && conversation.thread_id)
            mobileClientBinding.dispatch({
                schema_version: 1,
                intent: {
                    kind: 'set_timeline_expansion',
                    thread_id: conversation.thread_id,
                    row_ids: expandedKeys,
                    collapsed_row_ids: Object.keys(expandedRows).filter(
                        (key) => !expandedRows[key],
                    ),
                },
            });
    }, [conversation.thread_id, expandedKeys, expandedRows, presentationActive]);

    const handleRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            await onRefresh();
        } finally {
            setRefreshing(false);
        }
    }, [onRefresh]);

    const { consumeScroll, earlier } = publishTimelineDemand;
    const toggleExpandedRow = useCallback(
        (row: TimelineRow) => {
            if (row.workDetail) {
                if (row.workDetail === 'loading' || !presentationActive || !conversation.thread_id)
                    return;
                consumeScroll(timelineScroll.scrollGeneration());
                const open = row.workDetail === 'open';
                mobileClientBinding.dispatch({
                    schema_version: 1,
                    intent: {
                        kind: 'set_timeline_expansion',
                        thread_id: conversation.thread_id,
                        row_ids: open ? [] : [row.key],
                        collapsed_row_ids: open ? [row.key] : [],
                    },
                });
                return;
            }
            const expanded = !(expandedRows[row.key] ?? defaultTimelineRowExpanded(row));
            consumeScroll(timelineScroll.scrollGeneration());
            timelineScroll.prepareExpansion(
                row,
                expanded,
                publishedRows,
                internalTimelineRef.current,
            );
            setExpandedRows((current) => ({ ...current, [row.key]: expanded }));
        },
        [
            expandedRows,
            publishedRows,
            timelineScroll,
            consumeScroll,
            presentationActive,
            conversation.thread_id,
        ],
    );

    const listExtraData = useMemo(
        () => ({
            expandedRows,
            mcpServerIdByName,
            artifactWorkspaceId,
            artifactActionStateByKey,
            currentPrincipalId,
            canReviewTasks,
            canCancelTasks,
            canRespondToAgentRequests,
            onWorkflowCompose,
            messageActionsRowKey,
            timelineGrouping,
        }),
        [
            artifactActionStateByKey,
            artifactWorkspaceId,
            currentPrincipalId,
            canReviewTasks,
            canCancelTasks,
            canRespondToAgentRequests,
            onWorkflowCompose,
            expandedRows,
            messageActionsRowKey,
            mcpServerIdByName,
            timelineGrouping,
        ],
    );

    const emptyMessage = closed ? closedLabel : connected ? emptyLabel : disconnectedLabel;

    const visibleKeys = useRef(new Set<string>());
    const endpoint = useGatewayStore((state) => state.connectionGatewayId);
    const connectionId = useGatewayStore((state) => state.sessionConnectionGeneration);
    const ready =
        timelineSnapshot?.thread_id === conversation.thread_id &&
        !!timelineSnapshot?.has_loaded_page;
    useEffect(() => {
        visibleKeys.current.clear();
    }, [timelineIdentityKey, endpoint, connectionId]);
    useEffect(() => {
        const thread = conversation.thread_id;
        const workspace = conversation.workspace_id;
        if (
            !presentationActive ||
            !connected ||
            !endpoint ||
            !thread ||
            !workspace ||
            connectionId == null
        )
            return;
        const release = mountView({
            endpoint,
            workspace,
            thread,
            connectionId,
            ready,
            refresh: onRefresh,
            earlier: () =>
                earlier(() => {
                    timelineScroll.markScrollIntent();
                    return timelineScroll.scrollGeneration();
                }),
            focus: (target) => {
                const index = destinationIndex(rows, target);
                const list = internalTimelineRef.current;
                if (!list || !ready) return 'pending';
                if (index < 0 && target.kind === 'review' && target.anchorTurnId) {
                    const group = rows.find(
                        (r) => r.type === 'work-group' && r.turnId === target.anchorTurnId,
                    );
                    if (
                        group?.type === 'work-group' &&
                        !(expandedRows[group.key] ?? group.expanded)
                    ) {
                        toggleExpandedRow(group);
                        return 'pending';
                    }
                }
                if (index < 0) return 'missing';
                const row = rows[index];
                const expand =
                    (target.kind === 'review' && row.type === 'tool-call') ||
                    (target.kind === 'workflow' && row.type === 'system-event' && !target.nested);
                if (
                    expand &&
                    !(row.workDetail ? row.workDetail === 'open' : expandedRows[row.key])
                ) {
                    toggleExpandedRow(row);
                    return 'pending';
                }
                if (visibleKeys.current.has(row.key)) return 'visible';
                timelineScroll.markScrollIntent();
                void list
                    .scrollToIndex({ index, animated: false, viewPosition: 0.25 })
                    .catch(() => {});
                // The list confirms visibility after layout, including after an expansion or prepend.
                return 'pending';
            },
        });
        const unwatch = watchVisible((message) => {
            const state = useGatewayStore.getState();
            if (
                endpoint !== state.connectionGatewayId ||
                connectionId !== state.sessionConnectionGeneration ||
                !visibleEvent(
                    message,
                    workspace,
                    thread,
                    rows.filter(
                        (row) =>
                            visibleKeys.current.has(row.key) &&
                            (row.type !== 'tool-call' ||
                                (row.workDetail
                                    ? row.workDetail === 'open'
                                    : expandedRows[row.key])),
                    ),
                )
            )
                return false;
            void onRefresh().catch(() => {});
            return true;
        });
        return () => {
            unwatch();
            release();
        };
    }, [
        presentationActive,
        connected,
        endpoint,
        connectionId,
        ready,
        conversation.thread_id,
        conversation.workspace_id,
        onRefresh,
        rows,
        earlier,
        timelineScroll,
        expandedRows,
        toggleExpandedRow,
    ]);

    const openWorkflowSource = useCallback(
        (itemId: string) => {
            const index = rows.findIndex(
                (row) => row.type === 'system-event' && row.itemId === itemId,
            );
            const list = internalTimelineRef.current;
            if (index < 0 || !list) return false;
            void list.scrollToIndex({ index, animated: false, viewPosition: 0 });
            return true;
        },
        [rows],
    );

    const renderTimelineItem = useCallback(
        ({ item, index }: { item: TimelineRow; index: number }) => (
            <TimelineRowContainer
                row={item}
                threadId={conversation.thread_id ?? ''}
                rowLayout={timelineGrouping.rowLayout(index)}
                runningAnchors={runningAnchors}
                avatarSource={timelineGrouping.avatarGroupAt(index)?.source ?? null}
                expanded={expandedRows[item.key]}
                mcpServerIdByName={mcpServerIdByName}
                artifactWorkspaceId={artifactWorkspaceId}
                onOpenArtifact={onOpenArtifact}
                onOpenThreadFile={onOpenThreadFile}
                onShareArtifact={onShareArtifact}
                onCancelArtifactDownload={onCancelArtifactDownload}
                artifactActionStateByKey={artifactActionStateByKey}
                currentPrincipalId={currentPrincipalId}
                canReviewTasks={canReviewTasks}
                canCancelTasks={canCancelTasks}
                canRespondToAgentRequests={canRespondToAgentRequests}
                onWorkflowCompose={onWorkflowCompose}
                presentationContext={presentationContext}
                messageActionsRowKey={messageActionsRowKey}
                onOpenMessageActions={openMessageActions}
                onOpenMcpServer={onOpenMcpServer}
                onOpenTaskThread={onOpenTaskThread}
                onOpenWorkflowSource={openWorkflowSource}
                onToggleExpanded={toggleExpandedRow}
            />
        ),
        [
            expandedRows,
            runningAnchors,
            conversation.thread_id,
            timelineGrouping,
            mcpServerIdByName,
            artifactWorkspaceId,
            onOpenArtifact,
            onOpenThreadFile,
            onShareArtifact,
            onCancelArtifactDownload,
            artifactActionStateByKey,
            currentPrincipalId,
            canReviewTasks,
            canCancelTasks,
            canRespondToAgentRequests,
            onWorkflowCompose,
            presentationContext,
            messageActionsRowKey,
            openMessageActions,
            onOpenMcpServer,
            onOpenTaskThread,
            toggleExpandedRow,
            openWorkflowSource,
        ],
    );
    const getTimelineItemType = useCallback(
        (row: TimelineRow, index: number) => {
            const rowLayout = timelineGrouping.rowLayout(index);
            const groupPosition = rowLayout.startsAvatarGroup
                ? 'start'
                : rowLayout.compactTopSpacing
                  ? 'continuation'
                  : 'single';
            const kind = row.mediaPlaceholder ? 'media-placeholder' : row.type;
            return `${kind}:${rowLayout.groupKind}:${groupPosition}`;
        },
        [timelineGrouping],
    );
    const latestUserIndex = useMemo(() => latestUserMessageIndex(rows), [rows]);
    const handleViewableItemsChanged = useCallback<
        NonNullable<OnViewableItemsChanged<TimelineRow>>
    >(
        (info) => {
            const visibleIndices = info.viewableItems
                .map((token) => token.index)
                .filter((index) => index >= 0 && index < rows.length);
            visibleKeys.current = new Set(visibleIndices.map((i) => rows[i].key));
            openingVisible.current = visibleIndices.length > 0;
            if (openingVisible.current) scheduleOpeningFrame(false);
            updateVisibleAvatarGroups(visibleIndices);
            const latest = rows[latestUserIndex];
            const viewedThroughTurnId = viewedThroughLatestUserTurn(
                rows,
                visibleIndices,
                latestUserIndex,
            );
            const indices = visibleIndices.length ? visibleIndices : [info.start, info.end];
            const rowIds = indices.flatMap((index) => (rows[index] ? [rows[index].key] : []));
            publishTimelineDemand.update(
                rowIds,
                latest?.type === 'user-message' ? latest.turnId : null,
                viewedThroughTurnId,
                timelineScroll.scrollGeneration(),
                viewedTimelineRowIds(rows, visibleIndices),
            );
        },
        [
            latestUserIndex,
            publishTimelineDemand,
            rows,
            timelineScroll,
            updateVisibleAvatarGroups,
            scheduleOpeningFrame,
        ],
    );

    return (
        <HtmlViewportContext.Provider value={htmlViewport}>
            <Box ref={htmlViewportView} collapsable={false} style={styles.timelineRoot}>
                <KeyboardAwareLegendList<TimelineRow>
                    key={timelineIdentityKey}
                    ref={internalTimelineRef}
                    innerViewRef={runningAnchors.contentRef}
                    {...TIMELINE_SCROLL_BEHAVIOR}
                    contentInsetEndAdjustment={contentInsetEndAdjustment}
                    data={rows}
                    drawDistance={TIMELINE_DRAW_DISTANCE}
                    estimatedItemSize={TIMELINE_ESTIMATED_ITEM_SIZE}
                    extraData={listExtraData}
                    getItemType={getTimelineItemType}
                    itemsAreEqual={timelineRowsAreEqual}
                    keyExtractor={(row) => row.key}
                    keyboardDismissMode="interactive"
                    keyboardLiftBehavior={TIMELINE_KEYBOARD_LIFT_BEHAVIOR}
                    keyboardOffset={keyboardOffset}
                    ListHeaderComponent={ListHeaderComponent}
                    onMomentumScrollBegin={timelineScroll.markScrollIntent}
                    onContentSizeChange={runningAnchors.schedule}
                    onItemSizeChanged={handleTimelineItemSizeChanged}
                    onScroll={measureHtmlViewport}
                    onLayout={measureHtmlViewport}
                    onScrollBeginDrag={timelineScroll.markScrollIntent}
                    onViewableItemsChanged={handleViewableItemsChanged}
                    onRefresh={handleRefresh}
                    recycleItems
                    refreshing={refreshing}
                    renderItem={renderTimelineItem}
                    sharedValues={listSharedValues}
                    scrollEnabled={rowCount > 0}
                    scrollEventThrottle={16}
                    showsVerticalScrollIndicator={false}
                    style={styles.timelineList}
                    viewabilityConfig={TIMELINE_VIEWABILITY_CONFIG}
                    contentContainerStyle={[
                        styles.content,
                        contentTopInset > 0 && { paddingTop: contentTopInset },
                    ]}
                />
                <TimelineAvatarRail
                    controller={avatarRailController}
                    pioneerFrame={pioneerAvatar?.rest_frame}
                    pioneerRevision={
                        reducedMotion
                            ? pioneerAvatar?.static_revision
                            : pioneerAvatar?.animated_revision
                    }
                    connected={connected}
                    contentInsetEndAdjustment={contentInsetEndAdjustment}
                    contentTopInset={contentTopInset}
                    grouping={timelineGrouping}
                    listRef={internalTimelineRef}
                    scrollOffset={listScrollOffset}
                    timelineIdentityKey={timelineIdentityKey}
                    viewportTopInset={avatarRailTopInset}
                />
                {rowCount === 0 && emptyReady ? (
                    <TimelineEmptyOverlay
                        loading={loading}
                        message={emptyMessage}
                        loadingLabel={loadingLabel}
                        contentTopInset={contentTopInset}
                        contentBottomInset={contentBottomInset}
                        keyboardOffset={keyboardOffset}
                    />
                ) : null}
                <MessageActionsSheet
                    row={messageActionsRow}
                    currentPrincipalId={currentPrincipalId}
                    onClose={closeMessageActions}
                    onOpenRevisions={onOpenMessageRevisions}
                    onReply={onReplyToMessage}
                    onEdit={onEditMessage}
                    onDelete={onDeleteMessage}
                />
            </Box>
        </HtmlViewportContext.Provider>
    );
};

const TimelineEmptyOverlay = ({
    loading,
    message,
    loadingLabel,
    contentTopInset,
    contentBottomInset,
    keyboardOffset,
}: {
    loading: boolean;
    message: string;
    loadingLabel: string;
    contentTopInset: number;
    contentBottomInset: number;
    keyboardOffset: number;
}) => {
    const { theme } = useUnistyles();
    const { height, progress } = useReanimatedKeyboardAnimation();

    const animatedStyle = useAnimatedStyle(() => {
        const openedOffset = interpolate(progress.value, [0, 1], [0, keyboardOffset]);

        return {
            transform: [{ translateY: (height.value + openedOffset) / 2 }],
        };
    }, [keyboardOffset]);

    return (
        <Box pointerEvents="none" style={styles.emptyOverlay}>
            <Reanimated.View style={[styles.emptyAnimatedFrame, animatedStyle]}>
                {loading ? (
                    <VStack
                        style={[
                            styles.loadingWrap,
                            contentTopInset > 0 && { paddingTop: contentTopInset },
                            contentBottomInset > 0 && { paddingBottom: contentBottomInset },
                        ]}
                    >
                        <Spinner color={theme.colors.infoText} />
                        <Text style={styles.loadingText}>{loadingLabel}</Text>
                    </VStack>
                ) : (
                    <Box
                        style={[
                            styles.emptyWrap,
                            contentTopInset > 0 && { paddingTop: contentTopInset },
                            contentBottomInset > 0 && { paddingBottom: contentBottomInset },
                        ]}
                    >
                        <Text style={styles.emptyText}>{message}</Text>
                    </Box>
                )}
            </Reanimated.View>
        </Box>
    );
};

const TimelineRowContainer = ({
    row: layoutRow,
    threadId,
    rowLayout,
    avatarSource,
    runningAnchors,
    expanded,
    mcpServerIdByName,
    artifactWorkspaceId,
    onOpenArtifact,
    onOpenThreadFile,
    onShareArtifact,
    onCancelArtifactDownload,
    artifactActionStateByKey,
    currentPrincipalId,
    canReviewTasks,
    canCancelTasks,
    canRespondToAgentRequests,
    onWorkflowCompose,
    presentationContext,
    messageActionsRowKey,
    onOpenMessageActions,
    onOpenMcpServer,
    onOpenTaskThread,
    onOpenWorkflowSource,
    onToggleExpanded,
}: {
    row: TimelineRow;
    threadId: string;
    rowLayout: TimelineRowLayout;
    avatarSource: TimelineAvatarSource | null;
    runningAnchors: RunningAnchors;
    expanded?: boolean;
    mcpServerIdByName: Readonly<Record<string, string>>;
    artifactWorkspaceId?: string | null;
    onOpenArtifact?: OpenTimelineArtifact;
    onOpenThreadFile?: (turnId: string, itemId: string, href: string) => void;
    onShareArtifact?: (artifactId: string, versionId: string | null) => void;
    onCancelArtifactDownload?: (
        artifactId: string,
        versionId: string | null,
        operationId: string,
    ) => void;
    artifactActionStateByKey?: Readonly<Record<string, MobileArtifactActionState>>;
    currentPrincipalId?: string | null;
    canReviewTasks: boolean;
    canCancelTasks: boolean;
    canRespondToAgentRequests: boolean;
    onWorkflowCompose?: (target: ComposerReplyTarget) => void;
    presentationContext?: TimelinePresentationContext;
    messageActionsRowKey: string | null;
    onOpenMessageActions: (row: MessageActionsTimelineRow) => void;
    onOpenMcpServer?: (serverId: string) => void;
    onOpenTaskThread?: (row: Extract<TimelineRow, { type: 'task-anchor' }>) => void;
    onOpenWorkflowSource: (itemId: string) => boolean;
    onToggleExpanded: (row: TimelineRow) => void;
}) => {
    const { t } = useTranslation('threads');
    const row = useElapsedRow(useThreadRow(threadId, layoutRow));
    const isAgentGroup = rowLayout.groupKind === 'agent';
    const agentAuthor = avatarSource?.kind === 'agent' ? avatarSource.author : null;
    const agentAuthorPresentation = timelineAgentAuthorPresentation(agentAuthor);
    const agentAuthorLabel = timelineAgentAuthorLabel(agentAuthor);
    const displayedAgentLabel = agentAuthorLabel ?? t('modeAgentLabel');

    return (
        <Box
            style={[
                styles.timelineRow,
                isAgentGroup && styles.agentTimelineRow,
                isAgentGroup && rowLayout.startsAvatarGroup && styles.agentGroupStart,
            ]}
        >
            {isAgentGroup && rowLayout.startsAvatarGroup ? (
                <HStack
                    accessible
                    accessibilityLabel={displayedAgentLabel}
                    style={styles.agentAuthor}
                >
                    <Text numberOfLines={1} style={styles.agentName}>
                        {agentAuthorPresentation
                            ? agentAuthorPresentation.displayName || '\u00a0'
                            : t('modeAgentLabel')}
                    </Text>
                    {agentAuthorPresentation?.nickname ? (
                        <Text numberOfLines={1} style={styles.agentNickname}>
                            @{agentAuthorPresentation.nickname}
                        </Text>
                    ) : null}
                </HStack>
            ) : null}
            <TimelineRowRenderer
                runningAnchors={runningAnchors}
                row={row}
                threadId={threadId}
                compactTopSpacing={rowLayout.compactTopSpacing}
                expanded={
                    row.workDetail
                        ? row.workDetail === 'open'
                        : (expanded ?? defaultTimelineRowExpanded(row))
                }
                mcpServerIdByName={mcpServerIdByName}
                artifactWorkspaceId={artifactWorkspaceId}
                onOpenArtifact={onOpenArtifact}
                onOpenThreadFile={onOpenThreadFile}
                onShareArtifact={onShareArtifact}
                onCancelArtifactDownload={onCancelArtifactDownload}
                artifactActionStateByKey={artifactActionStateByKey}
                currentPrincipalId={currentPrincipalId}
                canReviewTasks={canReviewTasks}
                canCancelTasks={canCancelTasks}
                canRespondToAgentRequests={canRespondToAgentRequests}
                onWorkflowCompose={onWorkflowCompose}
                presentationContext={presentationContext}
                messageActionsRowKey={messageActionsRowKey}
                onOpenMessageActions={onOpenMessageActions}
                artifactActionState={
                    row.type === 'artifact'
                        ? artifactActionStateByKey?.[
                              mobileArtifactActionKey(
                                  artifactWorkspaceId ?? '',
                                  row.artifactId,
                                  null,
                              )
                          ]
                        : undefined
                }
                onOpenMcpServer={onOpenMcpServer}
                onOpenTaskThread={onOpenTaskThread}
                onOpenWorkflowSource={onOpenWorkflowSource}
                onToggleExpanded={() => onToggleExpanded(row)}
            />
        </Box>
    );
};

const TimelineRowRenderer = ({
    row,
    threadId,
    compactTopSpacing,
    runningAnchors,
    expanded,
    mcpServerIdByName,
    artifactWorkspaceId,
    onOpenArtifact,
    onOpenThreadFile,
    onShareArtifact,
    onCancelArtifactDownload,
    artifactActionState,
    artifactActionStateByKey,
    currentPrincipalId,
    canReviewTasks,
    canCancelTasks,
    canRespondToAgentRequests,
    onWorkflowCompose,
    presentationContext,
    messageActionsRowKey,
    onOpenMessageActions,
    onOpenMcpServer,
    onOpenTaskThread,
    onOpenWorkflowSource,
    onToggleExpanded,
}: {
    row: TimelineRow;
    threadId: string;
    compactTopSpacing: boolean;
    runningAnchors: RunningAnchors;
    expanded: boolean;
    mcpServerIdByName: Readonly<Record<string, string>>;
    artifactWorkspaceId?: string | null;
    onOpenArtifact?: OpenTimelineArtifact;
    onOpenThreadFile?: (turnId: string, itemId: string, href: string) => void;
    onShareArtifact?: (artifactId: string, versionId: string | null) => void;
    onCancelArtifactDownload?: (
        artifactId: string,
        versionId: string | null,
        operationId: string,
    ) => void;
    artifactActionState?: MobileArtifactActionState;
    artifactActionStateByKey?: Readonly<Record<string, MobileArtifactActionState>>;
    currentPrincipalId?: string | null;
    canReviewTasks: boolean;
    canCancelTasks: boolean;
    canRespondToAgentRequests: boolean;
    onWorkflowCompose?: (target: ComposerReplyTarget) => void;
    presentationContext?: TimelinePresentationContext;
    messageActionsRowKey: string | null;
    onOpenMessageActions: (row: MessageActionsTimelineRow) => void;
    onOpenMcpServer?: (serverId: string) => void;
    onOpenTaskThread?: (row: Extract<TimelineRow, { type: 'task-anchor' }>) => void;
    onOpenWorkflowSource: (itemId: string) => boolean;
    onToggleExpanded: () => void;
}) => {
    if (row.mediaPlaceholder) return <MediaSkeleton speech={row.mediaPlaceholder === 'speech'} />;
    switch (row.type) {
        case 'user-message':
            return (
                <UserMessageRow
                    row={row}
                    compactTopSpacing={compactTopSpacing}
                    artifactWorkspaceId={artifactWorkspaceId}
                    onOpenArtifact={onOpenArtifact}
                    onOpenLocalFile={
                        onOpenThreadFile
                            ? (href) => onOpenThreadFile(row.turnId, row.itemId, href)
                            : undefined
                    }
                    onShareArtifact={onShareArtifact}
                    onCancelArtifactDownload={onCancelArtifactDownload}
                    artifactActionStateByKey={artifactActionStateByKey}
                    currentPrincipalId={currentPrincipalId}
                    onLongPress={(messageRow) => onOpenMessageActions(messageRow)}
                    textSelectionEnabled={messageActionsRowKey !== row.key}
                />
            );
        case 'assistant-message':
            return (
                <AssistantMessageRow
                    workspaceId={artifactWorkspaceId}
                    row={row}
                    threadId={threadId}
                    expanded={expanded}
                    onToggle={onToggleExpanded}
                    onLongPress={() => onOpenMessageActions(row)}
                    onOpenLocalFile={
                        onOpenThreadFile
                            ? (href) => onOpenThreadFile(row.turnId, row.itemId, href)
                            : undefined
                    }
                />
            );
        case 'reasoning':
            return <ReasoningRow row={row} expanded={expanded} onToggle={onToggleExpanded} />;
        case 'system-event':
            return (
                <SystemEventRow
                    onOpenSource={onOpenWorkflowSource}
                    row={row}
                    expanded={expanded}
                    onToggle={onToggleExpanded}
                />
            );
        case 'command-execution':
            return (
                <CommandExecutionRow row={row} expanded={expanded} onToggle={onToggleExpanded} />
            );
        case 'file-change':
            return <FileChangeRow row={row} expanded={expanded} onToggle={onToggleExpanded} />;
        case 'tool-call':
            return (
                <ToolCallRow
                    row={row}
                    threadId={threadId}
                    expanded={expanded}
                    canReviewTasks={canReviewTasks}
                    canCancelTasks={canCancelTasks}
                    mcpServerIdByName={mcpServerIdByName}
                    onOpenMcpServer={onOpenMcpServer}
                    onToggle={onToggleExpanded}
                />
            );
        case 'task-anchor':
            return <TaskAnchorRow row={row} onOpenTaskThread={onOpenTaskThread} />;
        case 'work-group':
            return <WorkGroupRow row={row} expanded={expanded} onToggle={onToggleExpanded} />;
        case 'tool-group':
            return <ToolGroupRow row={row} expanded={expanded} onToggle={onToggleExpanded} />;
        case 'running':
            return (
                <RunningRow
                    row={row}
                    anchors={presentationContext?.taskChildThread ? runningAnchors : undefined}
                />
            );
        case 'pending-request': {
            const message = workflowMessage(row.entry.request);
            if (message) {
                return (
                    <WorkflowMessageRow
                        key={JSON.stringify([row.key, message.question.messageVersion])}
                        message={message}
                        threadId={threadId}
                        currentPrincipalId={currentPrincipalId}
                        canRespond={canRespondToAgentRequests}
                        onCompose={onWorkflowCompose}
                        onOpenArtifact={onOpenArtifact}
                    />
                );
            }
            return (
                <PendingRequestCard
                    threadId={threadId}
                    entry={row.entry}
                    canRespond={canRespondToAgentRequests}
                />
            );
        }
        case 'artifact':
            return (
                <ArtifactRow
                    row={row}
                    actionState={artifactActionState}
                    onOpen={onOpenArtifact}
                    onShare={onShareArtifact}
                    onCancelDownload={onCancelArtifactDownload}
                />
            );
        case 'unknown':
            return <UnknownRow row={row} />;
    }
};

const isActiveStatus = (status: string) => {
    const normalized = status.toLowerCase();
    return (
        normalized.includes('running') ||
        normalized.includes('stream') ||
        normalized.includes('pending')
    );
};

type StreamingTimelineRow = Extract<
    TimelineRow,
    | { type: 'assistant-message' }
    | { type: 'reasoning' }
    | { type: 'command-execution' }
    | { type: 'file-change' }
    | { type: 'tool-call' }
    | { type: 'task-anchor' }
>;

const timelineRowIsStreaming = (row: TimelineRow): row is StreamingTimelineRow => {
    switch (row.type) {
        case 'assistant-message':
        case 'reasoning':
        case 'command-execution':
            return row.streaming;
        case 'file-change':
        case 'tool-call':
            return isActiveStatus(row.status);
        case 'task-anchor':
            return row.status.toLowerCase() === 'running';
        default:
            return false;
    }
};

// Only mounted live cells tick. A timer must not invalidate the list or avatar layout.
const useElapsedRow = (row: TimelineRow): TimelineRow => {
    const live = !row.mediaPlaceholder && (row.type === 'running' || timelineRowIsStreaming(row));
    const started = live ? row.startedAtUnixMs : null;
    const [tick, setTick] = useState(() => ({ started, now: Date.now() }));
    useEffect(() => {
        if (started == null) return;
        const timer = setInterval(() => setTick({ started, now: Date.now() }), 1000);
        return () => clearInterval(timer);
    }, [started]);
    if (!live || tick.started !== started) return row;
    const elapsed = started == null ? 0 : tick.now - started;
    const elapsedLabel = elapsed >= 1000 ? formatElapsedMs(elapsed) : null;
    return row.elapsedLabel === elapsedLabel ? row : { ...row, elapsedLabel };
};

const styles = StyleSheet.create((theme) => ({
    timelineRoot: {
        flex: 1,
        overflow: 'hidden',
    },
    timelineList: {
        flex: 1,
    },
    timelineRow: {
        width: '100%',
        maxWidth: '100%',
    },
    agentTimelineRow: {
        paddingLeft: theme.space(TIMELINE_AVATAR_RAIL_WIDTH_UNITS),
    },
    agentGroupStart: {
        paddingTop: theme.space(TIMELINE_GROUP_VERTICAL_PADDING_UNITS),
    },
    agentAuthor: {
        maxWidth: '82%',
        minHeight: theme.space(TIMELINE_AVATAR_SIZE_UNITS),
        alignItems: 'center',
        gap: theme.space(2),
        marginBottom: theme.space(1.5),
    },
    agentName: {
        minWidth: 0,
        flexShrink: 1,
        color: theme.colors.typography,
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
        fontWeight: theme.fontWeight.semibold.fontWeight,
    },
    agentNickname: {
        minWidth: 0,
        flexShrink: 1,
        color: theme.colors.typography,
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
        opacity: 0.6,
    },
    content: {
        paddingHorizontal: theme.space(2),
        paddingBottom: theme.space(TIMELINE_CONTENT_BOTTOM_PADDING_UNITS),
    },
    emptyOverlay: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
    },
    emptyAnimatedFrame: {
        flex: 1,
    },
    loadingWrap: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.space(2),
        paddingHorizontal: theme.space(6),
    },
    loadingText: {
        color: theme.colors.textMuted,
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
    },
    emptyWrap: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.space(3),
        paddingHorizontal: theme.space(6),
    },
    emptyText: {
        color: theme.colors.textMuted,
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
        textAlign: 'center',
    },
    emptyRefreshButton: {
        minHeight: theme.space(10),
        minWidth: theme.space(28),
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: theme.radius.lg,
        backgroundColor: theme.colors.accent,
        paddingHorizontal: theme.space(3.5),
    },
    emptyRefreshButtonPressed: {
        opacity: 0.82,
    },
    emptyRefreshText: {
        color: theme.colors.accentForeground,
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
        fontWeight: theme.fontWeight.bold.fontWeight,
    },
}));
