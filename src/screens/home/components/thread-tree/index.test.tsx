import React from 'react';
import { Platform } from 'react-native';
import { ScrollView } from '@/components/primitives/scrollview';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';

jest.mock('../push-banner', () => ({ PushBanner: () => null }));
const mockReact = React;
const mockNavigateEditor = jest.fn();
const mockOpenSwitcher = jest.fn();
const mockPush = jest.fn();
const mockThreadTreeList = (props: Record<string, unknown>) =>
    mockReact.createElement('ThreadTreeList', props);
const mockCreateButton = (props: Record<string, unknown>) =>
    mockReact.createElement('CreateButton', props);
const mockText = (props: Record<string, unknown>) => mockReact.createElement('Text', props);
let mockReducedMotion = false;
const mockRestFrame = { scale_milli: 1500, offset_x_milli: -250, offset_y_milli: -400 };
let mockActiveGatewayId: string | null = null;
let mockActiveWorkspaceId: string | null = null;
let mockBootstrappedConnectionId: number | null = null;
let mockConnectionId: number | null = null;
let mockConnectionState = 'Idle';
let mockTerminalReason: string | null = null;
let mockRemotes: { id: string; session_ref?: string }[] = [];
let mockCanManageWorkspace = false;
let mockAgentsDocSummary: Record<string, unknown> | null = null;

jest.setMock('expo-router', {
    __esModule: true,
    useRouter: () => ({ push: mockPush }),
});

jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => mockReducedMotion }));
jest.mock('@/client/avatars', () => ({
    useAuthenticatedAvatar: (principal: string | null, revision: string | null, agent: boolean) =>
        agent && revision && principal === `agent:${revision}` ? `file:///${revision}.webp` : null,
}));
jest.mock('@/services/telemetry/thread-opening', () => ({ beginThreadOpening: jest.fn() }));

jest.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('react-native-unistyles', () => ({
    StyleSheet: {
        create: () => ({
            container: {},
            contentContainer: {},
            gatewayCreateContent: {},
            gatewayCreateDescription: {},
            gatewayCreateMessage: {},
            gatewaySetup: {},
            gatewayCreateTitle: {},
            headerContent: {},
            header: {},
            list: {},
        }),
    },
}));

jest.mock('@/components/buttons/base', () => ({ Button: 'Button' }));
jest.mock('@/components/buttons/create', () => ({
    CreateButton: mockCreateButton,
}));
jest.mock('@/components/primitives/box', () => ({
    Box: (props: Record<string, unknown>) => mockReact.createElement('Box', props),
}));
jest.mock('@/components/primitives/hstack', () => ({
    HStack: (props: Record<string, unknown>) => mockReact.createElement('HStack', props),
}));
jest.mock('@/components/primitives/text', () => ({
    Text: mockText,
}));
jest.mock('@/components/primitives/vstack', () => ({
    VStack: (props: Record<string, unknown>) => mockReact.createElement('VStack', props),
}));
jest.mock('@/components/thread-tree/thread-tree-list', () => ({
    ThreadTreeList: mockThreadTreeList,
}));
jest.mock('@/components/typography/title', () => ({
    Title: (props: Record<string, unknown>) => mockReact.createElement('Title', props),
}));
jest.mock('@/hooks/use-thread-tree', () => ({
    useThreadTreeLevel: () => ({
        currentAgentsDocSummary: mockAgentsDocSummary,
        snapshot: {
            workspace_id: 'workspace-1',
            pioneer_avatar: {
                static_revision: 'still',
                animated_revision: 'animated',
                rest_frame: mockRestFrame,
            },
            threads_by_id: { mine: { id: 'mine', name: 'Pioneer', origin_kind: 'pioneer' } },
        },
        runningTaskThreadIds: ['t'],
        runningTaskFolderIds: ['folder'],
        folders: [],
        threads: [],
        loading: false,
        error: null,
    }),
}));
jest.mock('@/hooks/use-administration-capabilities', () => ({
    useAdministrationCapabilities: () => ({
        data: { can_manage_workspace: mockCanManageWorkspace },
    }),
}));
jest.mock('@/hooks/use-editor', () => ({
    useEditor: () => ({ navigate: mockNavigateEditor }),
}));
jest.mock('@/hooks/use-workspace', () => ({
    useWorkspace: () => ({
        activeWorkspaceId: mockActiveWorkspaceId,
        bootstrappedConnectionId: mockBootstrappedConnectionId,
    }),
}));
jest.mock('@/stores/gateway', () => ({
    useGatewayStore: (selector: (state: Record<string, unknown>) => unknown) =>
        selector({
            registry: {
                active_gateway_id: mockActiveGatewayId,
                remotes: mockRemotes,
            },
            connectionId: mockConnectionId,
            connectionState: mockConnectionState,
            sessionTerminalReason: mockTerminalReason,
            setGatewaySwitcherOpen: mockOpenSwitcher,
        }),
}));
jest.mock('../workspace', () => ({
    Workspace: () => mockReact.createElement('Workspace'),
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { ThreadTree } = require('.') as typeof import('.');

describe('ThreadTree', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockReducedMotion = false;
        mockActiveGatewayId = null;
        mockActiveWorkspaceId = null;
        mockBootstrappedConnectionId = null;
        mockConnectionId = null;
        mockConnectionState = 'Idle';
        mockTerminalReason = null;
        mockRemotes = [];
        mockCanManageWorkspace = false;
        mockAgentsDocSummary = null;
    });

    it('shows setup under a soft header before the first gateway is paired', async () => {
        let tree: ReactTestRenderer | null = null;

        await act(async () => {
            tree = renderer.create(<ThreadTree />);
        });

        expect(tree!.root.findAllByType(mockThreadTreeList)).toHaveLength(0);
        const scroll = tree!.root.findByType(ScrollView);
        const markers = tree!.root.findAll((node) => String(node.type) === 'RNSScrollViewMarker');
        if (Platform.OS === 'ios') {
            expect(markers).toHaveLength(1);
            expect(markers[0].props.topScrollEdgeEffect).toBe('soft');
            expect(markers[0].findByType(ScrollView)).toBe(scroll);
        } else {
            expect(markers).toHaveLength(0);
        }

        const createButton = tree!.root.findByType(mockCreateButton);
        expect(createButton.props.accessibilityLabel).toBe('noGatewayAction');
        expect(tree!.root.findByType(mockText).props.children).toBe('noGatewayDescription');

        act(() => {
            createButton.props.onPressHandler();
        });

        expect(mockNavigateEditor).toHaveBeenCalledWith({ type: 'gateway__create' });
    });

    it('lets a paired phone select a saved Gateway after an interrupted first connection', async () => {
        mockRemotes = [{ id: 'saved', session_ref: 'ref' }];
        let tree!: ReactTestRenderer;
        await act(async () => {
            tree = renderer.create(<ThreadTree />);
        });
        const select = tree.root.findByProps({ title: 'manageButton' });
        act(() => select.props.onPress());
        expect(mockOpenSwitcher).toHaveBeenCalledWith(true);
        expect(mockNavigateEditor).not.toHaveBeenCalled();
        await act(async () => tree.unmount());
    });

    it('does not flash thread or workspace content while the Gateway is connecting', async () => {
        mockActiveGatewayId = 'remote-1';
        mockRemotes = [{ id: 'remote-1' }];
        mockConnectionState = 'Connecting';
        let tree: ReactTestRenderer | null = null;

        await act(async () => {
            tree = renderer.create(<ThreadTree />);
        });

        expect(tree!.root.findByType(mockThreadTreeList).props).toMatchObject({
            folders: [],
            header: null,
            hideEmptyState: true,
            threads: [],
            loading: false,
            showAgentsDoc: false,
        });
        expect(tree!.root.findAllByType(mockCreateButton)).toHaveLength(0);
    });

    it('shows the workspace and thread content only after workspace bootstrap', async () => {
        mockActiveGatewayId = 'remote-1';
        mockRemotes = [{ id: 'remote-1' }];
        mockConnectionId = 7;
        mockConnectionState = 'Connected';
        mockActiveWorkspaceId = 'workspace-1';
        mockBootstrappedConnectionId = 7;
        let tree: ReactTestRenderer | null = null;

        await act(async () => {
            tree = renderer.create(<ThreadTree />);
        });

        const list = tree!.root.findByType(mockThreadTreeList);
        expect(list.props.runningTaskThreadIds).toEqual(['t']);
        expect(list.props.runningTaskFolderIds).toEqual(['folder']);
        expect(list.props.header).not.toBeNull();
        expect(list.props.preserveScrollPosition).toBe(true);
        expect(list.props.hideEmptyState).toBe(false);
        act(() => list.props.onThreadPress(list.props.pioneer.thread));
        expect(mockPush).toHaveBeenCalledTimes(1);
        expect(mockPush).toHaveBeenCalledWith({
            pathname: '/thread/[threadId]',
            params: { threadId: 'mine' },
        });
        expect(tree!.root.findAllByType(mockCreateButton)).toHaveLength(0);
    });

    it('uses the animated Pioneer image on Home and the same framing with reduced motion', () => {
        mockActiveGatewayId = 'remote-1';
        mockRemotes = [{ id: 'remote-1' }];
        mockConnectionId = 7;
        mockConnectionState = 'Connected';
        mockActiveWorkspaceId = 'workspace-1';
        mockBootstrappedConnectionId = 7;
        let tree: ReactTestRenderer;
        act(() => {
            tree = renderer.create(<ThreadTree />);
        });
        const shortcut = () => tree.root.findByType(mockThreadTreeList).props.pioneer;
        expect(shortcut()).toMatchObject({ icon: 'file:///animated.webp', frame: mockRestFrame });
        mockReducedMotion = true;
        act(() => tree.update(<ThreadTree />));
        expect(shortcut()).toMatchObject({ icon: 'file:///still.webp', frame: mockRestFrame });
        act(() => tree.unmount());
    });

    it('only exposes workspace AGENTS.md to workspace managers', async () => {
        mockActiveGatewayId = 'remote-1';
        mockRemotes = [{ id: 'remote-1' }];
        mockConnectionId = 7;
        mockConnectionState = 'Connected';
        mockActiveWorkspaceId = 'workspace-1';
        mockBootstrappedConnectionId = 7;
        mockAgentsDocSummary = { workspace_id: 'workspace-1' };

        let memberTree: ReactTestRenderer | null = null;
        await act(async () => {
            memberTree = renderer.create(<ThreadTree />);
        });
        expect(memberTree!.root.findByType(mockThreadTreeList).props).toMatchObject({
            onAgentsDocPress: undefined,
            showAgentsDoc: false,
        });

        mockCanManageWorkspace = true;
        let managerTree: ReactTestRenderer | null = null;
        await act(async () => {
            managerTree = renderer.create(<ThreadTree />);
        });
        expect(managerTree!.root.findByType(mockThreadTreeList).props.showAgentsDoc).toBe(true);
        expect(managerTree!.root.findByType(mockThreadTreeList).props.onAgentsDocPress).toEqual(
            expect.any(Function),
        );
    });

    it('renders authentication recovery on Home for the active gateway', async () => {
        mockActiveGatewayId = 'remote-1';
        mockRemotes = [{ id: 'remote-1' }];
        mockTerminalReason = 'authentication_required';
        let tree: ReactTestRenderer | null = null;

        await act(async () => {
            tree = renderer.create(<ThreadTree />);
        });

        expect(tree!.root.findAllByType(mockThreadTreeList)).toHaveLength(0);

        const messages = tree!.root.findAllByType(mockText).map((node) => node.props.children);
        expect(messages).toEqual([
            'terminal.authentication_required.title',
            'terminal.authentication_required.description',
        ]);

        const createButton = tree!.root.findByType(mockCreateButton);
        expect(createButton.props.accessibilityLabel).toBe('terminal.activateAction');

        act(() => {
            createButton.props.onPressHandler();
        });

        expect(mockNavigateEditor).toHaveBeenCalledWith({
            type: 'gateway__authenticate',
            payload: { gatewayId: 'remote-1' },
        });
    });
});
