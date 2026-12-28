import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useShallow } from 'zustand/react/shallow';
import { GalleryVerticalEnd } from 'lucide-react-native';

import { Box } from '@/components/primitives/box';
import { Text } from '@/components/primitives/text';
import { Pressable } from '@/components/primitives/pressable';
import { HomeCard, HomeCardContent } from '@/components/thread-tree/home-card';
import { useGateway } from '@/hooks/use-gateway';
import { useWorkspace } from '@/hooks/use-workspace';
import type { WorkspaceOperationErrorCode } from '@/services/workspace/management';
import { useWorkspaceStore } from '@/stores/workspace';
import { stableOutlineWidth } from '@/helpers/styles';

const workspaceErrorTranslationKeys: Record<WorkspaceOperationErrorCode, string> = {
    gatewayNotFound: 'errors.gatewayNotFound',
    gatewayNotConnected: 'errors.gatewayNotConnected',
    bootstrapFailed: 'errors.bootstrapFailed',
    selectFailed: 'errors.selectFailed',
    createFailed: 'errors.createFailed',
    renameFailed: 'errors.renameFailed',
    emptyName: 'errors.emptyName',
    busy: 'errors.busy',
    unknownTarget: 'errors.unknownTarget',
};

const workspaceDisplayName = (name: string) => {
    return name.trim();
};

const Workspace = () => {
    const { t } = useTranslation('workspace');
    const { theme } = useUnistyles();
    const { connectionState } = useGateway();
    const { workspaces, activeWorkspaceId, loading, error: storeError } = useWorkspace();
    const { setWorkspaceSwitcherOpen } = useWorkspaceStore(
        useShallow((state) => ({
            setWorkspaceSwitcherOpen: state.setWorkspaceSwitcherOpen,
        })),
    );

    const activeWorkspaces = useMemo(
        () => workspaces.filter((workspace) => workspace.is_active),
        [workspaces],
    );

    const activeWorkspace = useMemo(
        () =>
            activeWorkspaces.find((workspace) => workspace.id === activeWorkspaceId) ??
            activeWorkspaces[0] ??
            null,
        [activeWorkspaceId, activeWorkspaces],
    );

    const connected = connectionState === 'Connected';
    const empty = connected && !loading && !activeWorkspace;
    const initialLoading = connected && loading && !activeWorkspace;

    const workspaceErrorMessage = useCallback(
        (code: WorkspaceOperationErrorCode) => {
            return t(workspaceErrorTranslationKeys[code]);
        },
        [t],
    );

    const handleWorkspaceSwitcherOpen = useCallback(
        () => setWorkspaceSwitcherOpen(true),
        [setWorkspaceSwitcherOpen],
    );

    const errorMessage = storeError ? workspaceErrorMessage(storeError) : null;

    return (
        <HomeCard style={styles.card}>
            {!connected ? (
                <>
                    <Text style={styles.emptyTitle}>{t('gatewayOfflineTitle')}</Text>
                    <Text style={styles.emptyDescription}>{t('gatewayOfflineDescription')}</Text>
                </>
            ) : null}

            {initialLoading ? <Text style={styles.emptyTitle}>{t('loading')}</Text> : null}

            {empty ? (
                <>
                    <Text style={styles.emptyTitle}>{t('emptyTitle')}</Text>
                    <Text style={styles.emptyDescription}>{t('emptyDescription')}</Text>
                </>
            ) : null}

            {connected && activeWorkspace ? (
                <Pressable
                    disabled={loading}
                    onPress={handleWorkspaceSwitcherOpen}
                    accessibilityRole="button"
                    accessibilityLabel={t('selectAction')}
                >
                    <HomeCardContent
                        icon={
                            <Box style={styles.icon}>
                                <GalleryVerticalEnd
                                    size={theme.space(5)}
                                    color={theme.colors.typography}
                                />
                            </Box>
                        }
                        title={workspaceDisplayName(activeWorkspace.name) || t('untitled')}
                        subtitle={t('title')}
                        titleStyle={styles.title}
                        subtitleStyle={styles.subtitle}
                    />
                </Pressable>
            ) : null}

            {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}
        </HomeCard>
    );
};

const styles = StyleSheet.create((theme) => ({
    emptyTitle: {
        fontSize: theme.fontSize.default.fontSize,
        lineHeight: theme.fontSize.default.fontSize,
        color: theme.colors.typography,
        fontWeight: theme.fontWeight.semibold.fontWeight,
        textAlign: 'center',
    },
    emptyDescription: {
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.fontSize,
        color: theme.colors.typography,
        opacity: 0.6,
        textAlign: 'center',
    },
    error: {
        ...theme.fontSize.sm,
        color: theme.colors.dangerText,
        fontWeight: theme.fontWeight.medium.fontWeight,
        textAlign: 'center',
    },
    card: {
        backgroundColor: theme.colors.background,
        borderColor: theme.colors.border,
        borderWidth: stableOutlineWidth,
    },
    icon: {
        height: theme.space(10),
        width: theme.space(10),
        backgroundColor: theme.colors.muted,
        borderRadius: theme.radius['2xl'],
        justifyContent: 'center',
        alignItems: 'center',
    },
    title: {
        color: theme.colors.foreground,
    },
    subtitle: {
        color: theme.colors.foreground,
    },
}));

export { Workspace };
