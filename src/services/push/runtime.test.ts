import { describe, expect, it, jest, beforeAll } from '@jest/globals';
import { storage } from '@/storage';
import { finishTap, initializePush, onPushData } from './runtime';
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
