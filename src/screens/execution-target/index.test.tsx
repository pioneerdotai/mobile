import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { router } from 'expo-router';

import { ComposerTargetPickerProvider } from '@/client/composer-target-picker';
import type { TargetState } from '@/client/generated/composer_publication';
import { Input } from '@/components/primitives/input';
import { Pressable } from '@/components/primitives/pressable';
import { SelectorOptionRow, SelectorRow } from '@/components/thread/composer/selector';
import { ExecutionGatewayScreen, ExecutionTargetScreen, ExecutionWorkspaceScreen } from './index';

const mockDispatch = jest.fn((_intent: unknown) => ({ outcome: 'changed' }));
const identity = { thread_id: 'thread', draft_id: 7 };
let mockDraft: typeof identity & { targets: TargetState };

jest.mock('@/client/composer', () => ({
    useComposerPublication: () => mockDraft,
    composerSnapshot: () => mockDraft,
    dispatchComposer: (intent: unknown) => mockDispatch(intent),
}));
jest.mock('@/stores/active-thread', () => ({ useActiveThreadStore: () => 'thread' }));
jest.mock('expo-router', () => ({
    router: { canGoBack: () => true, back: jest.fn(), push: jest.fn() },
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('react-native-unistyles', () => ({
    StyleSheet: { create: () => ({ useVariants: () => {} }) },
    useUnistyles: () => ({ theme: { space: (n: number) => n, colors: { neutral: {} } } }),
}));
jest.mock('lucide-react-native', () => ({ ChevronRight: () => null }));
jest.mock('@/components/feedback/spinner', () => () => null);
jest.mock('@shopify/flash-list', () => ({
    FlashList: jest.requireActual<typeof import('react-native')>('react-native').FlatList,
}));

let tree: ReactTestRenderer;
const home = () => tree.root.findAllByType(SelectorRow);
const rows = () => tree.root.findAllByType(SelectorOptionRow);
function render(Screen: React.ComponentType, changes: Partial<TargetState> = {}) {
    mockDraft = { ...mockDraft, targets: { ...mockDraft.targets, ...changes } };
    const element = (
        <ComposerTargetPickerProvider>
            <Screen />
        </ComposerTargetPickerProvider>
    );
    act(() => {
        tree.update(element);
    });
}
const remote = {
    gateway: 'g',
    spaces: [
        { id: 'a', name: 'Alpha' },
        { id: 'b', name: 'Beta' },
    ],
};
const ready = {
    ...remote,
    workspace: 'b',
    executors: [
        {
            name: 'Agent',
            identity: 'agent',
            executor: {
                backend: 'api' as const,
                displayName: 'Agent',
                models: [],
                providerId: 'provider',
            },
        },
    ],
};
const saved = {
    pair: { gatewayId: 'g', publicationId: 'b' },
    gateway_name: 'Office',
    workspace_name: 'Beta',
    executors: ready.executors,
};

beforeEach(() => {
    jest.clearAllMocks();
    mockDraft = {
        ...identity,
        targets: {
            active_name: 'Local',
            active_address: 'local.test',
            active_workspace: 'Home',
            editing: true,
            loading: false,
            failed: false,
            generation: 1,
            executors: [],
            spaces: [],
            gateways: [
                {
                    machine: { id: 'g', name: 'Office', os: 'macOS' },
                    status: 'online',
                    supported: true,
                },
                {
                    machine: { id: 'other', name: 'Office', os: 'Linux' },
                    status: 'offline',
                    supported: false,
                },
            ],
        },
    };
    act(() => {
        tree = create(<></>);
    });
});

afterEach(() => {
    act(() => tree.unmount());
});

test('uses the two selector rows and the searchable gateway list without resetting the draft', () => {
    render(ExecutionTargetScreen);
    expect(home().map((row) => row.props.value)).toEqual(['Local', 'Home']);
    act(() => home()[0].props.onPress());
    expect(router.push).toHaveBeenCalledWith({ pathname: '/execution-target/gateway' });
    render(ExecutionGatewayScreen);
    expect(rows()[0].props.selected).toBe(true);
    act(() => tree.root.findByType(Input).props.onChangeText(' OFFice '));
    expect(rows().map((row) => row.props.detail)).toEqual(['macOS · g', 'Linux · other']);
    expect(rows()[1].findByType(Pressable).props.disabled).toBe(true);
    act(() => rows()[0].props.onPress());
    expect(mockDispatch).toHaveBeenCalledTimes(2);
    expect(mockDispatch).toHaveBeenLastCalledWith({
        kind: 'target',
        ...identity,
        action: { kind: 'gateway', gateway_id: 'g' },
    });
    expect(router.back).toHaveBeenCalledTimes(1);
});

test('waits for workspace validation, then shows the saved names and reopens for another choice', () => {
    render(ExecutionTargetScreen, remote);
    act(() => home()[1].props.onPress());
    expect(router.push).toHaveBeenCalledWith({ pathname: '/execution-target/workspace' });
    render(ExecutionWorkspaceScreen);
    act(() => rows()[1].props.onPress());
    expect(router.back).toHaveBeenCalledTimes(1);
    render(ExecutionTargetScreen, { workspace: 'b', loading: true });
    expect(home()[1].props.loading).toBe(true);
    expect(mockDispatch).toHaveBeenLastCalledWith({
        kind: 'target',
        ...identity,
        action: { kind: 'workspace', publication_id: 'b' },
    });
    render(ExecutionTargetScreen, { ...ready, loading: false });
    expect(mockDispatch).toHaveBeenLastCalledWith({
        kind: 'target',
        ...identity,
        action: { kind: 'save' },
    });
    render(ExecutionTargetScreen, {
        editing: false,
        gateway: null,
        workspace: null,
        spaces: [],
        saved,
    });
    expect(home().map((row) => row.props.value)).toEqual(['Office', 'Beta']);
    act(() => home()[0].props.onPress());
    expect(mockDispatch).toHaveBeenLastCalledWith({
        kind: 'target',
        ...identity,
        action: { kind: 'open' },
    });
});

test('applies the only workspace selected automatically by the client', () => {
    render(ExecutionTargetScreen, { ...remote, loading: true });
    render(ExecutionTargetScreen, { ...ready, spaces: [remote.spaces[1]], loading: false });
    expect(mockDispatch).toHaveBeenLastCalledWith({
        kind: 'target',
        ...identity,
        action: { kind: 'save' },
    });
});

test('keeps a saved pair on open and applies an explicit return to the local gateway', () => {
    render(ExecutionGatewayScreen, { ...ready, saved });
    expect(mockDispatch).toHaveBeenCalledTimes(1);
    act(() => rows()[0].props.onPress());
    expect(mockDispatch).toHaveBeenLastCalledWith({
        kind: 'target',
        ...identity,
        action: { kind: 'gateway', gateway_id: null },
    });
    render(ExecutionTargetScreen, { gateway: null, workspace: null, spaces: [] });
    expect(mockDispatch).toHaveBeenLastCalledWith({
        kind: 'target',
        ...identity,
        action: { kind: 'save' },
    });
});

test.each([{ loading: true }, { failed: true }])(
    'discards an unverified choice on close (%j)',
    (status) => {
        render(ExecutionTargetScreen, { ...ready, ...status });
        act(() => tree.update(<></>));
        expect(mockDispatch).toHaveBeenCalledTimes(2);
        expect(mockDispatch).toHaveBeenLastCalledWith({
            kind: 'target',
            ...identity,
            action: { kind: 'cancel' },
        });
    },
);
