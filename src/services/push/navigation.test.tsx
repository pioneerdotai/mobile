import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { OpenIntent } from './preferences';

const mockSelect = jest.fn();
const mockNavigate = jest.fn();
const mockFinish = jest.fn();
const mockEditor = jest.fn();
let mockTerminal: string | null;
let mockPrincipal: string;
const mockResolve = jest.fn<() => Promise<unknown>>();
const mockAlert = jest.fn();
const mockText = (key: string) => key;
let mockWorkspace: string;
let mockPath: string;
let mockIntent: OpenIntent;
jest.mock('react-native', () => ({
    AppState: { currentState: 'active' },
    Alert: { alert: mockAlert },
}));
jest.mock('expo-router', () => ({
    router: { navigate: mockNavigate },
    usePathname: () => mockPath,
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: mockText }) }));
jest.mock('@/hooks/use-editor', () => ({ useEditor: () => ({ navigate: mockEditor }) }));
jest.mock('@/stores/editor', () => ({
    useEditorStore: {
        getState: () => ({
            type: 'gateway__authenticate',
            payload: { gatewayId: 'mac' },
        }),
    },
}));
jest.mock('@/client/navigation', () => ({ selectWorkspace: mockSelect }));
jest.mock('@/client/onboarding', () => ({}));
jest.mock('@/client/task-inbox', () => ({}));
jest.mock('@/client/mobile-client-binding', () => ({}));
jest.mock('@/stores/gateway', () => ({
    useGatewayStore: {
        getState: () => ({
            bootstrapped: true,
            busy: false,
            connectionId: 2,
            connectionState: 'Connected',
            connectionGatewayId: 'mac',
            sessionConnectionGeneration: 5,
            sessionId: 'session',
            sessionPrincipalId: mockPrincipal,
            sessionDeviceId: 'phone',
            sessionTerminalReason: mockTerminal,
            registry: {
                active_gateway_id: 'mac',
                remotes: [{ id: 'mac', server_gateway_id: 'server' }],
            },
        }),
    },
}));
jest.mock('@/services/gateway/session-coordinator', () => ({
    gatewaySessionPublication: () => ({
        connections: {
            mac: {
                connected: {
                    connection_id: 5,
                    metadata: { gateway_id: 'server', device_id: 'phone', session_id: 'session' },
                },
            },
        },
    }),
}));
jest.mock('@/stores/workspace', () => ({
    useWorkspaceStore: {
        getState: () => ({
            activeWorkspaceId: mockWorkspace,
            bootstrappedConnectionId: 2,
            workspaces: ['initial', 'target', 'chosen'].map((id) => ({ id })),
        }),
    },
}));
jest.mock('./preferences', () => {
    const getState = () => ({ enabled: true, opened: mockIntent });
    return {
        usePushStore: Object.assign(
            (select: (state: ReturnType<typeof getState>) => unknown) => select(getState()),
            { getState },
        ),
    };
});
jest.mock('./runtime', () => ({
    pushRpc: mockResolve,
    finishTap: mockFinish,
    matchesPushRoute: (_id: string, route: { principal_id: string }) =>
        route.principal_id === 'user',
    confirmedLinks: () => [
        {
            id: 'sub',
            endpoints: ['mac'],
            revision: 1,
            owner: JSON.stringify([
                jest.requireActual<typeof import('./protocol')>('./protocol').PUSH_ORIGIN,
                'server',
                'user',
                'phone',
            ]),
        },
    ],
}));
const { usePushNavigation } = jest.requireActual<typeof import('./navigation')>('./navigation');

function Controller() {
    usePushNavigation();
    return null;
}

describe('push navigation across asynchronous transitions', () => {
    let tree: ReactTestRenderer;
    beforeEach(() => {
        jest.useFakeTimers();
        jest.clearAllMocks();
        mockPath = '/';
        mockTerminal = null;
        mockPrincipal = 'user';
        mockWorkspace = 'initial';
        mockIntent = { kind: 'event', eventId: 'event', subscriptionId: 'sub', action: 'OPEN' };
    });
    afterEach(async () => {
        await act(async () => tree.unmount());
        jest.useRealTimers();
    });
    it.each(['user', 'different'])(
        'rechecks the binding after reauthentication as %s',
        async (principal) => {
            mockTerminal = 'session_expired';
            if (principal === 'user')
                mockResolve.mockResolvedValueOnce({
                    kind: 'target',
                    value: { kind: 'unavailable' },
                });
            await act(async () => {
                tree = create(<Controller />);
            });
            expect(mockEditor).toHaveBeenCalledWith({
                type: 'gateway__authenticate',
                payload: { gatewayId: 'mac' },
            });
            expect(mockResolve).not.toHaveBeenCalled();
            mockPath = '/editor';
            await act(async () => {
                tree.update(<Controller />);
            });
            await act(async () => {
                jest.advanceTimersByTime(100);
            });
            expect(mockFinish).not.toHaveBeenCalled();
            mockPrincipal = principal;
            mockTerminal = null;
            mockPath = '/';
            await act(async () => {
                tree.update(<Controller />);
            });
            await act(async () => {
                jest.advanceTimersByTime(100);
            });
            expect(mockResolve).toHaveBeenCalledTimes(principal === 'user' ? 1 : 0);
            expect(mockFinish).toHaveBeenCalledWith(mockIntent);
            expect(mockSelect).not.toHaveBeenCalled();
        },
    );
    it('rejects a revoked session without opening the login form', async () => {
        mockTerminal = 'session_revoked';
        await act(async () => {
            tree = create(<Controller />);
        });
        expect(mockEditor).not.toHaveBeenCalled();
        expect(mockResolve).not.toHaveBeenCalled();
        expect(mockFinish).toHaveBeenCalledWith(mockIntent);
    });
    it('discards a late resolve after the user switches workspace', async () => {
        let deliver!: (result: unknown) => void;
        mockResolve.mockReturnValueOnce(
            new Promise((resolve) => {
                deliver = resolve;
            }),
        );
        await act(async () => {
            tree = create(<Controller />);
        });
        expect(mockResolve).toHaveBeenCalledTimes(1);
        mockWorkspace = 'chosen';
        await act(async () => {
            deliver({
                kind: 'target',
                value: {
                    kind: 'thread',
                    workspaceId: 'target',
                    threadId: 't',
                    turnId: 'v',
                    eventType: 'turn.completed',
                },
            });
        });
        expect(mockSelect).not.toHaveBeenCalled();
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockAlert).not.toHaveBeenCalled();
        expect(mockFinish).toHaveBeenCalledWith(mockIntent);
    });
    it('discards a test tap for a removed subscription without opening settings', async () => {
        mockIntent.kind = 'test';
        mockIntent.subscriptionId = 'removed';
        await act(async () => {
            tree = create(<Controller />);
        });
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockAlert).not.toHaveBeenCalled();
        expect(mockFinish).toHaveBeenCalledWith(mockIntent);
    });
    it('finishes a test tap only once the notifications screen is active', async () => {
        mockIntent.kind = 'test';
        await act(async () => {
            tree = create(<Controller />);
        });
        expect(mockNavigate).toHaveBeenCalledWith({ pathname: '/settings/notifications' });
        expect(mockFinish).not.toHaveBeenCalled();
        mockPath = '/settings/notifications';
        await act(async () => {
            tree.update(<Controller />);
        });
        await act(async () => {
            jest.advanceTimersByTime(100);
        });
        expect(mockFinish).toHaveBeenCalledTimes(1);
        expect(mockResolve).not.toHaveBeenCalled();
    });
});
