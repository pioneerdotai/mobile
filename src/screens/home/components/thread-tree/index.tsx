import { useMemo } from 'react';
import { Platform } from 'react-native';
import { ScrollViewMarker } from 'react-native-screens/experimental';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useReducedMotion } from 'react-native-reanimated';
import { StyleSheet } from 'react-native-unistyles';
import { useShallow } from 'zustand/react/shallow';

import type { Thread } from '@/client';
import { useAuthenticatedAvatar } from '@/client/avatars';
import { Button } from '@/components/buttons/base';
import { CreateButton } from '@/components/buttons/create';
import { Box } from '@/components/primitives/box';
import { ScrollView } from '@/components/primitives/scrollview';
import { Text } from '@/components/primitives/text';
import { VStack } from '@/components/primitives/vstack';
import { ThreadTreeList, type FlatThreadSection } from '@/components/thread-tree/thread-tree-list';
import { useAdministrationCapabilities } from '@/hooks/use-administration-capabilities';
import { useEditor } from '@/hooks/use-editor';
import { screenScrollEdgeEffects } from '@/hooks/use-screen';
import { useThreadTreeLevel } from '@/hooks/use-thread-tree';
import { useWorkspace } from '@/hooks/use-workspace';
import { beginThreadOpening } from '@/services/telemetry/thread-opening';
import { useGatewayStore } from '@/stores/gateway';

import { PushBanner } from '../push-banner';
import { Workspace } from '../workspace';

const ThreadTree = () => {
    const { t } = useTranslation(['threads', 'gateway']);
    const router = useRouter();
    const { navigate } = useEditor();
    const capabilities = useAdministrationCapabilities();
    const canManageWorkspace = capabilities.data?.can_manage_workspace ?? false;
    const { activeWorkspaceId, bootstrappedConnectionId } = useWorkspace();
    const {
        activeGatewayId,
        connectionId,
        connectionState,
        terminalReason,
        hasSavedGateway,
        setGatewaySwitcherOpen,
    } = useGatewayStore(
        useShallow((state) => {
            const activeGateway = (state.registry.remotes ?? []).find(
                (gateway) => gateway.id === state.registry.active_gateway_id,
            );
            return {
                activeGatewayId: activeGateway?.id ?? null,
                hasSavedGateway: (state.registry.remotes ?? []).some(
                    (gateway) => !!gateway.session_ref,
                ),
                setGatewaySwitcherOpen: state.setGatewaySwitcherOpen,
                connectionId: state.connectionId,
                connectionState: state.connectionState,
                terminalReason: state.sessionTerminalReason,
            };
        }),
    );
    const hasActiveGateway = activeGatewayId !== null;
    const requiresAuthentication = hasActiveGateway && terminalReason !== null;
    const workspaceReady =
        connectionState === 'Connected' &&
        connectionId !== null &&
        bootstrappedConnectionId === connectionId &&
        activeWorkspaceId !== null;
    const canBrowseThreads = hasActiveGateway && !requiresAuthentication && workspaceReady;
    const showGatewayAction = !hasActiveGateway || requiresAuthentication;
    const {
        currentAgentsDocSummary,
        snapshot,
        folders,
        threads,
        unreadByThreadId,
        unreadByFolderId,
        runningTaskThreadIds,
        runningTaskFolderIds,
        loading,
        error,
    } = useThreadTreeLevel(null);

    const pioneer = useMemo(
        () =>
            snapshot && snapshot.workspace_id === activeWorkspaceId
                ? Object.values(snapshot.threads_by_id).find((row) => row.origin_kind === 'pioneer')
                : undefined,
        [snapshot, activeWorkspaceId],
    );
    const reducedMotion = useReducedMotion();
    const avatar = canBrowseThreads && pioneer ? snapshot?.pioneer_avatar : null;
    const pioneerRevision = reducedMotion
        ? avatar?.static_revision
        : avatar?.animated_revision || avatar?.static_revision;
    const pioneerIcon = useAuthenticatedAvatar(
        pioneerRevision ? `agent:${pioneerRevision}` : null,
        pioneerRevision ?? null,
        true,
    );
    const pioneerFrame = avatar?.rest_frame;
    const shortcut = useMemo(
        () =>
            canBrowseThreads && pioneer
                ? { thread: pioneer, icon: pioneerIcon, frame: pioneerFrame }
                : undefined,
        [canBrowseThreads, pioneer, pioneerIcon, pioneerFrame],
    );
    const threadSections =
        snapshot?.workspace_id === activeWorkspaceId ? snapshot?.thread_sections : undefined;
    const sections = useMemo<FlatThreadSection[]>(
        () =>
            canBrowseThreads && threadSections
                ? [
                      {
                          key: 'need_attention',
                          label: t('sections.needAttention'),
                          rows: threadSections.need_attention.map((id) => threadSections.rows[id]),
                      },
                      {
                          key: 'working',
                          label: t('sections.working'),
                          rows: threadSections.working.map((id) => threadSections.rows[id]),
                      },
                      {
                          key: 'recent',
                          label: t('sections.recent'),
                          rows: threadSections.recent.map((id) => threadSections.rows[id]),
                      },
                  ]
                : [],
        [canBrowseThreads, t, threadSections],
    );

    const openFolder = (folderId: string) => {
        router.push({
            pathname: '/threads/[folderId]',
            params: { folderId },
        });
    };

    const openThread = (thread: Thread) => {
        beginThreadOpening(thread.id);
        router.push({
            pathname: '/thread/[threadId]',
            params: { threadId: thread.id },
        });
    };

    const openAgentsDoc = () => {
        if (!activeWorkspaceId) {
            return;
        }

        router.push({
            pathname: '/agents-doc',
            params: {
                workspaceId: activeWorkspaceId,
            },
        });
    };

    const openGatewayEditor = () => {
        if (activeGatewayId && terminalReason) {
            navigate({
                type: 'gateway__authenticate',
                payload: { gatewayId: activeGatewayId },
            });
            return;
        }
        navigate({ type: 'gateway__create' });
    };

    if (showGatewayAction) {
        const setup = (
            <ScrollView
                style={styles.container}
                contentContainerStyle={styles.gatewaySetup}
                alwaysBounceVertical={false}
            >
                <VStack style={styles.gatewayCreateContent}>
                    <VStack style={styles.gatewayCreateMessage}>
                        {terminalReason ? (
                            <Text style={styles.gatewayCreateTitle}>
                                {t(`terminal.${terminalReason}.title`, { ns: 'gateway' })}
                            </Text>
                        ) : null}
                        <Text style={styles.gatewayCreateDescription}>
                            {terminalReason
                                ? t(`terminal.${terminalReason}.description`, {
                                      ns: 'gateway',
                                  })
                                : t('noGatewayDescription')}
                        </Text>
                    </VStack>
                    {!hasActiveGateway && hasSavedGateway ? (
                        <Button
                            type="link"
                            title={t('manageButton', { ns: 'gateway' })}
                            onPress={() => setGatewaySwitcherOpen(true)}
                        />
                    ) : null}
                    <CreateButton
                        accessibilityLabel={
                            terminalReason
                                ? t('terminal.activateAction', { ns: 'gateway' })
                                : t('noGatewayAction')
                        }
                        onPressHandler={openGatewayEditor}
                    />
                </VStack>
            </ScrollView>
        );
        return Platform.OS === 'ios' ? (
            <ScrollViewMarker style={styles.container} scrollEdgeEffects={screenScrollEdgeEffects}>
                {setup}
            </ScrollViewMarker>
        ) : (
            setup
        );
    }

    return (
        <Box style={styles.container}>
            <ThreadTreeList
                key={JSON.stringify([activeGatewayId, activeWorkspaceId])}
                agentsDocLabel={t('agentsDoc')}
                contentContainerStyle={styles.contentContainer}
                emptyLabel={t('emptyLevelTitle')}
                error={canBrowseThreads ? error : null}
                errorLabel={t('loadFailed')}
                folders={canBrowseThreads ? folders : []}
                header={
                    canBrowseThreads ? (
                        <>
                            <Workspace />
                            <PushBanner />
                        </>
                    ) : null
                }
                pioneer={shortcut}
                sections={sections}
                threadsLabel={canBrowseThreads ? t('title') : undefined}
                hideEmptyState={!canBrowseThreads}
                loading={canBrowseThreads && loading}
                preserveScrollPosition
                onAgentsDocPress={canManageWorkspace ? openAgentsDoc : undefined}
                onFolderPress={openFolder}
                onThreadPress={openThread}
                showAgentsDoc={canBrowseThreads && canManageWorkspace && !!currentAgentsDocSummary}
                style={styles.list}
                threads={canBrowseThreads ? threads : []}
                runningTaskThreadIds={canBrowseThreads ? runningTaskThreadIds : []}
                runningTaskFolderIds={canBrowseThreads ? runningTaskFolderIds : []}
                unreadByFolderId={canBrowseThreads ? unreadByFolderId : {}}
                unreadByThreadId={canBrowseThreads ? unreadByThreadId : {}}
                untitledLabel={t('untitled')}
            />
        </Box>
    );
};

const styles = StyleSheet.create((theme, rt) => ({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    list: {
        flex: 1,
    },
    gatewaySetup: {
        flexGrow: 1,
        ...theme.screenContentPadding('root'),
        alignItems: 'center',
        justifyContent: 'center',
    },
    gatewayCreateContent: {
        alignItems: 'center',
        gap: theme.space(8),
        paddingHorizontal: theme.space(8),
    },
    gatewayCreateMessage: {
        alignItems: 'center',
        gap: theme.space(2),
    },
    gatewayCreateTitle: {
        color: theme.colors.typography,
        fontSize: theme.fontSize.xl.fontSize,
        fontWeight: theme.fontWeight.bold.fontWeight,
        textAlign: 'center',
    },
    gatewayCreateDescription: {
        color: theme.colors.typography,
        opacity: 0.6,
        textAlign: 'center',
    },
    contentContainer: {
        flexGrow: 1,
        paddingTop: theme.screenContentPadding('root').paddingTop,
        paddingHorizontal: theme.space(4),
        paddingBottom: rt.insets.bottom + theme.space(20),
    },
}));

export { ThreadTree };
