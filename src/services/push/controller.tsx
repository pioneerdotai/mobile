import { useEffect } from 'react';
import { AppState } from 'react-native';
import { router, usePathname } from 'expo-router';
import { addNetworkStateListener } from 'expo-network';
import { useTranslation } from 'react-i18next';
import { useGatewayStore } from '@/stores/gateway';
import { dispatchTaskNotification } from '@/client/task-inbox';
import { useInboxScope } from '@/services/tasks/inbox-scope';
import { finishTap, refreshPush, startPush } from './runtime';
import { markRefresh, usePushStore } from './preferences';

export function PushController() {
    const { i18n, t } = useTranslation('settings');
    const path = usePathname();
    const scope = useInboxScope();
    const authenticated = useGatewayStore(
        (state) =>
            state.connectionState === 'Connected' &&
            !!state.sessionPrincipalId &&
            !state.sessionTerminalReason,
    );
    const single = useGatewayStore((state) => state.registry.remotes?.length === 1);
    const refresh = usePushStore((state) => state.refresh);
    const opened = usePushStore((state) => state.opened);
    useEffect(() => {
        startPush(
            authenticated,
            i18n.resolvedLanguage ?? 'en',
            t('notifications.open'),
            t('notifications.title'),
        );
    }, [authenticated, i18n.resolvedLanguage, t]);
    useEffect(() => {
        const state = AppState.addEventListener('change', (s) => {
            if (s === 'active') void refreshPush();
        });
        const net = addNetworkStateListener((s) => {
            if (
                s.isConnected &&
                AppState.currentState === 'active' &&
                usePushStore.getState().status === 'retry'
            )
                void refreshPush();
        });
        return () => {
            state.remove();
            net.remove();
        };
    }, []);
    useEffect(() => {
        if (refresh && scope.enabled && scope.workspaceId) {
            dispatchTaskNotification({ kind: 'refresh', workspace_id: scope.workspaceId });
            markRefresh(false);
        }
    }, [refresh, scope.enabled, scope.workspaceId]);
    useEffect(() => {
        if (!opened) return;
        if (opened.kind === 'test') {
            if (path !== '/settings/notifications')
                router.navigate({ pathname: '/settings/notifications' });
        } else {
            // Exact targets require Gateway resolve. Never take a URL or workspace from payload.
            if (!authenticated || !scope.enabled) return;
            if (single && path !== '/inbox') router.navigate({ pathname: '/inbox' });
        }
        finishTap(opened);
    }, [authenticated, opened, path, scope.enabled, single]);
    return null;
}
