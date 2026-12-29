import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import { router, usePathname } from 'expo-router';
import { addNetworkStateListener } from 'expo-network';
import { useTranslation } from 'react-i18next';
import { useGatewayStore } from '@/stores/gateway';
import { dispatchTaskNotification } from '@/client/task-inbox';
import { useInboxScope } from '@/services/tasks/inbox-scope';
import { gatewaySessionPublication } from '@/services/gateway/session-coordinator';
import type { Route } from './bindings';
import { finishTap, refreshPush, startPush, matchesPushRoute, setPushRoutes } from './runtime';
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
    const {
        registry, bootstrapped, busy, sessionPrincipalId, sessionDeviceId, sessionId,
        sessionConnectionGeneration, sessionTerminalReason,
    } = useGatewayStore((state) => state);
    const selected = registry.active_gateway_id;
    const route = useMemo<Route | null>(() => {
        if (!authenticated || !selected || !sessionPrincipalId || !sessionId ||
            !sessionDeviceId || sessionConnectionGeneration == null) return null;
        const connection = gatewaySessionPublication()?.connections[selected]?.connected;
        if (!connection || connection.connection_id !== sessionConnectionGeneration ||
            connection.metadata.device_id !== sessionDeviceId ||
            connection.metadata.session_id !== sessionId) return null;
        return {
            endpoint: selected,
            gateway_id: connection.metadata.gateway_id,
            principal_id: sessionPrincipalId,
            device_id: sessionDeviceId,
            session_id: sessionId,
            connection_id: sessionConnectionGeneration,
        };
    }, [authenticated, selected, sessionPrincipalId, sessionDeviceId, sessionId, sessionConnectionGeneration]);
    useEffect(() => {
        const endpoints = bootstrapped && !busy
            ? [...(registry.remotes ?? []), ...(registry.local ? [registry.local] : [])]
                .map((e) => e.id)
                .filter((id) => id !== selected || !sessionTerminalReason)
            : undefined;
        setPushRoutes(route, endpoints);
    }, [route, registry, bootstrapped, busy, selected, sessionTerminalReason]);
    const refresh = usePushStore((state) => state.refresh);
    const opened = usePushStore((state) => state.opened);
    useEffect(() => {
        startPush(
            authenticated,
            i18n.resolvedLanguage ?? 'en',
            t('notifications.open'),
            t('notifications.title'),
        );
    }, [authenticated, i18n.resolvedLanguage, t, route]);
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
        } else if (opened.target === 'inbox') {
            // Exact targets require Gateway resolve. Never take a URL or workspace from payload.
            if (!route) return;
            if (matchesPushRoute(opened.subscriptionId, route)) {
                if (!scope.enabled) return;
                if (path !== '/inbox') router.navigate({ pathname: '/inbox' });
            }
        }
        finishTap(opened);
    }, [opened, path, scope.enabled, route]);
    return null;
}
