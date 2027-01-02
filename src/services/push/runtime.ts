import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import {
    AndroidImportance,
    BackgroundNotificationTaskResult,
    type DevicePushToken,
    IosAuthorizationStatus,
    type NotificationPermissionsStatus,
    type NotificationResponse,
    type NotificationTaskPayload,
    addNotificationReceivedListener,
    addNotificationResponseReceivedListener,
    addPushTokenListener,
    clearLastNotificationResponse,
    getExpoPushTokenAsync,
    getLastNotificationResponse,
    getPermissionsAsync,
    registerTaskAsync,
    requestPermissionsAsync,
    setNotificationCategoryAsync,
    setNotificationChannelAsync,
    setNotificationHandler,
} from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { openSettings } from 'react-native-permissions';
import { storage } from '@/storage';
import { parsePioneerClientResponse } from '@/client/response';
import {
    PushBindings,
    linkForEndpoint,
    type SavedEndpoint,
    type Link,
    type Action,
    type Reply,
    type Route,
} from './bindings';
import { accepts, enabledTypes } from './categories';
import { dismissEvents, reconcilePresented, wasDismissed } from './dismissal';
import { alreadyVisible } from './targets';
import { listenForSessionRemoval } from './session-removal';
import { parseMessage, PushError, request, uuid, type PushMessage } from './protocol';
import { PushRegistration, type Installation } from './registration';
import {
    usePushStore,
    updatePermission,
    preferPush,
    markRefresh,
    type OpenIntent,
} from './preferences';

const taskName = 'pioneer.push.receive.v1';
const projectId =
    Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId ?? '';
// SecureStore may survive an iOS uninstall. Scope the key to this installation.
const installKey = 'push.installation.v1';
const installation = storage.getString(installKey) ?? uuid();
storage.set(installKey, installation);
const key = 'pioneer.push.' + projectId + '.' + installation;
const read = async (): Promise<Installation | null> => {
    const raw = await SecureStore.getItemAsync(key);
    return raw ? JSON.parse(raw) : null;
};
const registration = new PushRegistration({
    projectId,
    platform: Platform.OS,
    call: request,
    read,
    save: (state) =>
        SecureStore.setItemAsync(key, JSON.stringify(state), {
            keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
        }),
    currentSettings: () => {
        const state = usePushStore.getState();
        return { enabled: state.enabled && state.permission === 'granted', locale };
    },
    types: (existing) => enabledTypes(usePushStore.getState().choices, existing),
    gatewaySyncFailures: (failedSubscriptions) => usePushStore.setState({ failedSubscriptions }),
    gatewayEnabled: (id) => {
        const link = confirmedLinks().find((l) => l.id === id);
        return link && usePushStore.getState().gateways[link.owner];
    },
    subscriptions: (ids, muted = []) => {
        storage.set('push.subscriptions', JSON.stringify(ids));
        storage.set('push.muted', JSON.stringify(muted));
        usePushStore.setState({ muted });
    },
});

const journal = key + '.links';
const stageKey = (id: string) => key + '.sender.' + id;
const subscriptions = (): string[] => JSON.parse(storage.getString('push.subscriptions') ?? '[]');
const loadLinks = () => JSON.parse(storage.getString(journal) ?? '[]') as Link[];
export function confirmedLinks() {
    return loadLinks().filter((l) => !l.retiring && l.revision !== undefined);
}

export async function pushRpc({ endpoint: _endpoint, ...identity }: Route, action: Action) {
    const { getPioneerClientNitro } = await import('@pioneer/client-nitro');
    const client = getPioneerClientNitro();
    return parsePioneerClientResponse<Reply>(
        await client.pushSubscriptionJson(JSON.stringify({ ...identity, action })),
    );
}
let currentRoute: Route | null = null;
const bindings = new PushBindings({
    muted: (owner) => usePushStore.getState().gateways[owner] === false,
    notice: (gatewayNotice) => {
        const endpoint = currentRoute?.endpoint;
        if (!endpoint) return;
        usePushStore.setState((state) => ({
            notices: { ...state.notices, [endpoint]: gatewayNotice },
        }));
    },
    load: loadLinks,
    save: (links) => {
        const confirmed = new Set(
            loadLinks()
                .filter((l) => l.revision !== undefined)
                .map((l) => l.id),
        );
        const serialized = JSON.stringify(links);
        storage.set(journal, serialized);
        if (usePushStore.getState().journal !== serialized)
            usePushStore.setState({ journal: serialized });
        const ids = new Set(subscriptions());
        for (const link of links) {
            if (link.retiring) ids.delete(link.id);
            else if (link.revision !== undefined && !confirmed.has(link.id)) ids.add(link.id);
        }
        storage.set('push.subscriptions', JSON.stringify([...ids]));
    },
    secret: (id) => SecureStore.getItemAsync(stageKey(id)),
    stage: (id, value) =>
        SecureStore.setItemAsync(stageKey(id), value, {
            keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
        }),
    erase: (id) => SecureStore.deleteItemAsync(stageKey(id)),
    call: request,
    rpc: pushRpc,
});

export function setPushRoutes(route: Route | null, endpoints?: string[]) {
    currentRoute = route;
    bindings.update(route, endpoints);
    if (bindings.hasRevocations()) void drainBindings().catch(failed);
}

export function matchesPushRoute(id: string, route: Route) {
    return bindings.matches(id, route);
}

async function drainBindings(previous?: Route | null) {
    if (!bindings.hasRevocations()) return;
    const state = await read();
    if (state) await bindings.sync(state.key, registration.subscriptionIds, false, previous);
}

listenForSessionRemoval((endpoint) => {
    if (currentRoute?.endpoint === endpoint) currentRoute = null;
    const previous = bindings.remove(endpoint);
    void drainBindings(previous).catch(failed);
});

let locale = 'en';
let connected = false;
let retry: ReturnType<typeof setTimeout> | undefined;
let failures = 0;
let latestNative: DevicePushToken | undefined;
let activeSync: Promise<void> | undefined;
let again = false;
let ready = false;

function schedule(ms: number) {
    clearTimeout(retry);
    retry = setTimeout(() => {
        if (AppState.currentState === 'active') void refreshPush();
    }, ms);
}
function failed(error: unknown) {
    // The delayed label describes verification only. A failed settings write
    // must remain visible even if the master switch is now off.
    const { enabled, permission, status } = usePushStore.getState();
    const paused =
        error instanceof PushError &&
        error.status === 503 &&
        enabled &&
        permission === 'granted' &&
        (status === 'waiting' || status === 'delayed');
    usePushStore.setState({ status: paused ? 'delayed' : 'retry' });
    const delay = error instanceof PushError ? error.retryAfter : 0;
    schedule(1000 * Math.max(delay, Math.min(300, 5 * 2 ** Math.min(failures++, 6))));
}
function permission(result: NotificationPermissionsStatus) {
    return result.granted || result.ios?.status === IosAuthorizationStatus.PROVISIONAL
        ? 'granted'
        : result.canAskAgain
          ? 'ask'
          : 'blocked';
}
async function expoAddress(devicePushToken?: DevicePushToken) {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
        return await Promise.race([
            getExpoPushTokenAsync({ projectId, devicePushToken }),
            new Promise<never>((_, reject) => {
                timeout = setTimeout(() => reject(new Error('Push address unavailable')), 20000);
            }),
        ]);
    } finally {
        clearTimeout(timeout);
    }
}
async function sync() {
    clearTimeout(retry);
    const current = permission(await getPermissionsAsync());
    updatePermission(current);
    const cleanup = drainBindings().catch(failed);
    const enabled = usePushStore.getState().enabled && current === 'granted';
    if (!enabled) {
        usePushStore.setState({ status: 'off' });
        if (await read()) await registration.sync(false, locale);
        await cleanup;
        return;
    }
    if (!connected && !(await read()) && storage.getBoolean('push.enabled') !== true) return;
    if (usePushStore.getState().status !== 'ready') usePushStore.setState({ status: 'connecting' });
    if (!projectId) throw new Error('Missing EAS project');
    if (Platform.OS === 'android') await ensureChannel();
    const native = latestNative;
    const result = await expoAddress(native).catch(async (error) => {
        await registration.syncPreferences(usePushStore.getState().enabled, locale);
        throw error;
    });
    if (!usePushStore.getState().enabled || native !== latestNative) return;
    const next = await registration.sync(true, locale, result.data);
    if (next.state === 'ready' && usePushStore.getState().enabled) {
        const state = await read();
        if (state) {
            await bindings.sync(state.key, registration.subscriptionIds, true);
            // The first foreground pass can precede restoration of the binding.
            schedulePushCleanup();
            if (
                confirmedLinks().some(
                    (l) =>
                        !registration.subscriptionIds.includes(l.id) &&
                        usePushStore.getState().gateways[l.owner] === false,
                )
            )
                await registration.syncPreferences(usePushStore.getState().enabled, locale);
        }
    }
    failures = 0;
    usePushStore.setState({ status: next.state });
    if ('checkAt' in next) schedule(Math.max(1000, next.checkAt - Date.now() + 1000));
}

export function refreshPush() {
    if (activeSync) {
        again = true;
        return activeSync;
    }
    activeSync = (async () => {
        do {
            again = false;
            try {
                await sync();
            } catch (e) {
                failed(e);
            }
        } while (again);
    })().finally(() => {
        activeSync = undefined;
    });
    return activeSync;
}

let channelName = 'Pioneer';
async function ensureChannel() {
    await setNotificationChannelAsync('default', {
        name: channelName,
        importance: AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        sound: 'default',
    });
}

export async function togglePush(enabled: boolean) {
    if (usePushStore.getState().asking) return;
    usePushStore.setState({ asking: true });
    try {
        preferPush(enabled);
        if (enabled) {
            if (Platform.OS === 'android') await ensureChannel();
            const current = permission(await getPermissionsAsync());
            if (current === 'blocked') {
                updatePermission(current);
                await openSettings('notifications').catch(() => openSettings('application'));
                return;
            }
            if (current === 'ask') {
                const result = await requestPermissionsAsync({
                    ios: { allowAlert: true, allowBadge: true, allowSound: true },
                });
                updatePermission(permission(result));
            }
        }
        void refreshPush();
    } catch (e) {
        failed(e);
    } finally {
        usePushStore.setState({ asking: false });
    }
}

export function syncPushPreferences() {
    const { enabled, permission } = usePushStore.getState();
    return registration
        .syncPreferences(enabled && permission === 'granted', locale)
        .then(() => {
            if (usePushStore.getState().status !== 'ready') void refreshPush();
        })
        .catch(failed);
}

export function sendTest(endpoint: SavedEndpoint) {
    const link = linkForEndpoint(confirmedLinks(), endpoint);
    if (
        !link ||
        !known(link.id) ||
        (currentRoute &&
            (currentRoute.endpoint !== endpoint.id || !bindings.matches(link.id, currentRoute)))
    )
        return Promise.reject(new Error('No active subscription'));
    return registration.sendTest(link.id);
}

// Expo can deliver a single message through both the listener and the task.
const seen = new Set<string>();
type Event = Extract<PushMessage, { kind: 'event' }>;
const handlers = new Set<(event: Event) => void>();
export function onPushData(handler: (event: Event) => void) {
    handlers.add(handler);
    return () => {
        handlers.delete(handler);
    };
}
function known(id: string) {
    const link = confirmedLinks().find((l) => l.id === id);
    return (
        !!link &&
        subscriptions().includes(id) &&
        usePushStore.getState().gateways[link.owner] !== false
    );
}

const canDismiss = (id: string) => usePushStore.getState().enabled && known(id);
let pendingCleanup: ReturnType<typeof setTimeout> | undefined;
let reconciling = false;
let reconcileAgain = false;

// Coalesce bursts of directory/inbox changes. A reconnect during an RPC needs
// a fresh pass on the new route, never a reply applied to the previous one.
export function schedulePushCleanup() {
    if (pendingCleanup || !usePushStore.getState().enabled || AppState.currentState !== 'active')
        return;
    if (reconciling) {
        reconcileAgain = true;
        return;
    }
    pendingCleanup = setTimeout(async () => {
        pendingCleanup = undefined;
        if (
            AppState.currentState !== 'active' ||
            !usePushStore.getState().enabled ||
            !confirmedLinks().length
        )
            return;
        reconciling = true;
        try {
            await reconcilePresented(
                currentRoute,
                canDismiss,
                (id, route) => currentRoute === route && bindings.matches(id, route),
                pushRpc,
            );
        } catch {
            // Retry on the next publication or foreground transition. Cleanup
            // failure is independent of device registration and permissions.
        } finally {
            reconciling = false;
            if (reconcileAgain) {
                reconcileAgain = false;
                schedulePushCleanup();
            }
        }
    }, 500);
}

async function receive(raw: unknown) {
    const message = parseMessage(raw);
    if (!message || !usePushStore.getState().enabled) return false;
    if (message.kind === 'verify') {
        if (permission(await getPermissionsAsync()) !== 'granted') return false;
        const verified = await registration.prove(message.attemptId, message.nonce);
        if (verified && ready) void refreshPush();
        return verified;
    }
    if (message.kind === 'dismiss') {
        return dismissEvents(message.subscriptionId, message.eventIds, canDismiss).catch(() => false);
    }
    if (message.kind !== 'event' || !known(message.subscriptionId)) return false;
    if (wasDismissed(message.subscriptionId, message.eventId)) {
        return dismissEvents(message.subscriptionId, [message.eventId], canDismiss).catch(
            () => false,
        );
    }
    if (!accepts(usePushStore.getState().choices, message.type)) return false;
    const id = message.subscriptionId + '/' + message.eventId;
    if (seen.has(id)) return false;
    seen.add(id);
    if (seen.size > 128) seen.delete(seen.values().next().value!);
    // A visible alert can arrive after the last cursor publication.
    if (ready) schedulePushCleanup();
    if (isInboxEvent(message)) markRefresh(true);
    for (const handler of handlers) handler(message);
    return true;
}

function isInboxEvent(message: Event) {
    return message.type === 'task.completed' || message.type === 'task.failed';
}

const openKey = 'push.open';
const handled = () => JSON.parse(storage.getString('push.recent') ?? '[]') as string[];
function remember(id: string) {
    storage.set('push.recent', JSON.stringify([...handled().slice(-31), id]));
}
let receivedTap = false;
function handleTap(response: NotificationResponse) {
    const message = parseMessage(response.notification.request.content.data);
    if (!message || message.kind === 'verify' || message.kind === 'dismiss') return;
    const intent: OpenIntent = {
        kind: message.kind,
        target: message.kind === 'event' ? (isInboxEvent(message) ? 'inbox' : 'app') : undefined,
        eventId: message.eventId,
        subscriptionId: message.subscriptionId,
        action: response.actionIdentifier,
        responseId: response.notification.request.identifier,
    };
    const id = JSON.stringify(intent);
    const previous = storage.getString(openKey);
    if (id === storage.getString('push.handled') || handled().includes(id)) return;
    if (!usePushStore.getState().enabled || !known(intent.subscriptionId)) {
        // A dismissed tap must not replay on a later launch after re-enabling.
        remember(id);
        if (previous === id) {
            storage.remove(openKey);
            usePushStore.setState({ opened: null });
        }
        clearMatchingResponse(intent);
        return;
    }
    receivedTap = true;
    if (previous === id && usePushStore.getState().opened) return;
    if (previous && previous !== id) remember(previous);
    storage.set(openKey, id);
    usePushStore.setState({ opened: intent });
}
export function finishTap(intent: OpenIntent) {
    if (usePushStore.getState().opened !== intent) return;
    remember(JSON.stringify(intent));
    storage.set('push.handled', JSON.stringify(intent));
    storage.remove(openKey);
    usePushStore.setState({ opened: null });
    clearMatchingResponse(intent);
}
function clearMatchingResponse(intent: OpenIntent) {
    const last = getLastNotificationResponse();
    const message = parseMessage(last?.notification.request.content.data);
    if (
        last &&
        last.notification.request.identifier === intent.responseId &&
        last.actionIdentifier === intent.action &&
        message &&
        message.kind !== 'verify' &&
        message.subscriptionId === intent.subscriptionId &&
        message.eventId === intent.eventId
    )
        clearLastNotificationResponse();
}

export function initializePush() {
    setNotificationHandler({
        handleNotification: async ({ request: { content } }) => {
            const message = parseMessage(content.data);
            const allowed =
                !!message &&
                message.kind !== 'verify' &&
                message.kind !== 'dismiss' &&
                known(message.subscriptionId) &&
                usePushStore.getState().enabled;
            const present =
                allowed &&
                (message.kind !== 'event' ||
                    (!wasDismissed(message.subscriptionId, message.eventId) &&
                        accepts(usePushStore.getState().choices, message.type) &&
                        !(
                            AppState.currentState === 'active' &&
                            currentRoute &&
                            bindings.matches(message.subscriptionId, currentRoute) &&
                            alreadyVisible(message)
                        )));
            const visible = present && !!(content.title || content.body || content.subtitle);
            return {
                shouldShowBanner: visible,
                shouldShowList: visible,
                shouldPlaySound: present && !!content.sound,
                shouldSetBadge: present && content.badge != null,
            };
        },
    });
    addNotificationReceivedListener((n) => {
        void receive(n.request.content.data).catch(failed);
    });
    addNotificationResponseReceivedListener(handleTap);
    addPushTokenListener((native) => {
        latestNative = native;
        if (ready) void refreshPush();
    });
    TaskManager.defineTask<NotificationTaskPayload>(taskName, async ({ data, error }) => {
        const result = BackgroundNotificationTaskResult;
        if (error || !data) return result.Failed;
        try {
            if ('actionIdentifier' in data) {
                handleTap(data);
                return result.NewData;
            }
            return (await receive(data.data)) ? result.NewData : result.NoData;
        } catch (e) {
            if (ready) failed(e);
            return result.Failed;
        }
    });
    void registerTaskAsync(taskName).catch(() => {});
}

export function startPush(
    authenticated: boolean,
    language: string,
    openLabel: string,
    channel: string,
) {
    const first = !ready;
    ready = true;
    connected = authenticated;
    schedulePushCleanup();
    locale = language;
    channelName = channel;
    if (storage.getBoolean('push.refresh')) markRefresh(true);
    if (first && !receivedTap) {
        const last = getLastNotificationResponse();
        if (last) handleTap(last);
    }
    const pending = storage.getString(openKey);
    if (pending && !usePushStore.getState().opened) {
        const intent = JSON.parse(pending) as OpenIntent;
        if (handled().includes(pending) || pending === storage.getString('push.handled')) {
            storage.remove(openKey);
        } else if (!usePushStore.getState().enabled || !known(intent.subscriptionId)) {
            remember(pending);
            storage.remove(openKey);
            clearMatchingResponse(intent);
        } else usePushStore.setState({ opened: intent });
    }
    const action = {
        identifier: 'OPEN',
        buttonTitle: openLabel,
        options: { opensAppToForeground: true },
    };
    for (const category of ['TASK_RESULT', 'APPROVAL', 'INPUT']) {
        void setNotificationCategoryAsync(category, [action]).catch(() => {});
    }
    void refreshPush();
}
