import React from 'react';
import { Switch } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { storage } from '@/storage';
import { usePushStore, WEEK } from '@/services/push/preferences';
import { refreshPush } from '@/services/push/runtime';
import { PUSH_ORIGIN, PushError } from '@/services/push/protocol';
import NotificationSettings from '@/screens/settings/notifications';
import { PushBanner } from './push-banner';

let mockHasGateway = true;
jest.mock('expo-router', () => ({ Redirect: 'Redirect' }));
jest.mock('@/stores/gateway', () => ({
    useGatewayStore: (select: (state: object) => unknown) =>
        select({
            bootstrapped: true,
            busy: false,
            registry: {
                remotes: mockHasGateway ? [{ id: 'mac', name: 'Mac' }] : [],
                local: null,
                active_gateway_id: mockHasGateway ? 'mac' : null,
            },
        }),
}));
jest.mock('@/storage', () => {
    const mockValues = new Map<string, unknown>();
    const mockStorage = {
        getNumber: (key: string) => mockValues.get(key),
        getBoolean: (key: string) => mockValues.get(key),
        getString: (key: string) => (key === 'push.installation.v1' ? 'test' : mockValues.get(key)),
        set: (key: string, value: unknown) => mockValues.set(key, value),
        remove: (key: string) => mockValues.delete(key),
    };
    return { storage: { ...mockStorage, clearAll: () => mockValues.clear() } };
});
const mockOpen = jest.fn(async (_type: string) => {});
const ask = { granted: false, canAskAgain: true };
const granted = { granted: true, canAskAgain: false };
const blocked = { granted: false, canAskAgain: false };
const mockCheck = jest.fn(async () => ask);
const mockRequest = jest.fn(async () => granted);
const mockSendTest = jest.fn(async (_subscriptionId: string) => {});
const mockToken = jest.fn(async () => ({ data: 'test' }));
const mockSync = jest.fn(async (_on: boolean, _locale: string, _address?: string) => ({
    state: 'ready',
}));

jest.mock('expo-constants', () => ({ easConfig: { projectId: 'test' } }));
const mockReadInstallation = jest.fn<() => Promise<string | null>>(async () => null);
jest.mock('expo-secure-store', () => ({ getItemAsync: () => mockReadInstallation() }));
jest.mock('expo-task-manager', () => ({}));
jest.mock('react-native-permissions', () => ({ openSettings: (value: string) => mockOpen(value) }));
jest.mock('expo-notifications', () => ({
    IosAuthorizationStatus: { PROVISIONAL: 3 },
    getPermissionsAsync: () => mockCheck(),
    requestPermissionsAsync: () => mockRequest(),
    getExpoPushTokenAsync: () => mockToken(),
    setNotificationChannelAsync: async () => {},
}));
jest.mock('@/services/push/registration', () => ({
    PushRegistration: class {
        sendTest(id: string) {
            return mockSendTest(id);
        }
        sync(on: boolean, locale: string, address?: string) {
            return mockSync(on, locale, address);
        }
    },
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('react-native-unistyles', () => ({
    StyleSheet: { create: () => ({}) },
    useUnistyles: () => ({
        theme: { space: (v: number) => v, colors: { white: '#fff' } },
        rt: { themeName: 'light' },
    }),
}));
jest.mock('lucide-react-native', () => ({
    CircleAlert: () => null,
    CircleCheck: () => null,
    Clock: () => null,
    RotateCw: () => null,
    Send: () => null,
}));
jest.mock('@/components/feedback/spinner', () => 'Spinner');
jest.mock('@/components/primitives/box', () => ({ Box: 'Box' }));
jest.mock('@/components/primitives/pressable', () => ({ Pressable: 'Pressable' }));
jest.mock('@/components/primitives/scrollview', () => ({ ScrollView: 'ScrollView' }));
jest.mock('@/components/primitives/vstack', () => ({ VStack: 'VStack' }));
jest.mock('@/components/primitives/hstack', () => ({ HStack: 'HStack' }));
jest.mock('@/components/primitives/text', () => ({ Text: 'Text' }));
jest.mock('@/components/typography/title', () => ({ Title: 'Title' }));

describe('Home push prompt and notification settings', () => {
    let tree: ReactTestRenderer;
    const master = () =>
        tree.root
            .findByType(NotificationSettings)
            .find(
                (node) =>
                    node.type === Switch && node.props.accessibilityLabel === 'notifications.title',
            );
    const buttons = () =>
        tree.root
            .findByType(PushBanner)
            .findAllByProps({ accessibilityRole: 'button' })
            .filter((node) => node.props.onPress);
    beforeEach(async () => {
        jest.useFakeTimers();
        jest.clearAllMocks();
        storage.clearAll();
        mockHasGateway = true;
        const link = {
            id: 'sub',
            endpoints: ['mac'],
            owner: JSON.stringify([PUSH_ORIGIN, 'server', 'user', 'device']),
            revision: 1,
        };
        storage.set('pioneer.push.test.test.links', JSON.stringify([link]));
        storage.set('push.subscriptions', JSON.stringify([link.id]));
        mockCheck.mockResolvedValue(ask);
        mockRequest.mockResolvedValue(granted);
        usePushStore.setState({
            permission: 'unknown',
            laterUntil: 0,
            enabled: true,
            asking: false,
            status: 'off',
        });
        await act(async () => {
            tree = create(
                <>
                    <PushBanner />
                    <NotificationSettings />
                </>,
            );
            await refreshPush();
        });
    });
    afterEach(async () => {
        await act(async () => tree.unmount());
        jest.useRealTimers();
    });
    it('leaves notification settings when the last Gateway is removed', async () => {
        mockHasGateway = false;
        await act(async () => {
            usePushStore.setState({ permission: 'granted', enabled: true, status: 'ready' });
        });
        const screen = tree.root.findByType(NotificationSettings);
        expect(screen.findByProps({ href: '/(tabs)/settings' })).toBeTruthy();
        expect(screen.findAllByType(Switch)).toHaveLength(0);
        expect(screen.findAllByProps({ accessibilityRole: 'button' })).toHaveLength(0);
        expect(usePushStore.getState().enabled).toBe(true);
    });
    it('does not prompt on mount and defers for seven days in MMKV', async () => {
        expect(buttons()).toHaveLength(2);
        const now = Date.now();
        await act(async () => buttons()[1].props.onPress());
        expect(storage.getNumber('push.laterUntil')).toBe(now + WEEK);
        await act(async () => {
            jest.advanceTimersByTime(WEEK - 1);
        });
        expect(buttons()).toHaveLength(0);
        await act(async () => {
            jest.advanceTimersByTime(1);
        });
        expect(buttons()).toHaveLength(2);
        expect(storage.getNumber('push.laterUntil')).toBeUndefined();
        expect(mockRequest).not.toHaveBeenCalled();
        expect(mockToken).not.toHaveBeenCalled();
    });
    it('allows enabling from settings immediately after deferral', async () => {
        await act(async () => buttons()[1].props.onPress());
        mockCheck.mockResolvedValueOnce(ask).mockResolvedValue(granted);
        await act(async () => master().props.onValueChange(true));
        expect(mockRequest).toHaveBeenCalledTimes(1);
        expect(mockSync).toHaveBeenCalledWith(true, 'en', 'test');
        expect(storage.getNumber('push.laterUntil')).toBeUndefined();
        expect(master().props.value).toBe(true);
        expect(buttons()).toHaveLength(0);
        await act(async () => master().props.onValueChange(false));
        expect(storage.getBoolean('push.enabled')).toBe(false);
        expect(master().props.value).toBe(false);
    });
    it('shows a failed opt-out until the Push service accepts the retry', async () => {
        mockCheck.mockResolvedValue(granted);
        await act(async () => {
            usePushStore.setState({ permission: 'granted', enabled: true, status: 'ready' });
        });
        expect(master().props.value).toBe(true);
        mockReadInstallation
            .mockResolvedValueOnce(JSON.stringify({ generation: 1 }))
            .mockResolvedValueOnce(JSON.stringify({ generation: 1 }));
        mockSync.mockRejectedValueOnce(new PushError(503, 60));
        await act(async () => master().props.onValueChange(false));
        expect(master().props.value).toBe(false);
        expect(storage.getBoolean('push.enabled')).toBe(false);
        expect(usePushStore.getState().status).toBe('retry');
        const screen = tree.root.findByType(NotificationSettings);
        expect(screen.findByProps({ children: 'notifications.retry' })).toBeTruthy();
        await act(async () => {
            await refreshPush();
        });
        expect(mockSync).toHaveBeenLastCalledWith(false, 'en', undefined);
        expect(usePushStore.getState().status).toBe('off');
        expect(screen.findAllByProps({ children: 'notifications.retry' })).toHaveLength(0);
    });
    it('keeps verification, retry and test feedback below the original controls', async () => {
        mockCheck.mockResolvedValue(granted);
        await act(async () => master().props.onValueChange(true));
        const screen = () => tree.root.findByType(NotificationSettings);
        const scroll = () => screen().findByType('ScrollView' as React.ElementType);
        for (const status of ['connecting', 'waiting', 'delayed', 'retry', 'ready'] as const) {
            await act(async () => {
                usePushStore.setState({ status });
            });
            const sections = scroll().children;
            const controls = sections[0];
            const device = sections[sections.length - 1];
            expect(
                screen()
                    .findAllByType(Switch)
                    .map((node) => node.props.accessibilityLabel),
            ).toEqual([
                'notifications.title',
                'notifications.approvals',
                'notifications.questions',
                'notifications.completions',
                'notifications.errors',
                'notifications.tasks',
                'notifications.reviews',
                'notifications.workflows',
                'notifications.mentions',
                'Mac',
            ]);
            if (typeof controls === 'string' || typeof device === 'string')
                throw Error('Expected sections');
            expect(controls.findByType(Switch).props.accessibilityLabel).toBe(
                'notifications.title',
            );
            expect(
                controls.findAllByType('Text' as React.ElementType).map((n) => n.props.children),
            ).toEqual(['notifications.description', 'notifications.title']);
            expect(controls.children.map((n) => (typeof n === 'string' ? n : n.type))).toEqual([
                'VStack',
                'Box',
                'HStack',
            ]);
            expect(device.findByProps({ children: 'notifications.' + status })).toBeTruthy();
            expect(device.findAllByProps({ children: 'notifications.autoRetry' })).toHaveLength(
                status === 'retry' || status === 'delayed' ? 1 : 0,
            );
            if (status === 'retry') {
                mockSync.mockClear();
                await act(async () =>
                    device.findByProps({ accessibilityRole: 'button' }).props.onPress(),
                );
                expect(mockSync).toHaveBeenCalledTimes(1);
            }
        }
        await act(async () =>
            screen().findByProps({ accessibilityRole: 'button' }).props.onPress(),
        );
        expect(mockSendTest).toHaveBeenCalledTimes(1);
        expect(mockSendTest).toHaveBeenCalledWith('sub');
        expect(screen().findByProps({ children: 'notifications.sent' })).toBeTruthy();
        await act(async () => master().props.onValueChange(false));
        expect(scroll().children).toHaveLength(1);
    });
    it('opens system settings only through the switch after denial and rechecks on return', async () => {
        mockRequest.mockResolvedValue(blocked);
        mockCheck.mockResolvedValueOnce(ask).mockResolvedValue(blocked);
        await act(async () => buttons()[0].props.onPress());
        expect(mockToken).not.toHaveBeenCalled();
        expect(usePushStore.getState().permission).toBe('blocked');
        const screen = tree.root.findByType(NotificationSettings);
        expect(screen.findAllByProps({ accessibilityRole: 'button' })).toHaveLength(0);
        expect(screen.findAll((node) => typeof node.props.onPress === 'function')).toHaveLength(0);
        expect(master().props.value).toBe(false);
        expect(mockOpen).not.toHaveBeenCalled();
        await act(async () => master().props.onValueChange(true));
        expect(mockOpen).toHaveBeenCalledTimes(1);
        expect(mockRequest).toHaveBeenCalledTimes(1);
        expect(mockOpen).toHaveBeenCalledWith('notifications');
        mockCheck.mockResolvedValue(granted);
        await act(async () => {
            await refreshPush();
        });
        expect(buttons()).toHaveLength(0);
        expect(master().props.value).toBe(true);
        expect(mockSync).toHaveBeenCalledWith(true, 'en', 'test');
    });
});
