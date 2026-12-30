import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { Platform, Text } from 'react-native';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ExpoRoot, router, usePathname } from 'expo-router';
import { ActionsButton } from '@/components/buttons/actions';
import { BackButton } from '@/components/buttons/back';
import { Container as EditorContainer } from '@/screens/editor/components/container';
import { ScrollView } from '@/components/primitives/scrollview';
import { CloseButton } from '@/components/buttons/close';
import { CollapseButton } from '@/components/buttons/collapse';
import { ThreadCallButton } from '@/components/calls';
import ThreadRoute from '@/routes/thread/[threadId]';
import InboxThreadRoute from '@/routes/inbox/thread/[threadId]';
import ThreadScreen from '@/screens/thread';
import { AppStack } from '@/components/navigation/app-stack';
import EditorLayout from '@/routes/editor/_layout';
import ActivateLayout from '@/routes/activate/_layout';
import TabLayout from '@/routes/(tabs)/_layout';
import HomeStackLayout from '@/routes/(tabs)/(home)/_layout';
import CapabilitiesLayout from '@/routes/composer-capabilities/_layout';
import ExecutionTargetLayout from '@/routes/execution-target/_layout';
import SpeechSettingsLayout from '@/routes/speech-settings/_layout';
import InviteLayout from '@/routes/invite/_layout';
import SettingsLayout from '@/routes/settings/_layout';
import ModelSelectorLayout from '@/routes/model-selector/_layout';
import InboxLayout from '@/routes/inbox/_layout';
import ThreadStackLayout from '@/routes/thread/_layout';
import ChildThreadRoute from '@/routes/thread/child/[threadId]';

jest.mock('react-native-unistyles', () => ({
    StyleSheet: { create: () => ({}) },
    useUnistyles: () => ({
        rt: { insets: { bottom: 0 } },
        theme: {
            appearance: 'dark',
            screenHeaderHeight: () => 90,
            colors: { background: '#0a0a0a', typography: '#fff' },
        },
    }),
}));
jest.mock('expo-linking', () => ({
    ...jest.requireActual<typeof import('expo-linking')>('expo-linking'),
    createURL: (path: string) => 'pioneer-dev://' + path,
    resolveScheme: () => 'pioneer-dev',
    addEventListener: () => ({ remove: () => {} }),
}));
jest.mock('@/services/tasks/inbox-scope', () => ({
    useInboxScope: () => ({ enabled: true, key: 'inbox' }),
}));
jest.mock('@/client/composer-target-picker', () => ({
    ComposerTargetPickerProvider: ({ children }: React.PropsWithChildren) => children,
}));
jest.mock('@/client/composer-model-picker', () => ({
    ComposerModelPickerProvider: ({ children }: React.PropsWithChildren) => children,
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/components/overlays/menu', () => ({ Menu: () => null }));
jest.mock('@/components/buttons/inbox', () => ({ InboxButton: () => null }));
jest.mock('@/components/feedback/spinner', () => () => null);
jest.mock('@/stores/gateway', () => ({
    useGatewayStore: (selector: (state: unknown) => unknown) =>
        selector({ registry: { remotes: [], active_gateway_id: null }, connectionState: 'Idle' }),
}));
jest.mock('@/components/buttons/back', () => ({ BackButton: () => null }));
jest.mock('@/components/primitives/keyboard', () => ({
    KeyboardAvoidingView: 'KeyboardAvoidingView',
}));
jest.mock('@/screens/editor/components/button', () => () => null);
jest.mock('@/components/buttons/close', () => ({ CloseButton: () => null }));
jest.mock('@/components/buttons/collapse', () => ({ CollapseButton: () => null }));

jest.mock('@/client/navigation', () => ({
    navigationSnapshot: () => null,
    dispatchNavigation: jest.fn(),
}));
jest.mock('@/components/buttons/actions', () => ({ ActionsButton: () => null }));
jest.mock('@/components/calls', () => ({
    useCallBanner: () => false,
    ThreadCallButton: () => null,
}));

function MockRoute() {
    return <Text>{usePathname()}</Text>;
}

jest.mock('@/services/telemetry/thread-opening', () => ({
    useThreadOpeningRoute: () => null,
    beginThreadOpening: jest.fn(),
    threadOpening: { navigationKey: jest.fn() },
}));
jest.mock('@/hooks/use-active-thread-snapshot-query', () => ({
    useActiveThreadSnapshotQuery: (id: string) => ({
        data:
            id === 'loading'
                ? undefined
                : {
                      thread_id: id,
                      workspace_id: 'workspace',
                      thread: {
                          id,
                          name: 'Example',
                          origin_kind: id === 'personal' ? 'pioneer' : 'collaborative',
                      },
                  },
    }),
}));
jest.mock('@/screens/thread', () => ({
    __esModule: true,
    default: () => <MockRoute />,
}));

function EditorRoute() {
    const activation = usePathname() === '/activate';
    return (
        <EditorContainer
            title={activation ? 'Gateway' : 'Workspace'}
            handleClose={activation ? null : () => router.back()}
            handleSubmit={() => {}}
        >
            <MockRoute />
        </EditorContainer>
    );
}

// Exercise the real router and native screen components without starting Client or Metro.
const layouts: Record<string, React.ComponentType> = {
    './_layout.tsx': AppStack,
    './editor/_layout.tsx': EditorLayout,
    './editor/index.tsx': EditorRoute,
    './activate/_layout.tsx': ActivateLayout,
    './activate/index.tsx': EditorRoute,
    './(tabs)/_layout.tsx': TabLayout,
    './(tabs)/(home)/_layout.tsx': HomeStackLayout,
    './thread/_layout.tsx': ThreadStackLayout,
    './inbox/_layout.tsx': InboxLayout,
    './model-selector/_layout.tsx': ModelSelectorLayout,
    './composer-capabilities/_layout.tsx': CapabilitiesLayout,
    './execution-target/_layout.tsx': ExecutionTargetLayout,
    './speech-settings/_layout.tsx': SpeechSettingsLayout,
    './invite/_layout.tsx': InviteLayout,
    './settings/_layout.tsx': SettingsLayout,
    './thread/[threadId].tsx': ThreadRoute,
    './thread/child/[threadId].tsx': ChildThreadRoute,
    './inbox/thread/[threadId].tsx': InboxThreadRoute,
};
const files = readdirSync(join(__dirname, '../routes'), { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.tsx'))
    .map((name) => './' + name);
const context = Object.assign(
    (file: string) => ({
        default: layouts[file] ?? MockRoute,
    }),
    {
        keys: () => files,
        resolve: (key: string) => key,
        id: 'test',
    },
);

let tree: ReactTestRenderer;
beforeEach(async () => {
    await act(async () => {
        tree = create(<ExpoRoot context={context} location="/" />);
    });
});
afterEach(async () => {
    await act(async () => tree.unmount());
});

const nativeNodes = (type: string) => tree.root.findAll((node) => String(node.type) === type);
const animations = () => nativeNodes('RNSScreen').map((node) => node.props.stackAnimation);
const currentPath = () =>
    tree.root.findAllByType(MockRoute).at(-1)?.findByType(Text).props.children;

test.each([
    '/thread/new',
    '/message-revisions',
    '/source-file',
    '/agents-doc',
    '/composer-capabilities/apps',
    '/composer-capabilities/plugins',
    '/editor',
    '/activate',
    '/execution-target',
    '/speech-settings',
    '/composer-capabilities/skills',
] as const)('opens %s from below and returns to home', async (path) => {
    const root = animations().length;
    await act(async () => router.push(path));
    expect(animations()[root]).toBe('slide_from_bottom');
    expect(currentPath()).toBe(path);
    await act(async () => router.back());
    expect(currentPath()).toBe('/');
});

test('Home leaves the native title empty before pairing a Gateway', () => {
    const home = nativeNodes('RNSScreenStackHeaderConfig').find((node) => !node.props.hidden);
    expect(
        nativeNodes('RNSScreenStackHeaderSubview').filter((node) => node.props.type === 'right'),
    ).toHaveLength(0);
    expect(home?.props).toMatchObject({
        title: '',
        translucent: true,
        hideShadow: true,
        largeTitleHideShadow: true,
    });
});

test('the editor uses the native header with a right close button, except during required activation', async () => {
    await act(async () => router.push('/editor'));
    const expectEditorHeader = (title: string) => {
        const [transition, screen] = nativeNodes('RNSScreen').slice(-2);
        expect(transition.props.stackAnimation).toBe('slide_from_bottom');
        const headers = transition.findAll(
            (node) => String(node.type) === 'RNSScreenStackHeaderConfig',
        );
        const [inner] = screen.findAll(
            (node) => String(node.type) === 'RNSScreenStackHeaderConfig',
        );
        expect(headers).toHaveLength(2);
        expect(headers.find((node) => node !== inner)?.props.hidden).toBe(true);
        expect(inner.props).toMatchObject({
            hidden: false,
            title,
            titleFontSize: 17,
            titleFontWeight: 'bold',
            titleColor: '#fff',
            hideBackButton: true,
            translucent: true,
        });
        expect(headers.some((node) => node === inner)).toBe(true);
        expect(screen.props.topScrollEdgeEffect).toBe('soft');
        const markers = screen.findAll((node) => String(node.type) === 'RNSScrollViewMarker');
        if (Platform.OS === 'ios') {
            expect(markers).toHaveLength(1);
            expect(markers[0].props.topScrollEdgeEffect).toBe('soft');
            expect(markers[0].findByType(ScrollView)).toBe(screen.findByType(ScrollView));
        } else {
            expect(markers).toHaveLength(0);
        }
    };
    expectEditorHeader('Workspace');
    const right = nativeNodes('RNSScreenStackHeaderSubview').find(
        (node) => node.props.type === 'right',
    )!;
    const close = right.findByType(CloseButton);
    if (Platform.OS === 'ios') {
        expect(right.findAll((node) => String(node.type) === 'RNSScrollToTopGuard')).toHaveLength(
            1,
        );
    }
    await act(async () => close.props.onPressHandler());
    expect(currentPath()).toBe('/');
    await act(async () => router.push('/activate'));
    expectEditorHeader('Gateway');
    expect(tree.root.findAllByType(CloseButton)).toHaveLength(0);
});

test('closing a thread opened in a folder restores the folder and its history', async () => {
    await act(async () => router.push('/threads/folder'));
    const folder = animations();
    await act(async () => router.push('/thread/example'));
    expect(animations()[folder.length]).toBe('slide_from_bottom');
    await act(async () => router.back());
    expect(currentPath()).toBe('/threads/folder');
    await act(async () => router.back());
    expect(currentPath()).toBe('/');
});

test('invitation advances from the right and pops the username step first', async () => {
    const root = animations().length;
    await act(async () => router.push('/invite'));
    expect(animations()[root]).toBe('slide_from_right');
    await act(async () => router.push('/invite/username'));
    expect(animations().at(-1)).toBe('slide_from_right');
    await act(async () => router.back());
    expect(currentPath()).toBe('/invite');
});

test('settings keeps its own back history with the platform transition', async () => {
    await act(async () => router.push('/settings/profile'));
    const profile = animations();
    await act(async () => router.push('/settings/username'));
    expect(animations()).toHaveLength(profile.length + 1);
    await act(async () => router.back());
    expect(currentPath()).toBe('/settings/profile');
});

test('a thread enters from below and its child pops back to the same parent', async () => {
    await act(async () => router.push('/thread/example'));
    expect(animations()).toContain('slide_from_bottom');
    const parent = animations();
    await act(async () => router.push('/thread/child/child'));
    expect(animations()).toEqual([...parent, 'slide_from_right']);
    await act(async () => router.back());
    expect(animations()).toEqual(parent);
    expect(currentPath()).toBe('/thread/example');
    await act(async () => router.back());
    expect(currentPath()).toBe('/');
});

test('child back and parent collapse are guarded against iOS header scroll-to-top', async () => {
    await act(async () => router.push('/thread/example'));
    await act(async () => router.push('/thread/child/child?parentThreadId=example'));

    for (const [Button, path] of [
        [BackButton, '/thread/example'],
        [CollapseButton, '/'],
    ] as const) {
        const left = nativeNodes('RNSScreenStackHeaderSubview')
            .filter((node) => node.props.type === 'left')
            .at(-1)!;
        const button = left.findByType(Button);
        const guards = left.findAll((node) => String(node.type) === 'RNSScrollToTopGuard');
        if (Platform.OS === 'ios') {
            expect(guards).toHaveLength(1);
            expect(guards[0].findByType(Button)).toBe(button);
        } else {
            expect(guards).toHaveLength(0);
        }
        await act(async () => button.props.onPressHandler());
        expect(currentPath()).toBe(path);
    }
});

test('inbox retains its own thread and member history', async () => {
    await act(async () => router.push('/inbox'));
    const inbox = animations();
    expect(inbox).toContain('slide_from_bottom');
    await act(async () => router.push('/inbox/thread/task'));
    await act(async () => router.push('/inbox/members/task'));
    expect(animations()).toEqual([...inbox, 'slide_from_right', 'slide_from_right']);
    await act(async () => router.back());
    expect(currentPath()).toBe('/inbox/thread/task');
    await act(async () => router.back());
    expect(currentPath()).toBe('/inbox');
});

test.each([
    '/model-selector/provider',
    '/model-selector/model',
    '/model-selector/service-tier',
    '/model-selector/context-window',
    '/model-selector/reasoning-effort',
] as const)('pushes %s inside the model selector stack', async (path) => {
    await act(async () => router.push('/model-selector'));
    const selector = animations();
    expect(selector).toContain('slide_from_bottom');
    await act(async () => router.push(path));
    expect(animations()).toEqual([...selector, 'slide_from_right']);
    expect(currentPath()).toBe(path);
    await act(async () => router.back());
    expect(currentPath()).toBe('/model-selector');
});

test.each(['/execution-target/gateway', '/execution-target/workspace'] as const)(
    'pushes %s inside the execution destination stack',
    async (path) => {
        await act(async () => router.push('/execution-target'));
        const selector = animations();
        await act(async () => router.push(path));
        expect(animations()).toEqual([...selector, 'slide_from_right']);
        expect(currentPath()).toBe(path);
        await act(async () => router.back());
        expect(currentPath()).toBe('/execution-target');
    },
);

test('first and repeat visits to settings agree on the top edge across both stacks', async () => {
    await act(async () => router.navigate('/(tabs)/settings'));
    const initial = nativeNodes('RNSScreen').length;
    for (const [path, title] of [
        ['/settings/linked-gateways', 'links.title'],
        ['/settings/members', 'members.eyebrow'],
        ['/settings/linked-gateways', 'links.title'],
    ] as const) {
        await act(async () => router.navigate(path));
        expect(currentPath()).toBe(path);
        const screens = nativeNodes('RNSScreen').slice(initial);
        expect(screens.map((node) => node.props.topScrollEdgeEffect)).toEqual(['soft', 'soft']);
        for (const stack of nativeNodes('RNSScreenStack')) {
            expect(stack.props.nativeContainerBackgroundColor).toBe('#0a0a0a');
        }
        const header = nativeNodes('RNSScreenStackHeaderConfig').find(
            (node) => node.props.title === title,
        );
        expect(header?.props).toMatchObject({
            userInterfaceStyle: 'dark',
            translucent: true,
            backgroundColor: 'transparent',
            largeTitleBackgroundColor: 'transparent',
            hideShadow: true,
            largeTitleHideShadow: true,
        });
        await act(async () => router.back());
        expect(currentPath()).toBe('/settings');
    }
});

test('the thread call and actions share one unadorned slot that clears when empty', async () => {
    await act(async () => router.push('/thread/example'));
    const buttons = () =>
        nativeNodes('RNSScreenStackHeaderSubview').filter((node) =>
            ['left', 'right'].includes(node.props.type),
        );
    expect(buttons().map((node) => node.props.type)).toEqual(['left', 'right']);
    if (Platform.OS === 'ios') {
        for (const button of buttons()) expect(button.props.hidesSharedBackground).toBe(true);
    }
    const right = buttons()[1];
    expect(right.findAllByType(ThreadCallButton)).toHaveLength(1);
    await act(async () => right.findByType(ActionsButton).props.onPressHandler());
    expect(tree.root.findByType(ThreadScreen).props.threadActionsOpen).toBe(true);
    await act(async () => router.setParams({ threadId: 'personal' }));
    expect(buttons().map((node) => node.props.type)).toEqual(['left']);
});

test.each(['/thread/loading', '/thread/personal', '/inbox/thread/personal'] as const)(
    'omits the actions button and sheet for %s',
    async (path) => {
        await act(async () => router.push(path));
        expect(tree.root.findAllByType(ActionsButton)).toHaveLength(0);
        expect(tree.root.findByType(ThreadScreen).props.onThreadActionsClose).toBeUndefined();
    },
);
