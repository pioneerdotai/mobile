import { describe, expect, it, jest, beforeAll } from '@jest/globals';
import { storage } from '@/storage';
import { finishTap, initializePush, onPushData } from './runtime';
import { reconcilePresented, wasDismissed } from './dismissal';
import type { Action, Reply, Route } from './bindings';
import { usePushStore } from './preferences';

const subscriptionId = '00000000-0000-4000-a000-000000000001';
const eventId = '00000000-0000-4000-a000-000000000002';
const event = {
    v: 1,
    kind: 'event',
    type: 'task.completed',
    subscriptionId,
    eventId,
    payload: { kind: 'verify', text: 'only in memory', items: [1, true] },
};
const challenge = { v: 1, kind: 'verify', attemptId: eventId, nonce: 'a'.repeat(43) };
const notification = (data: object, visible = false) => ({
    request: {
        content: {
            data,
            ...(visible ? { title: 'Title', body: 'Body', badge: 1, sound: 'default' } : {}),
        },
    },
});
const response = (data: object) => ({
    notification: notification(data, true),
    actionIdentifier: 'OPEN',
});
type Show = (n: ReturnType<typeof notification>) => Promise<Record<string, boolean>>;
let mockLast: ReturnType<typeof response> | null = null;
const mockClear = jest.fn();
const alert = (identifier: string, data: object) => ({
    request: { identifier, content: { data } },
});
let mockPresented: ReturnType<typeof alert>[] = [];
const mockDismiss = jest.fn(async (id: string) => {
    mockPresented = mockPresented.filter((n) => n.request.identifier !== id);
});
let mockShow: Show;
let mockTask: (task: { data: object }) => Promise<number>;
let mockReceived: (n: ReturnType<typeof notification>) => void;
let mockTap: (r: ReturnType<typeof response>) => void;
const mockVerify = jest.fn(async (_attempt: string, _nonce: string) => true);
jest.mock('expo-constants', () => ({ easConfig: { projectId: 'local' } }));
jest.mock('expo-secure-store', () => ({}));
jest.mock('react-native-permissions', () => ({}));
jest.mock('@/storage', () => {
    const values = new Map<string, unknown>([['push.installation.v1', 'test']]);
    return {
        storage: {
            getNumber: (k: string) => values.get(k),
            getBoolean: (k: string) => values.get(k),
            getString: (k: string) => values.get(k),
            set: (k: string, v: unknown) => values.set(k, v),
            remove: (k: string) => values.delete(k),
            getAllKeys: () => Array.from(values.keys()),
        },
    };
});
jest.mock('./registration', () => ({
    PushRegistration: class {
        prove(id: string, nonce: string) {
            return mockVerify(id, nonce);
        }
    },
}));
jest.mock('expo-task-manager', () => ({
    defineTask: (_name: string, callback: typeof mockTask) => {
        mockTask = callback;
    },
}));
jest.mock('expo-notifications', () => ({
    getPresentedNotificationsAsync: async () => mockPresented,
    dismissNotificationAsync: (id: string) => mockDismiss(id),
    setNotificationHandler: ({ handleNotification }: { handleNotification: Show }) => {
        mockShow = handleNotification;
    },
    addNotificationReceivedListener: (cb: typeof mockReceived) => {
        mockReceived = cb;
    },
    addNotificationResponseReceivedListener: (cb: typeof mockTap) => {
        mockTap = cb;
    },
    addPushTokenListener: () => {},
    getLastNotificationResponse: () => mockLast,
    clearLastNotificationResponse: () => mockClear(),
    getPermissionsAsync: async () => ({ granted: true }),
    BackgroundNotificationTaskResult: { NewData: 0, NoData: 1, Failed: 2 },
    registerTaskAsync: async () => {},
}));
describe('Expo push callbacks', () => {
    beforeAll(() => {
        storage.set('push.subscriptions', JSON.stringify([subscriptionId, eventId]));
        storage.set(
            'pioneer.push.local.test.links',
            JSON.stringify([{ id: subscriptionId, endpoints: ['mac'], owner: 'mac', revision: 1 }]),
        );
        initializePush();
    });
    it('ignores a device-only subscription even if the service still lists it', async () => {
        const test = { ...event, kind: 'test', subscriptionId: eventId };
        expect(await mockShow(notification(test, true))).toMatchObject({ shouldShowBanner: false });
        mockTap(response(test));
        expect(usePushStore.getState().opened).toBeNull();
    });
    it('verifies a headless challenge without producing a visible notification', async () => {
        expect(await mockShow(notification(challenge, true))).toEqual({
            shouldShowBanner: false,
            shouldShowList: false,
            shouldSetBadge: false,
            shouldPlaySound: false,
        });
        expect(await mockTask({ data: { data: { dataString: JSON.stringify(challenge) } } })).toBe(
            0,
        );
        expect(mockVerify).toHaveBeenCalledWith(eventId, challenge.nonce);
        expect(usePushStore.getState().opened).toBeNull();
    });
    it('keeps alert, sound and badge behavior separate from data-only processing', async () => {
        expect(await mockShow(notification(event, true))).toEqual({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldSetBadge: true,
            shouldPlaySound: true,
        });
        expect(await mockShow(notification(event))).toMatchObject({
            shouldShowBanner: false,
            shouldPlaySound: false,
        });
        const listener = jest.fn();
        const unsubscribe = onPushData(listener);
        mockReceived(notification(event));
        expect(await mockTask({ data: { data: { dataString: JSON.stringify(event) } } })).toBe(1);
        expect(listener).toHaveBeenCalledTimes(1);
        expect(listener).toHaveBeenCalledWith(expect.objectContaining({ payload: event.payload }));
        expect(usePushStore.getState().refresh).toBe(true);
        unsubscribe();
    });
    it('handles a silent control without presenting, opening or forwarding it', async () => {
        const target = {
            ...event,
            eventId: '00000000-0000-4000-a000-000000000006',
            payload: undefined,
        };
        const control = {
            ...event,
            type: 'notification.dismiss',
            payload: { eventIds: [target.eventId] },
        };
        mockPresented = [
            alert('os-id', target),
            alert('os-duplicate', target),
            alert('newer', event),
            alert('other', { ...target, subscriptionId: eventId }),
            alert('test', { ...target, kind: 'test' }),
        ];
        const listener = jest.fn();
        const unsubscribe = onPushData(listener);
        expect(await mockShow(notification(control, true))).toEqual({
            shouldShowBanner: false,
            shouldShowList: false,
            shouldPlaySound: false,
            shouldSetBadge: false,
        });
        mockTap(response(control));
        expect(usePushStore.getState().opened).toBeNull();
        const data = { dataString: JSON.stringify(control) };
        expect(await mockTask({ data: { data } })).toBe(0);
        await mockTask({ data: { data } });
        expect(mockPresented.map((n) => n.request.identifier)).toEqual(['newer', 'other', 'test']);
        expect(mockDismiss).toHaveBeenCalledTimes(2);
        expect(listener).not.toHaveBeenCalled();
        unsubscribe();
        // A late visible delivery must not resurrect the old notification.
        expect(await mockShow(notification(target, true))).toMatchObject({ shouldShowList: false });
        mockPresented = [alert('late', target)];
        await mockTask({ data: { data: target } });
        expect(mockPresented).toEqual([]);
        expect(wasDismissed(eventId, target.eventId)).toBe(false);
    });
    it('ignores invalid or unbound controls without caching any IDs', async () => {
        const control = { ...event, type: 'notification.dismiss' };
        const ids = Array.from({ length: 49 }, (_, n) => notificationId(n));
        for (const eventIds of [[], [eventId], [ids[0], ids[0]], [ids[0], 'bad'], ids]) {
            const data = { ...control, payload: { eventIds } };
            expect(await mockTask({ data: { data } })).toBe(1);
        }
        const unknown = { ...control, subscriptionId: eventId, payload: { eventIds: [ids[0]] } };
        expect(await mockTask({ data: { data: unknown } })).toBe(1);
        expect(wasDismissed(subscriptionId, eventId)).toBe(false);
        expect(wasDismissed(eventId, ids[0])).toBe(false);
    });
    it('processes foreground cleanup even when the original category is now disabled', async () => {
        const id = notificationId(99);
        const data = { ...event, eventId: id };
        mockPresented = [alert('foreground', data)];
        usePushStore.setState({ choices: { tasks: false } });
        mockReceived(
            notification({ ...event, type: 'notification.dismiss', payload: { eventIds: [id] } }),
        );
        await Promise.resolve();
        expect(mockPresented).toEqual([]);
        usePushStore.setState({ choices: {} });
        expect(await mockShow(notification(data, true))).toMatchObject({ shouldShowList: false });
    });
    it('does not reopen a tap ignored while disabled or overwrite a newer OS response', () => {
        const ignored = response({ ...event, eventId: '00000000-0000-4000-a000-000000000005' });
        Object.assign(ignored.notification.request, { identifier: 'ignored' });
        mockLast = response(event);
        Object.assign(mockLast.notification.request, { identifier: 'newer' });
        usePushStore.setState({ enabled: false });
        mockTap(ignored);
        usePushStore.setState({ enabled: true });
        mockTap(ignored);
        expect(usePushStore.getState().opened).toBeNull();
        expect(mockClear).not.toHaveBeenCalled();
        mockLast = null;
    });
    it('keeps the newest OS response when the first callback is delivered twice', () => {
        const tap = (id: string, eventId: string) => {
            const item = response({ ...event, eventId });
            Object.assign(item.notification.request, { identifier: id });
            mockTap(item);
        };
        const a = '00000000-0000-4000-a000-000000000003';
        const b = '00000000-0000-4000-a000-000000000004';
        tap('first', a);
        const first = usePushStore.getState().opened!;
        tap('second', b);
        tap('first', a);
        finishTap(first);
        const second = usePushStore.getState().opened!;
        expect(second.eventId).toBe(b);
        expect(second.responseId).toBe('second');
        finishTap(second);
        tap('second', b);
        expect(usePushStore.getState().opened).toBeNull();
    });
    it('retains only routing identifiers and handles a single action once', async () => {
        mockTap(response({ ...event, subscriptionId: eventId }));
        expect(usePushStore.getState().opened).toBeNull();
        expect(await mockTask({ data: response(event) })).toBe(0);
        const intent = usePushStore.getState().opened!;
        expect(intent).toEqual({
            kind: 'event',
            target: 'inbox',
            subscriptionId,
            eventId,
            action: 'OPEN',
        });
        expect(storage.getString('push.open')).not.toContain('only in memory');
        finishTap(intent);
        mockTap(response(event));
        expect(usePushStore.getState().opened).toBeNull();
        mockTap(response({ ...event, eventId: subscriptionId, type: 'message.mentioned' }));
        const mention = usePushStore.getState().opened!;
        expect(mention.target).toBe('app');
        expect(storage.getString('push.open')).not.toContain('only in memory');
        finishTap(mention);
        mockTap(response({ ...event, kind: 'test' }));
        expect(usePushStore.getState().opened?.kind).toBe('test');
    });
});

function notificationId(index: number) {
    return `10000000-0000-4000-a000-${String(index).padStart(12, '0')}`;
}

describe('presented notification reconciliation', () => {
    const route: Route = {
        endpoint: 'mac',
        principal_id: 'principal',
        device_id: 'device',
        gateway_id: 'gateway',
        session_id: 'session',
        connection_id: 1,
    };
    it('batches unique events, omits other accounts, and removes only confirmed IDs', async () => {
        const ids = Array.from({ length: 49 }, (_, i) => notificationId(i));
        mockPresented = [
            ...ids.map((id) => alert(id, { ...event, eventId: id })),
            alert('duplicate', { ...event, eventId: ids[0] }),
            alert('unrelated', { ...event, subscriptionId: eventId }),
        ];
        const batches: string[][] = [];
        const rpc = async (current: Route, action: Action): Promise<Reply> => {
            expect(current).toBe(route);
            if (action.kind !== 'reconcile') throw new Error('wrong RPC');
            expect(action.params.subscriptionId).toBe(subscriptionId);
            batches.push(action.params.eventIds);
            return { kind: 'reconciled', value: { eventIds: action.params.eventIds.slice(0, 1) } };
        };
        await reconcilePresented(
            route,
            () => true,
            (id) => id === subscriptionId,
            rpc,
        );
        expect(batches).toEqual([ids.slice(0, 48), ids.slice(48)]);
        expect(mockPresented.map((n) => n.request.identifier)).toEqual([
            ...ids.slice(1, 48),
            'unrelated',
        ]);
    });
    it('rejects unrequested IDs, stale sessions and reused notification identifiers', async () => {
        const target = notificationId(90);
        const next = notificationId(91);
        mockPresented = [alert('os-id', { ...event, eventId: target })];
        let active = true;
        const reconcile = (rpc: () => Promise<Reply>) =>
            reconcilePresented(
                route,
                () => true,
                () => active,
                rpc,
            );
        await reconcile(async () => ({ kind: 'unsupported' }));
        await reconcile(async () => ({ kind: 'reconciled', value: { eventIds: [target, next] } }));
        await reconcile(async () => {
            active = false;
            return { kind: 'reconciled', value: { eventIds: [target] } };
        });
        expect(wasDismissed(subscriptionId, target)).toBe(false);
        expect(mockPresented).toHaveLength(1);
        active = true;
        await reconcile(async () => {
            mockPresented = [alert('os-id', { ...event, eventId: next })];
            return { kind: 'reconciled', value: { eventIds: [target] } };
        });
        expect(mockPresented).toHaveLength(1);
        expect(wasDismissed(subscriptionId, next)).toBe(false);
    });
});
