import { ThreadCalls } from '@/components/calls/overlay';
import { directorySnapshot } from '@/client/workspaces';
import { SemanticNavigationController } from '@/components/navigation/semantic-navigation';
import { initializeMobilePlatformEffects } from '@/services/gateway/platform-effects';
import 'react-native-reanimated';

import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useFonts } from 'expo-font';
import { Paths } from 'expo-file-system';
import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { Stack } from 'expo-router/js-stack';

import i18n from '@/locale/i18n';

import { pioneerClient } from '@/client';
import { hydrateOnboarding } from '@/client/onboarding';
import type { GatewayConnectionState, GatewayEndpoint } from '@/client';
import { useGateway } from '@/hooks/use-gateway';
import { useGatewaySession } from '@/hooks/use-gateway-session';
import { useThreadTreeController } from '@/hooks/use-thread-tree';
import { useWorkspace } from '@/hooks/use-workspace';
import { useScreen } from '@/hooks/use-screen';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import GatewaySwitcherSheet from '@/components/overlays/gateway';
import WorkspaceSwitcherSheet from '@/components/overlays/workspace';
import ComposerAttachmentMenuSheet from '@/components/overlays/composer-attachments';
import ThreadModeSwitcherSheet from '@/components/overlays/thread-mode';
import ThreadPermissionModeSwitcherSheet from '@/components/overlays/thread-permission';
import { TerminalGatewaySessionNavigation } from '@/components/gateway/session-terminal-navigation';
import { initializeSentry, isSentryEnabled, Sentry } from '@/services/sentry';
import { pioneerQueryClient } from '@/services/query/client';
import { hideAppSplash, preventAppSplashAutoHide } from '@/services/app-splash';
import { useVoiceInputGatewayLifecycle } from '@/services/voice-input/data-source';
import { TaskUserNotificationController } from '@/services/tasks/user-notifications';
import { mobileStartup } from '@/services/telemetry/mobile-startup';
import { usePathname } from 'expo-router';
import { useWorkspaceStore } from '@/stores/workspace';
import { useThreadTreeStore } from '@/stores/thread-tree';
import { useGatewayStore } from '@/stores/gateway';
import { useStartupTreeApplied } from '@/services/telemetry/mobile-startup-tree';
import {
    mobileStartupReadinessOutcome,
    sameStartupScope,
} from '@/services/telemetry/mobile-startup-readiness';
import { useAuthorizationCapabilitySnapshot } from '@/hooks/use-administration-capabilities';

export const unstable_settings = {
    initialRouteName: '(tabs)',
};

preventAppSplashAutoHide();
mobileStartup.begin('fonts.load');

initializeSentry();

const normalizeStartupError = (error: unknown): Error => {
    if (error instanceof Error) {
        return error;
    }

    return new Error(i18n.t('common:startupFailed'));
};

const RootLayout = () => {
    const bootstrapStartedRef = useRef(false);

    const [startupReady, setStartupReady] = useState(false);
    const [startupError, setStartupError] = useState<Error | null>(null);

    const [fontsLoaded, fontsError] = useFonts({
        InterRegular: require('../../assets/fonts/Inter-Regular.ttf'),
        InterMedium: require('../../assets/fonts/Inter-Medium.ttf'),
        InterSemibold: require('../../assets/fonts/Inter-SemiBold.ttf'),
        InterBold: require('../../assets/fonts/Inter-Bold.ttf'),
        InterExtraBold: require('../../assets/fonts/Inter-ExtraBold.ttf'),
        InterBlack: require('../../assets/fonts/Inter-Black.ttf'),
    });

    useEffect(() => {
        if (bootstrapStartedRef.current) {
            return;
        }

        bootstrapStartedRef.current = true;

        const bootstrap = async () => {
            mobileStartup.begin('client.initialize');
            try {
                pioneerClient.initialize({
                    appDataDir: decodeURIComponent(Paths.cache.uri.replace(/^file:\/\//, '')),
                });
                initializeMobilePlatformEffects();
                mobileStartup.succeed('client.initialize');
            } catch (error) {
                mobileStartup.fail('client.initialize');
                throw error;
            }

            mobileStartup.begin('gateway_registry.hydrate');
            try {
                await hydrateOnboarding();
                mobileStartup.succeed('gateway_registry.hydrate');
            } catch (error) {
                mobileStartup.fail('gateway_registry.hydrate');
                throw error;
            }
        };

        void bootstrap()
            .catch((error) => {
                setStartupError(normalizeStartupError(error));
            })
            .finally(() => {
                setStartupReady(true);
            });
    }, []);

    useEffect(() => {
        if (fontsLoaded) {
            mobileStartup.succeed('fonts.load');
        }
        if (fontsError) {
            mobileStartup.fail('fonts.load');
            mobileStartup.completeWithFailure('degraded', hideAppSplash);
            throw fontsError;
        }

        if (startupError) {
            mobileStartup.completeWithFailure('degraded', hideAppSplash);
            throw startupError;
        }
    }, [fontsError, fontsLoaded, startupError]);

    if (!fontsLoaded || !startupReady || fontsError || startupError) {
        return null;
    }

    return (
        <GestureHandlerRootView style={styles.root}>
            <QueryClientProvider client={pioneerQueryClient}>
                <AppSystemBars />
                <KeyboardProvider>
                    <RootContent />
                </KeyboardProvider>
            </QueryClientProvider>
        </GestureHandlerRootView>
    );
};

const AppSystemBars = () => {
    const { rt, theme } = useUnistyles();
    const systemBarStyle = rt.themeName === 'dark' ? 'light' : 'dark';

    useEffect(() => {
        void SystemUI.setBackgroundColorAsync(theme.colors.background);
    }, [theme.colors.background]);

    return (
        <>
            <StatusBar style={systemBarStyle} />
            <NavigationBar style={systemBarStyle} />
        </>
    );
};

const RootContent = () => {
    const { registry, bootstrapped, connectionId, connectionState, sessionRevision } = useGateway();
    useVoiceInputGatewayLifecycle();

    const remotes = registry.remotes ?? [];
    const activeGateway = bootstrapped
        ? (remotes.find((remote) => remote.id === registry.active_gateway_id) ?? null)
        : null;

    if (!bootstrapped) {
        return null;
    }

    return (
        <>
            {activeGateway ? (
                <>
                    <GatewaySessionController
                        activeGateway={activeGateway}
                        sessionRevision={sessionRevision}
                    />
                    <WorkspaceBootstrapController
                        activeGateway={activeGateway}
                        connectionId={connectionId}
                        connectionState={connectionState}
                    />
                </>
            ) : null}
            <ThreadTreeController />
            <AuthorizationProjectionController />
            <RootStack />
            <ThreadCalls />
            <SemanticNavigationController />
            <MobileStartupReadinessController hasActiveGateway={activeGateway !== null} />
            <TaskUserNotificationController />
            <TerminalGatewaySessionNavigation />
        </>
    );
};

/**
 * Keeps the authenticated principal and active-workspace authorization
 * projection warm independently of whichever screen happens to be mounted.
 * The hook waits for workspace bootstrap, so this remains background work and
 * never extends the splash/readiness boundary.
 */
const AuthorizationProjectionController = () => {
    useAuthorizationCapabilitySnapshot();
    return null;
};

// RootContent mounts this only after fonts, native initialization and the local
// gateway registry are ready. Network state must never hold the switcher behind splash.
const MobileStartupReadinessController = ({ hasActiveGateway }: { hasActiveGateway: boolean }) => {
    useEffect(() => {
        mobileStartup.revealAfterShellFrame(hideAppSplash);
    }, []);
    const finalized = useSyncExternalStore(mobileStartup.subscribe, mobileStartup.isFinalized);
    return finalized ? null : <OperationalStartupObserver hasActiveGateway={hasActiveGateway} />;
};

const OperationalStartupObserver = ({ hasActiveGateway }: { hasActiveGateway: boolean }) => {
    const path = usePathname();
    const gateway = useGatewayStore((state) => state);
    const workspace = useWorkspaceStore((state) => state);
    const tree = useThreadTreeStore((state) => state);
    const initial = useRef({
        gatewayId: gateway.registry.active_gateway_id,
        connectionId: gateway.sessionConnectionGeneration,
        workspaceId: workspace.activeWorkspaceId,
    });
    const scope = useMemo(
        () => ({
            gatewayId: gateway.registry.active_gateway_id ?? null,
            connectionId: gateway.sessionConnectionGeneration,
            workspaceId: workspace.activeWorkspaceId,
        }),
        [
            gateway.registry.active_gateway_id,
            gateway.sessionConnectionGeneration,
            workspace.activeWorkspaceId,
        ],
    );
    const treePublication = directorySnapshot(scope.workspaceId);
    const applied = useStartupTreeApplied(scope);
    const outcome = mobileStartupReadinessOutcome({
        registryBootstrapped: true,
        hasActiveGateway,
        authenticationRequired:
            gateway.sessionTerminalReason !== null &&
            gateway.sessionTerminalReason !== 'secure_storage_failed',
        terminalError:
            gateway.sessionTerminalReason === 'secure_storage_failed' ||
            Boolean(workspace.error && !workspace.loading) ||
            Boolean(applied?.failed && sameStartupScope(scope, applied.scope)),
        connected:
            gateway.connectionState === 'Connected' && gateway.sessionConnectionGeneration !== null,
        scope,
        workspaceBootstrappedConnectionId: workspace.bootstrappedConnectionId,
        workspaceExpectedConnectionId: gateway.connectionId,
        workspaceLoading: workspace.loading,
        treeLoading: tree.loading,
        appliedTreeScope: applied && !applied.failed ? applied.scope : null,
    });
    useEffect(() => {
        const currentGateway = useGatewayStore.getState();
        const currentScope = {
            gatewayId: currentGateway.registry.active_gateway_id ?? null,
            connectionId: currentGateway.sessionConnectionGeneration,
            workspaceId: useWorkspaceStore.getState().activeWorkspaceId,
        };
        if (!sameStartupScope(scope, currentScope)) {
            mobileStartup.complete('cancelled');
            return;
        }
        // A newer receipt may arrive between render and this effect. The
        // existing directory subscription will render its state before finishing.
        if (treePublication !== directorySnapshot(scope.workspaceId)) return;
        const previous = initial.current;
        const changed =
            previous.gatewayId !== scope.gatewayId ||
            (previous.connectionId !== null && previous.connectionId !== scope.connectionId) ||
            (previous.workspaceId !== null && previous.workspaceId !== scope.workspaceId);
        // A direct thread/deep-link launch is outside the initial-tree scenario.
        if (
            (path !== '/' && !path.startsWith('/threads/')) ||
            previous.gatewayId !== scope.gatewayId
        )
            mobileStartup.complete('cancelled');
        else if (outcome === 'authentication_required' || outcome === 'degraded')
            mobileStartup.complete(outcome);
        else if (changed) mobileStartup.complete('cancelled');
        else if (outcome) mobileStartup.complete(outcome);
        initial.current = scope;
    }, [outcome, path, scope, treePublication]);
    return null;
};

const GatewaySessionController = ({
    activeGateway,
    sessionRevision,
}: {
    activeGateway: GatewayEndpoint;
    sessionRevision: number;
}) => {
    useGatewaySession(activeGateway, sessionRevision);
    return null;
};

const WorkspaceBootstrapController = ({
    activeGateway,
    connectionId,
    connectionState,
}: {
    activeGateway: GatewayEndpoint;
    connectionId: number | null;
    connectionState: GatewayConnectionState;
}) => {
    const { bootstrappedConnectionId, bootstrapGatewayWorkspace, loading, error } = useWorkspace();
    useEffect(() => {
        if (
            connectionState !== 'Connected' ||
            connectionId === null ||
            loading ||
            error ||
            bootstrappedConnectionId === connectionId
        )
            return;
        void bootstrapGatewayWorkspace(activeGateway, connectionId).catch(() => {});
    }, [
        activeGateway,
        bootstrappedConnectionId,
        bootstrapGatewayWorkspace,
        connectionId,
        connectionState,
        loading,
        error,
    ]);

    return null;
};

const ThreadTreeController = () => {
    useThreadTreeController();
    return null;
};

const RootStack = () => {
    const { options } = useScreen();

    const threadModalOptions = {
        presentation: 'card' as const,
        animationTypeForReplace: 'pop' as const,
        cardOverlayEnabled: false,
        animation: 'slide_from_bottom' as const,
        headerShown: false,
    };

    return (
        <BottomSheetModalProvider>
            <Stack
                screenOptions={{
                    ...options,
                    headerShown: false,
                }}
            >
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="thread" options={threadModalOptions} />
                <Stack.Screen name="inbox" options={threadModalOptions} />
                <Stack.Screen
                    name="message-revisions"
                    options={{
                        presentation: 'card',
                        animationTypeForReplace: 'pop',
                        cardOverlayEnabled: false,
                        animation: 'slide_from_bottom',
                    }}
                />
                <Stack.Screen
                    name="agents-doc"
                    options={{
                        presentation: 'card',
                        animationTypeForReplace: 'pop',
                        cardOverlayEnabled: false,
                        animation: 'slide_from_bottom',
                    }}
                />
                <Stack.Screen
                    name="source-file"
                    options={{
                        presentation: 'card',
                        animationTypeForReplace: 'pop',
                        cardOverlayEnabled: false,
                        animation: 'slide_from_bottom',
                    }}
                />
                <Stack.Screen
                    name="editor"
                    options={{
                        presentation: 'card',
                        animationTypeForReplace: 'pop',
                        cardOverlayEnabled: false,
                        animation: 'slide_from_bottom',
                    }}
                />
                <Stack.Screen name="model-selector" options={threadModalOptions} />
                <Stack.Screen name="speech-settings" options={threadModalOptions} />
                <Stack.Screen name="execution-target" options={threadModalOptions} />
                <Stack.Screen
                    name="app-view"
                    options={{
                        presentation: 'card',
                        animation: 'slide_from_bottom',
                        cardOverlayEnabled: false,
                        headerShown: true,
                        gestureEnabled: true,
                    }}
                />
                <Stack.Screen name="settings" />
                <Stack.Screen
                    name="activate"
                    options={{
                        presentation: 'card',
                        animationTypeForReplace: 'pop',
                        cardOverlayEnabled: false,
                        animation: 'slide_from_bottom',
                    }}
                />
                <Stack.Screen
                    name="invite"
                    options={{
                        presentation: 'card',
                        animationTypeForReplace: 'pop',
                        cardOverlayEnabled: false,
                        animation: 'slide_from_right',
                    }}
                />
                <Stack.Screen
                    name="composer-capabilities"
                    options={{
                        presentation: 'card',
                        animationTypeForReplace: 'pop',
                        cardOverlayEnabled: false,
                        animation: 'slide_from_bottom',
                    }}
                />
            </Stack>
            <GatewaySwitcherSheet />
            <WorkspaceSwitcherSheet />
            <ComposerAttachmentMenuSheet />
            <ThreadModeSwitcherSheet />
            <ThreadPermissionModeSwitcherSheet />
        </BottomSheetModalProvider>
    );
};

const styles = StyleSheet.create(() => ({
    root: {
        flex: 1,
    },
}));

export default isSentryEnabled ? Sentry.wrap(RootLayout) : RootLayout;
