import React from 'react';
import { describe, expect, it, jest } from '@jest/globals';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import type { Command } from '@/client/generated/client_intent';
import type { Reply } from '@/client/generated/gateway_links_publication';
import LinkedGateways from './index';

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
            global: { can_manage_gateway_settings: true },
        },
    }),
}));
jest.mock('expo-router', () => ({ useNavigation: () => ({ setOptions: jest.fn() }) }));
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
    Copy: 'Copy',
}));
jest.mock('@gorhom/bottom-sheet', () => ({
    BottomSheetModal: 'Sheet',
    BottomSheetScrollView: 'SheetScroll',
    BottomSheetTextInput: 'SheetInput',
}));
jest.mock('@/components/buttons/base', () => ({ Button: 'Button' }));
jest.mock('@/components/buttons/back', () => ({ BackButton: 'BackButton' }));
jest.mock('@/components/buttons/create', () => ({ CreateButton: 'CreateButton' }));
jest.mock('@/components/forms/input', () => ({ Input: 'Input' }));
jest.mock('@/components/overlays/components/backdrop', () => ({ Backdrop: 'Backdrop' }));
jest.mock('@/components/overlays/components/handle', () => ({ Handle: 'Handle' }));
jest.mock('@/components/feedback/spinner', () => 'Spinner');
jest.mock('@/components/primitives/pressable', () => ({ Pressable: 'Pressable' }));
jest.mock('@/components/primitives/scrollview', () => ({ ScrollView: 'ScrollView' }));
jest.mock('@/components/primitives/text', () => ({ Text: 'Text' }));

describe('Gateway linking sheet', () => {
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
