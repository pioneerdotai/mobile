import React from 'react';
import { Platform, ScrollView } from 'react-native';
import { describe, expect, it, jest } from '@jest/globals';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import type { Command } from '@/client/generated/client_intent';
import { ResourceAccess, useAccess } from './access';
import type { Link, Reply } from '@/client/generated/gateway_links_publication';
import LinkedGateways from './index';

let mockCanManage = true;
const mockSend = jest.fn((_command: Command, _done: (reply: Reply) => void) => {});
const mockSheet = { present: jest.fn(), dismiss: jest.fn() };
jest.mock('./use-links', () => ({
    useLinks: () => ({
        overview: { local: { id: 'a', name: 'Mac', os: 'macos' }, links: [], ssh_keys: [] },
        saved: [],
        send: mockSend,
        reset: jest.fn(),
        setError: jest.fn(),
    }),
}));
jest.mock('@/stores/gateway', () => ({ useGatewayStore: () => 'a' }));
jest.mock('@/hooks/use-administration-capabilities', () => ({
    useAdministrationCapabilities: () => ({
        capabilitySnapshot: {
            principal_id: 'admin',
            global: { can_manage_gateway_settings: mockCanManage },
        },
    }),
}));
jest.mock('expo-router', () => ({ useNavigation: () => ({ setOptions: jest.fn() }) }));
jest.mock('expo-router/react-navigation', () => ({ usePreventRemove: jest.fn() }));
jest.mock('expo-clipboard', () => ({}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('react-native-unistyles', () => ({
    useUnistyles: () => ({
        theme: { space: (i: number) => i * 4, colors: { neutral: {}, lime: {} } },
        rt: { insets: { top: 0 } },
    }),
}));
jest.mock('./styles', () => ({ styles: {} }));
jest.mock('lucide-react-native', () => ({
    Laptop: 'Laptop',
    Server: 'Server',
    Link2: 'Link2',
    Check: 'Check',
    ChevronRight: 'ChevronRight',
    Copy: 'Copy',
}));
jest.mock('@gorhom/bottom-sheet', () => ({
    BottomSheetModal: 'Sheet',
    BottomSheetScrollView: 'SheetScroll',
    BottomSheetTextInput: 'SheetInput',
}));
jest.mock('@/components/buttons/base', () => ({ Button: 'Button' }));
jest.mock('@/components/buttons/secondary', () => ({ SecondaryButton: 'SecondaryButton' }));
jest.mock('@/components/buttons/back', () => ({ BackButton: 'BackButton' }));
jest.mock('@/components/buttons/create', () => ({ CreateButton: 'CreateButton' }));
jest.mock('@/components/forms/input', () => ({ Input: 'Input' }));
jest.mock('@/components/overlays/components/backdrop', () => ({ Backdrop: 'Backdrop' }));
jest.mock('@/components/overlays/components/handle', () => ({ Handle: 'Handle' }));
jest.mock('@/components/feedback/spinner', () => 'Spinner');
jest.mock('@/components/primitives/pressable', () => ({ Pressable: 'Pressable' }));
jest.mock('@/components/primitives/text', () => ({ Text: 'Text' }));

describe('Gateway linking sheet', () => {
    it('configures the scroll view even when access arrives after the screen mounts', () => {
        let root!: ReactTestRenderer;
        mockCanManage = false;
        try {
            act(() => {
                root = renderer.create(<LinkedGateways />);
            });
            expect(root.root.findAllByType(ScrollView)).toHaveLength(0);
            mockCanManage = true;
            act(() => root.update(<LinkedGateways />));
            const scroll = root.root.findByType(ScrollView);
            const markers = root.root.findAll(
                (node) => String(node.type) === 'RNSScrollViewMarker',
            );
            if (Platform.OS === 'ios') {
                expect(markers).toHaveLength(1);
                expect(markers[0].props.topScrollEdgeEffect).toBe('soft');
                expect(markers[0].findByType(ScrollView)).toBe(scroll);
            } else {
                expect(markers).toHaveLength(0);
            }
        } finally {
            mockCanManage = true;
            act(() => root?.unmount());
        }
    });

    it('opens on the first tap, requires confirmation and clears the invitation on dismissal', () => {
        let root!: ReactTestRenderer;
        act(() => {
            root = renderer.create(<LinkedGateways />, {
                createNodeMock: (element) => (element.type === 'Sheet' ? mockSheet : null),
            });
        });
        const press = (key: string) =>
            act(() => {
                root.root.findByProps({ title: 'links.' + key }).props.onPress();
            });
        const peer = { id: 'b', name: 'Server', os: 'linux' };
        const route = { address: 'https://test.invalid/', ssh: null };
        const code = 'ABCD-EFGH-JKLM';
        expect(mockSheet.dismiss).not.toHaveBeenCalled();
        expect(mockSheet.present).not.toHaveBeenCalled();
        press('link');
        expect(mockSheet.present).toHaveBeenCalledTimes(1);
        const field = (key: string) =>
            root.root.findByProps({ label: 'links.' + key, inputComponent: 'SheetInput' }).props;
        act(() => {
            field('enter').onChangeText('pioneer://link/#' + code + '/' + route.address);
        });
        expect(field('code').value).toBe(code);
        press('next');
        expect(mockSend.mock.calls[0][0]).toEqual({ action: 'preview', route, code });
        act(() => mockSend.mock.calls[0][1]({ kind: 'preview', peer }));
        expect(mockSend).toHaveBeenCalledTimes(1);
        press('pair');
        expect(mockSend.mock.calls[1][0]).toEqual({
            action: 'pair',
            route,
            code,
            peer_id: peer.id,
        });
        act(() =>
            mockSend.mock.calls[1][1]({
                kind: 'overview',
                overview: { local: peer, links: [], ssh_keys: [] },
            }),
        );
        press('done');
        expect(mockSheet.dismiss).toHaveBeenCalledTimes(1);
        act(() => {
            root.root.findByProps({ stackBehavior: 'push' }).props.onDismiss();
        });
        press('link');
        expect(mockSheet.present).toHaveBeenCalledTimes(2);
        expect(field('enter').value).toBe('');
        expect(field('code').value).toBe('');
        act(() => root.unmount());
    });
});

describe('Linked workspace access', () => {
    it('keeps publications and remote assignments on one screen and reports the last confirmed removal', () => {
        const link = { peer: { name: 'Server' }, revision: 'paired' } as Link;
        const state = React.createRef<ReturnType<typeof useAccess>>();
        const send = jest.fn((_command: Command, _done?: (reply: Reply) => void) => {});
        const remote = { id: 'peer-id', name: 'Builds' };
        const navigate = jest.fn();
        function AccessPage({ publish = false }: { publish?: boolean }) {
            const access = useAccess(link, send, false);
            React.useImperativeHandle(state, () => access);
            return (
                <ResourceAccess
                    state={access}
                    local="Local"
                    screen={publish ? 'publish' : 'home'}
                    navigate={navigate}
                    label={(key, args) =>
                        args?.total ? key + ' ' + args.selected + '/' + args.total : key
                    }
                />
            );
        }
        let root!: ReactTestRenderer;
        act(() => {
            root = renderer.create(<AccessPage />);
        });
        act(() => state.current!.reload());
        const access = {
            local: [{ id: 'own', name: 'Me' }],
            remote: [remote],
            grants: [{ workspace: 'own', remote: null, id: 'grant' }],
            problem: null,
        };
        act(() => send.mock.calls[0][1]!({ kind: 'access', access }));
        const text = () => JSON.stringify(root.toJSON());
        expect(text()).toContain('access_count 1/1');
        expect(text()).toContain('access_count 0/1');
        const rows = root.root.findAllByProps({ accessibilityRole: 'button' });
        expect(rows).toHaveLength(2);
        act(() => rows[1].props.onPress());
        expect(navigate).toHaveBeenCalledWith(remote);
        act(() => rows[0].props.onPress());
        expect(navigate).toHaveBeenCalledWith('publish');
        act(() => root.update(<AccessPage publish />));
        act(() => root.root.findByProps({ accessibilityRole: 'checkbox' }).props.onPress());
        expect(send.mock.calls[1][0]).toMatchObject({
            action: 'toggle_access',
            remote: null,
            workspace: 'own',
            grant: 'grant',
        });
        expect(text()).toContain('access_selected 0/1');
        expect(text()).not.toContain('access_closed');
        act(() => send.mock.calls[1][1]!({ kind: 'access_changed', grant: null }));
        expect(text()).toContain('access_closed');
        act(() => root.update(<AccessPage />));
        act(() => state.current!.reload());
        act(() =>
            send.mock.calls[2][1]!({
                kind: 'access',
                access: { ...access, remote: [], grants: [], problem: 'incompatible' },
            }),
        );
        expect(text()).toContain('access_upgrade');
        expect(text()).toContain('access_spaces');
        expect(text()).not.toContain('Builds');
        act(() => root.unmount());
    });
    it('shows the entire list, saves immediately and rolls back only the conflicting edit', () => {
        const link = { peer: { name: 'Server' }, revision: 'paired' } as Link;
        const state = React.createRef<ReturnType<typeof useAccess>>();
        const send = jest.fn((_command: Command, _done?: (reply: Reply) => void) => {});
        const remote = { id: 'published', name: 'Team' };
        function AccessPage() {
            const access = useAccess(link, send, false);
            React.useImperativeHandle(state, () => access);
            return (
                <ResourceAccess
                    state={access}
                    local="Local"
                    screen={remote}
                    navigate={() => {}}
                    label={(key) => key}
                />
            );
        }
        let root!: ReactTestRenderer;
        act(() => {
            root = renderer.create(<AccessPage />);
        });
        act(() => state.current!.reload());
        const local = Array.from({ length: 25 }, (_, i) => ({ id: 'ws' + i, name: 'Team ' + i }));
        act(() =>
            send.mock.calls[0][1]!({
                kind: 'access',
                access: { local, remote: [remote], grants: [], problem: null },
            }),
        );
        const boxes = () => root.root.findAllByProps({ accessibilityRole: 'checkbox' });
        const select = (i: number) => act(() => boxes()[i].props.onPress());
        expect(boxes()).toHaveLength(25);
        const label = (key: string, args?: Record<string, string | number>) =>
            `${args?.peer} ${key}`;
        expect(state.current!.navigation(remote, label)).toEqual({
            back: 'home',
            title: 'Server access_to',
        });
        expect(state.current!.navigation('publish', label)).toEqual({
            back: 'home',
            title: 'Server access_for',
        });
        select(24);
        select(2);
        expect(send.mock.calls[1][0]).toEqual({
            action: 'toggle_access',
            revision: 'paired',
            workspace: 'ws24',
            remote: 'published',
            grant: null,
        });
        expect(send.mock.calls).toHaveLength(2);
        expect(boxes()[24].props.accessibilityState.checked).toBe(true);
        expect(boxes()[2].props.accessibilityState.checked).toBe(true);
        act(() => send.mock.calls[1][1]!({ kind: 'failed', problem: 'conflict' }));
        expect(state.current!.failure).toBe('conflict');
        expect(boxes()[24].props.accessibilityState.checked).toBe(false);
        expect(send.mock.calls[2][0]).toMatchObject({ workspace: 'ws2', remote: 'published' });
        act(() => send.mock.calls[2][1]!({ kind: 'access_changed', grant: 'confirmed' }));
        expect(boxes()[2].props.accessibilityState.checked).toBe(true);
        select(2);
        expect(send.mock.calls[3][0]).toMatchObject({ workspace: 'ws2', grant: 'confirmed' });
        act(() => send.mock.calls[3][1]!({ kind: 'failed', problem: 'unreachable' }));
        expect(boxes()[2].props.accessibilityState.checked).toBe(true);
        act(() => root.unmount());
    });
});
