import { useEffect, useRef } from 'react';
import { Alert, AppState } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useEditor } from '@/hooks/use-editor';
import { useEditorStore } from '@/stores/editor';
import { useGatewayStore } from '@/stores/gateway';
import { useWorkspaceStore } from '@/stores/workspace';
import { selectWorkspace } from '@/client/navigation';
import { dispatchOnboarding } from '@/client/onboarding';
import { dispatchTaskNotification, taskInboxSnapshot } from '@/client/task-inbox';
import { mobileClientBinding } from '@/client/mobile-client-binding';
import type { IdentityAuthorizationPublication } from '@/client/generated/identity_authorization_publication';
import { gatewaySessionPublication } from '@/services/gateway/session-coordinator';
import { confirmedLinks, finishTap, matchesPushRoute, pushRpc } from './runtime';
import { usePushStore, type OpenIntent } from './preferences';
import { activeView, type Destination } from './targets';
import { linkedEndpoint, type Route } from './bindings';

const gateway = useGatewayStore.getState;
const workspace = useWorkspaceStore.getState;
const unavailable = Symbol('unavailable');
const superseded = Symbol('superseded');
const retry = Symbol('retry');
const removed = Symbol('removed');
const cancelled = Symbol('cancelled');
class ExpiredSession extends Error {
    constructor(readonly endpoint: string) {
        super('Session expired');
    }
}
const endpoints = () => {
    const { registry } = gateway();
    return [...(registry.remotes ?? []), ...(registry.local ? [registry.local] : [])];
};
const switchTo = (endpoint: string) =>
    dispatchOnboarding({ kind: 'select_gateway', endpoint_id: endpoint });
const delay = () => new Promise<void>((done) => setTimeout(done, 100));
type Guard = () => void;

async function waitFor<T>(
    guard: Guard,
    read: () => T | null | undefined,
    timeout = 20000,
): Promise<T> {
    const start = Date.now();
    for (;;) {
        guard();
        const result = read();
        if (result != null) return result;
        if (Date.now() - start >= timeout) throw retry;
        await delay();
    }
}

async function refreshView(refresh: () => Promise<void>, guard: Guard) {
    let done = false;
    let failed = false;
    void refresh().then(
        () => {
            done = true;
        },
        () => {
            failed = true;
        },
    );
    await waitFor(guard, () => {
        if (failed) throw retry;
        return done ? true : null;
    });
    guard();
}

function connection(endpoint: string, id: string): Route | null {
    const state = gateway();
    if (state.busy || state.registry.active_gateway_id !== endpoint) return null;
    if (state.sessionTerminalReason === 'session_expired') throw new ExpiredSession(endpoint);
    if (state.sessionTerminalReason) throw unavailable;
    const live = gatewaySessionPublication()?.connections[endpoint]?.connected;
    if (
        !live ||
        state.connectionState !== 'Connected' ||
        !state.sessionPrincipalId ||
        state.connectionGatewayId !== endpoint ||
        state.sessionConnectionGeneration !== live.connection_id ||
        state.sessionId !== live.metadata.session_id ||
        state.sessionDeviceId !== live.metadata.device_id
    )
        return null;
    const route = {
        endpoint,
        gateway_id: live.metadata.gateway_id,
        connection_id: live.connection_id,
        principal_id: state.sessionPrincipalId,
        device_id: state.sessionDeviceId,
        session_id: state.sessionId,
    };
    if (!matchesPushRoute(id, route)) throw unavailable;
    return route;
}

type Query = { subscriptionId: string; eventId: string };
async function resolve(route: Route, params: Query, guard: Guard): Promise<Destination> {
    const reply = await pushRpc(route, { kind: 'resolve', params });
    guard();
    if (reply.kind === 'unavailable' || reply.kind === 'stale') throw retry;
    if (reply.kind !== 'target' || !('workspaceId' in reply.value) || !reply.value.workspaceId)
        throw unavailable;
    return reply.value;
}

async function taskThread(
    route: Route,
    params: Query,
    target: Extract<Destination, { kind: 'task' }>,
    guard: Guard,
) {
    const { workspaceId, runId, taskId } = target;
    const snapshot = taskInboxSnapshot(workspaceId);
    const row = snapshot?.items.find(
        ({ notification: n }) =>
            n.workspaceId === workspaceId && n.runId === runId && n.taskId === taskId,
    );
    if (snapshot && row && !snapshot.request_busy && !row.dismissing) {
        const transition = dispatchTaskNotification({
            kind: 'open',
            workspace_id: workspaceId,
            notification_id: runId,
            revision: row.revision,
        });
        if (transition.outcome === 'changed') {
            const result = await waitFor(guard, () => {
                const next = taskInboxSnapshot(workspaceId);
                const open = next?.opened;
                if (
                    open &&
                    open.operation_id !== snapshot.opened?.operation_id &&
                    open.notification_id === runId &&
                    open.task_id === taskId &&
                    open.task_revision === row.revision
                )
                    return open.thread_id;
                return next?.request_busy ? null : '';
            });
            guard();
            if (result) return result;
        }
    }
    // Also covers eviction or a revision change between snapshot and dispatch.
    const reply = await pushRpc(route, { kind: 'open_task', params });
    guard();
    if (reply.kind === 'task_thread' && reply.value) return reply.value;
    if (reply.kind === 'unavailable' || reply.kind === 'stale') throw retry;
    throw unavailable;
}

async function savedDestination(subscriptionId: string, check: Guard) {
    await waitFor(check, () =>
        gateway().bootstrapped && !gateway().busy && AppState.currentState === 'active'
            ? true
            : null,
    );
    check();
    const link = confirmedLinks().find((l) => l.id === subscriptionId);
    if (!link) throw removed;
    const selected = gateway().registry.active_gateway_id;
    const endpoint = linkedEndpoint(link, selected, endpoints());
    if (!endpoint) throw removed;
    return { selected, endpoint };
}

async function openEvent(
    intent: OpenIntent,
    check: Guard,
    previous: { from?: string; to?: string },
) {
    const { subscriptionId, eventId } = intent;
    const params = { subscriptionId, eventId };
    const { selected, endpoint } = await savedDestination(subscriptionId, check);
    check();
    if (selected !== endpoint) {
        previous.from ??= selected ?? undefined;
        previous.to = endpoint;
        switchTo(endpoint);
    } else if (
        !gateway().sessionTerminalReason &&
        gateway().sessionLifecyclePhase !== 'refreshing' &&
        gateway().sessionLifecyclePhase !== 'connecting' &&
        (gateway().connectionState === 'Disconnected' || gateway().connectionState === 'Idle')
    ) {
        // A retry on an already selected endpoint must also start a connection.
        switchTo(endpoint);
    }
    const route = await waitFor(check, () => {
        if (!gateway().busy && !endpoints().some((e) => e.id === endpoint)) throw removed;
        return connection(endpoint, subscriptionId);
    });
    const pinned = () => {
        check();
        const next = connection(endpoint, subscriptionId);
        if (
            !next ||
            next.connection_id !== route.connection_id ||
            next.session_id !== route.session_id
        )
            throw retry;
    };
    // Bootstrap can select the initial workspace. After that a manual selection
    // supersedes this tap, including while the first resolve is in flight.
    const initial = await waitFor(pinned, () => {
        const catalog = workspace();
        return catalog.loading || catalog.bootstrappedConnectionId !== gateway().connectionId
            ? null
            : catalog;
    });
    const beforeSelection = () => {
        pinned();
        if (workspace().activeWorkspaceId !== initial.activeWorkspaceId) throw removed;
        if (AppState.currentState !== 'active') throw retry;
    };
    beforeSelection();
    let target = await resolve(route, params, beforeSelection);
    beforeSelection();
    const id = target.workspaceId;
    if (!workspace().workspaces.some((w) => w.id === id)) throw unavailable;
    if (initial.activeWorkspaceId !== id) selectWorkspace(id);
    await waitFor(pinned, () => {
        const selectedWorkspace = workspace().activeWorkspaceId;
        if (selectedWorkspace !== id) {
            if (selectedWorkspace !== initial.activeWorkspaceId) throw removed;
            return null;
        }
        const auth = mobileClientBinding
            .scope({ kind: 'administration', workspace_id: null })
            .getSnapshot()?.payload as IdentityAuthorizationPublication | null;
        if (
            auth?.endpoint_id !== endpoint ||
            auth.current_auth?.principal.id !== route.principal_id ||
            auth.current_auth.device.id !== route.device_id ||
            auth.current_auth.session.id !== route.session_id
        )
            return null;
        const granted = auth.workspace_snapshots[id]?.workspace;
        if (!granted) return null;
        if (target.kind === 'task' && !granted.capabilities.can_read_own_notifications)
            throw unavailable;
        return true;
    });
    const guard = () => {
        pinned();
        const catalog = workspace();
        if (!catalog.workspaces.some((w) => w.id === id)) throw unavailable;
        if (catalog.activeWorkspaceId !== id) throw removed;
        if (AppState.currentState !== 'active') throw retry;
    };
    guard();
    target = await resolve(route, params, guard);
    guard();
    if (target.workspaceId !== id) throw unavailable;
    const thread =
        target.kind === 'task' ? await taskThread(route, params, target, guard) : target.threadId;
    guard();
    if (!thread) throw unavailable;
    const current = () => activeView(endpoint, id, thread, route.connection_id);
    const existing = current();
    if (!existing)
        router.navigate({
            pathname: target.kind === 'task' ? '/inbox/thread/[threadId]' : '/thread/[threadId]',
            params: { threadId: thread },
        });
    else await refreshView(existing.refresh, guard);
    guard();
    await waitFor(guard, () => {
        const view = current();
        return view?.ready ? view : null;
    });
    guard();
    // A request can be answered or the source removed during the route transition.
    const latest = await resolve(route, params, guard);
    guard();
    if (
        latest.workspaceId !== id ||
        latest.kind !== target.kind ||
        ('threadId' in latest && latest.threadId !== thread)
    )
        throw unavailable;
    if (latest.kind === 'request' && latest.state === 'resolved') {
        current()?.focus(latest);
        return true;
    }
    let refreshed = !!existing;
    const start = Date.now();
    for (;;) {
        guard();
        const view = current();
        if (!view) throw unavailable;
        const focus = view.focus(latest);
        if (focus === 'visible') break;
        if (Date.now() - start > 30000) throw retry;
        if (focus === 'missing' && !view.earlier()) {
            if (!refreshed) {
                refreshed = true;
                await refreshView(view.refresh, guard);
            } else if (Date.now() - start > 3500) {
                const result = await resolve(route, params, guard);
                guard();
                if (result.kind === 'request' && result.state === 'resolved') return true;
                throw unavailable;
            }
        }
        await delay();
    }
    return latest.kind === 'workflow' && latest.nested ? latest : false;
}

async function reauthenticate(
    endpoint: string,
    subscriptionId: string,
    check: Guard,
    screen: () => { path: string; navigate: ReturnType<typeof useEditor>['navigate'] },
) {
    const present = () => {
        check();
        const state = gateway();
        if (
            state.registry.active_gateway_id !== endpoint ||
            !endpoints().some((e) => e.id === endpoint)
        )
            throw removed;
        if (state.sessionTerminalReason && state.sessionTerminalReason !== 'session_expired')
            throw unavailable;
    };
    present();
    if (screen().path === '/editor') {
        const editor = useEditorStore.getState();
        if (editor.type !== 'gateway__authenticate' || editor.payload.gatewayId !== endpoint)
            throw cancelled;
    } else {
        screen().navigate({ type: 'gateway__authenticate', payload: { gatewayId: endpoint } });
        await waitFor(present, () => (screen().path === '/editor' ? true : null));
    }
    // A human may need time to obtain an activation code. The network timeout
    // applies again once the normal editor has closed.
    await waitFor(present, () => (screen().path !== '/editor' ? true : null), Infinity);
    present();
    if (gateway().sessionTerminalReason === 'session_expired') throw cancelled;
    // Validate the original subscription before restarting resolution. A new
    // login must never transfer an old tap to a new principal or device.
    await waitFor(present, () => connection(endpoint, subscriptionId));
    present();
}

export function usePushNavigation() {
    const intent = usePushStore((s) => s.opened);
    const path = usePathname();
    const { navigate } = useEditor();
    const screen = useRef({ path, navigate });
    useEffect(() => {
        screen.current = { path, navigate };
    }, [path, navigate]);
    const { t: threadText } = useTranslation('threads');
    const { t } = useTranslation('settings');
    useEffect(() => {
        if (!intent) return;
        let live = true;
        const previous: { from?: string; to?: string } = {};
        const check = () => {
            if (!live || usePushStore.getState().opened !== intent) throw superseded;
            if (!usePushStore.getState().enabled) throw unavailable;
        };
        const cancel = () => {
            if (!live || usePushStore.getState().opened !== intent) return;
            if (
                previous.from &&
                gateway().registry.active_gateway_id === previous.to &&
                endpoints().some((item) => item.id === previous.from)
            )
                switchTo(previous.from);
            finishTap(intent);
        };
        const run = async () => {
            try {
                check();
                if (intent.kind === 'test') {
                    await savedDestination(intent.subscriptionId, check);
                    check();
                    if (gateway().sessionTerminalReason) throw unavailable;
                    if (screen.current.path !== '/settings/notifications')
                        router.navigate({ pathname: '/settings/notifications' });
                    await waitFor(check, () =>
                        screen.current.path === '/settings/notifications' ? true : null,
                    );
                    check();
                } else {
                    let answered;
                    try {
                        answered = await openEvent(intent, check, previous);
                    } catch (error) {
                        if (!(error instanceof ExpiredSession)) throw error;
                        await reauthenticate(
                            error.endpoint,
                            intent.subscriptionId,
                            check,
                            () => screen.current,
                        );
                        check();
                        answered = await openEvent(intent, check, previous);
                    }
                    check();
                    if (answered === true) Alert.alert(t('notifications.answered'));
                    else if (answered)
                        Alert.alert(
                            threadText(
                                answered.outcome === 'succeeded'
                                    ? 'timelineWorkflowTriggerSucceeded'
                                    : 'timelineWorkflowTriggerFailed',
                            ),
                            answered.runId,
                        );
                }
                finishTap(intent);
            } catch (e) {
                if (e === superseded || !live || usePushStore.getState().opened !== intent) return;
                if (e === cancelled) return cancel();
                if (e === removed) {
                    finishTap(intent);
                    return;
                }
                if (e === unavailable) {
                    if (gateway().connectionState === 'Connected') router.navigate('/');
                    Alert.alert(t('notifications.unavailable'));
                    finishTap(intent);
                    return;
                }
                Alert.alert(t('notifications.connectionFailed'), undefined, [
                    { text: t('notifications.retryButton'), onPress: () => void run() },
                    { text: t('notifications.close'), style: 'cancel', onPress: cancel },
                ]);
            }
        };
        void run();
        return () => {
            live = false;
        };
    }, [intent, t, threadText]);
}
