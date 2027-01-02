import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import { usePushNavigation } from './navigation';
import { addNetworkStateListener } from 'expo-network';
import { useTranslation } from 'react-i18next';
import { useGatewayStore } from '@/stores/gateway';
import { dispatchTaskNotification } from '@/client/task-inbox';
import { mobileClientBinding } from '@/client/mobile-client-binding';
import { directoryStore } from '@/client/workspaces';
import { useInboxScope } from '@/services/tasks/inbox-scope';
import { gatewaySessionPublication } from '@/services/gateway/session-coordinator';
import type { Route } from './bindings';
import { refreshPush, schedulePushCleanup, startPush, setPushRoutes } from './runtime';
import { markRefresh, usePushStore } from './preferences';

export function PushController() {
    const { i18n, t } = useTranslation('settings');
    usePushNavigation();
    const scope = useInboxScope();
    const authenticated = useGatewayStore(
        (state) =>
            state.connectionState === 'Connected' &&
            !!state.sessionPrincipalId &&
            !state.sessionTerminalReason,
    );
    const {
        registry,
        bootstrapped,
        busy,
        sessionPrincipalId,
        sessionDeviceId,
        sessionId,
        sessionConnectionGeneration,
        sessionTerminalReason,
    } = useGatewayStore((state) => state);
    const selected = registry.active_gateway_id;
    const route = useMemo<Route | null>(() => {
        if (
            !authenticated ||
            !selected ||
            !sessionPrincipalId ||
            !sessionId ||
            !sessionDeviceId ||
            sessionConnectionGeneration == null
        )
            return null;
        const connection = gatewaySessionPublication()?.connections[selected]?.connected;
        if (
            !connection ||
            connection.connection_id !== sessionConnectionGeneration ||
            connection.metadata.device_id !== sessionDeviceId ||
            connection.metadata.session_id !== sessionId
        )
            return null;
        return {
            endpoint: selected,
            gateway_id: connection.metadata.gateway_id,
            principal_id: sessionPrincipalId,
            device_id: sessionDeviceId,
            session_id: sessionId,
            connection_id: sessionConnectionGeneration,
        };
    }, [
        authenticated,
        selected,
        sessionPrincipalId,
        sessionDeviceId,
        sessionId,
        sessionConnectionGeneration,
    ]);
    useEffect(() => {
        const endpoints =
            bootstrapped && !busy
                ? [...(registry.remotes ?? []), ...(registry.local ? [registry.local] : [])]
                      .map((e) => e.id)
                      // Expiry can be recovered through the saved endpoint. Logout and
                      // revocation still retire the old binding immediately.
                      .filter(
                          (id) =>
                              id !== selected ||
                              !sessionTerminalReason ||
                              sessionTerminalReason === 'session_expired',
                      )
                : undefined;
        setPushRoutes(route, endpoints);
    }, [route, registry, bootstrapped, busy, selected, sessionTerminalReason]);
    const refresh = usePushStore((state) => state.refresh);
    const enabled = usePushStore((state) => state.enabled);
    useEffect(() => {
        if (!enabled || !route || !scope.workspaceId) return;
        // Read cursor WS notifications reach JS through the directory publication.
        // These are hints only: never infer which alerts to clear from unread counts.
        const directory = directoryStore(scope.workspaceId).subscribe(schedulePushCleanup);
        const inbox = scope.enabled
            ? mobileClientBinding
                  .scope({ kind: 'task_inbox', workspace_id: scope.workspaceId })
                  .subscribe(schedulePushCleanup)
            : undefined;
        schedulePushCleanup();
        return () => {
            directory();
            inbox?.();
        };
    }, [enabled, route, scope.workspaceId, scope.enabled]);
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
            if (s === 'active') {
                schedulePushCleanup();
                void refreshPush();
            }
        });
        const net = addNetworkStateListener((s) => {
            if (s.isConnected) schedulePushCleanup();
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
    return null;
}
