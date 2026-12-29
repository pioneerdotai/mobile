import { expect, jest, test } from '@jest/globals';
import React from 'react';
import renderer, { act } from 'react-test-renderer';

const events: string[] = [];
let initialized = false;
let fontsReady = false;
let activeId: string | null = 'old';
let notifyGateway: () => void;
const subscribeGateway = (notify: () => void) => {
    notifyGateway = notify;
    return () => {};
};
const selectedGateway = () => activeId;
const dispatch = jest.fn();
const network = jest.fn(() => ({ remove: jest.fn() }));
const hydrate = jest.fn(async () => {
    expect(initialized).toBe(true);
    events.push('hydrate');
});
const readGateway = jest.fn(function useTestGateway() {
    if (!initialized) throw new Error('Client read before native initialization');
    const selected = React.useSyncExternalStore(subscribeGateway, selectedGateway);
    return {
        hydrate,
        bootstrapped: true,
        sessionRevision: 0,
        registry: { active_gateway_id: selected, remotes: selected ? [{ id: selected }] : [] },
    };
});

// Render the real root layout while fonts are pending. Child screens should
// not mount yet, and no selector may run before the native bootstrap effect.
for (const name of [
    '@/components/navigation/semantic-navigation',
    'react-native-reanimated',
    'react-native-gesture-handler',
    '@tanstack/react-query',
    'expo-navigation-bar',
    'expo-status-bar',
    'expo-system-ui',
    'react-native-keyboard-controller',
    'expo-router',
    '@/components/calls/overlay',
    '@/client/workspaces',
    '@/components/navigation/app-stack',
    '@/services/push/controller',
    '@/services/telemetry/mobile-startup-tree',
    '@/services/telemetry/turn-startup',
    '@/hooks/use-thread-tree',
    '@/hooks/use-workspace',
    '@/hooks/use-screen',
    '@gorhom/bottom-sheet',
    '@/components/overlays/gateway',
    '@/components/overlays/workspace',
    '@/components/overlays/composer-attachments',
    '@/components/overlays/thread-mode',
    '@/components/overlays/thread-permission',
    '@/components/gateway/session-terminal-navigation',
    '@/services/query/client',
    '@/services/tasks/user-notifications',
    '@/services/telemetry/mobile-startup-readiness',
    '@/hooks/use-administration-capabilities',
    '@/stores/active-thread',
    '@/stores/gateway',
    '@/stores/thread-tree',
    '@/stores/workspace',
])
    jest.doMock(
        name,
        () =>
            new Proxy(
                { __esModule: true },
                {
                    get: (obj, key) => (key === '__esModule' ? obj.__esModule : () => null),
                },
            ),
    );
jest.doMock('react-native', () => ({
    AppState: { currentState: 'active', addEventListener: () => ({ remove: jest.fn() }) },
}));
jest.doMock('expo-network', () => ({ addNetworkStateListener: network }));
jest.doMock('expo-system-ui', () => ({ setBackgroundColorAsync: async () => {} }));
jest.doMock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({}) }));
jest.doMock('react-native-gesture-handler', () => ({ GestureHandlerRootView: React.Fragment }));
jest.doMock('@tanstack/react-query', () => ({ QueryClientProvider: React.Fragment }));
jest.doMock('react-native-keyboard-controller', () => ({ KeyboardProvider: React.Fragment }));
jest.doMock('expo-font', () => ({ useFonts: () => [fontsReady, null] }));
jest.doMock('expo-file-system', () => ({ Paths: { cache: { uri: 'file:///cache/' } } }));
jest.doMock('react-native-unistyles', () => ({
    StyleSheet: { create: () => ({}) },
    useUnistyles: () => ({ rt: { themeName: 'light' }, theme: { colors: { background: '#fff' } } }),
}));
jest.doMock('@/locale/i18n', () => ({ t: (key: string) => key }));
jest.doMock('@/services/sentry', () => ({ initializeSentry: jest.fn(), isSentryEnabled: false }));
jest.doMock('@/services/app-splash', () => ({ preventAppSplashAutoHide: jest.fn() }));
jest.doMock('@/services/telemetry/mobile-startup', () => ({
    mobileStartup: {
        subscribe: () => () => {},
        isFinalized: () => true,
        revealAfterShellFrame: jest.fn(),
        begin: jest.fn(),
        succeed: jest.fn(),
        fail: jest.fn(),
    },
}));
jest.doMock('@/client', () => ({
    mobileClientBinding: { dispatch, isClosed: () => false },
    pioneerClient: {
        initialize: jest.fn(() => {
            initialized = true;
            events.push('initialize');
        }),
    },
}));
jest.doMock('@/client/onboarding', () => ({ hydrateOnboarding: hydrate }));
jest.doMock('@/hooks/use-gateway', () => ({ useGateway: readGateway }));
jest.doMock('@/services/gateway/platform-effects', () => ({
    initializeMobilePlatformEffects: () => {
        expect(initialized).toBe(true);
        events.push('effects');
    },
}));

test('root initializes native Client before effects, hydration, or gateway selectors', async () => {
    const RootLayout =
        jest.requireActual<typeof import('../routes/_layout')>('../routes/_layout').default;
    let root: renderer.ReactTestRenderer;
    await act(async () => {
        root = renderer.create(<RootLayout />);
    });
    expect(events).toEqual(['initialize', 'effects', 'hydrate']);
    expect(readGateway).not.toHaveBeenCalled();
    expect(hydrate).toHaveBeenCalledTimes(1);
    await act(async () => root!.unmount());
});

test('removing the last Gateway keeps foreground onboarding available for a new connection', async () => {
    fontsReady = true;
    const RootLayout =
        jest.requireActual<typeof import('../routes/_layout')>('../routes/_layout').default;
    let root!: renderer.ReactTestRenderer;
    await act(async () => {
        root = renderer.create(<RootLayout />);
    });
    expect(dispatch).toHaveBeenCalledTimes(1);
    activeId = null;
    await act(async () => notifyGateway());
    expect(dispatch).toHaveBeenLastCalledWith(
        expect.objectContaining({
            intent: {
                kind: 'session_demand',
                demand: expect.objectContaining({
                    endpoint_id: null,
                    visibility: 'foreground',
                    network_available: true,
                }),
            },
        }),
    );
    activeId = 'new';
    await act(async () => notifyGateway());
    expect(
        dispatch.mock.calls.map(
            ([input]) =>
                (input as { intent: { demand: { endpoint_id: string | null } } }).intent.demand
                    .endpoint_id,
        ),
    ).toEqual(['old', null, 'new']);
    await act(async () => root.unmount());
});
