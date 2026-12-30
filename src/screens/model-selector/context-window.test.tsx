import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { router } from 'expo-router';

import { Input } from '@/components/primitives/input';
import { Pressable } from '@/components/primitives/pressable';
import {
    SelectorError,
    SelectorOptionRow,
    SelectorRow,
} from '@/components/thread/composer/selector';
import {
    ModelSelectorContextWindowScreen,
    ModelSelectorHomeScreen,
    ModelSelectorServiceTierScreen,
} from './index';

const mockPicker = jest.fn<() => unknown>();
const mockDispatch = jest.fn();

jest.mock('@shopify/flash-list', () => ({
    FlashList: jest.requireActual<typeof import('react-native')>('react-native').FlatList,
}));
jest.mock('expo-router', () => ({
    router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
}));
jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        i18n: { language: 'en' },
        t: (key: string, args?: { tokens?: number }) => (args ? `${key}:${args.tokens}` : key),
    }),
}));
jest.mock('react-native-unistyles', () => ({
    StyleSheet: { create: () => ({ useVariants: () => {} }) },
    useUnistyles: () => ({ theme: { space: (n: number) => n, colors: { neutral: {} } } }),
}));
jest.mock('lucide-react-native', () => ({ ChevronRight: () => null }));
jest.mock('@/components/feedback/spinner', () => () => null);
jest.mock('@/client', () => ({}));
jest.mock('@/client/composer-model-picker', () => ({
    useComposerModelPicker: () => mockPicker(),
    dispatchComposerModelPicker: (intent: unknown) => mockDispatch(intent),
}));
jest.mock('@/stores/workspace', () => ({ useWorkspaceStore: () => null }));

const identity = { thread_id: 'thread-1', draft_id: 3, generation: 7 };
const picker = {
    identity,
    selected_provider_ready: true,
    selector: { selected_provider: 'openai', selected_model: 'model', models: [] },
    provider_rows: [{ id: 'openai', label: 'OpenAI' }],
    providers_request: { state: { kind: 'ready' } },
    models_request: { state: { kind: 'ready' } },
    reasoning_rows: [{ label: 'High', effort: 'high', selected: true }],
    selected_service_mode: { authority: 'endpoint', id: 'fast' },
    service_rows: [
        { id: 'standard', label: 'Standard', available: true, selected: false },
        { id: 'fast', label: 'Fast', available: true, selected: true },
        { id: 'unavailable', label: 'Unavailable', available: false, selected: false },
    ],
    selected_context_window: null,
    context_rows: [
        { window: null, tokens: 16000, selected: true },
        { window: 128000, tokens: 128000, selected: false },
    ],
};

let tree: ReactTestRenderer;
const rows = () => tree.root.findAllByType(SelectorRow);
const options = () => tree.root.findAllByType(SelectorOptionRow);
const search = (text: string) => act(() => tree.root.findByType(Input).props.onChangeText(text));

beforeEach(() => {
    jest.clearAllMocks();
    mockPicker.mockReturnValue(picker);
    act(() => {
        tree = create(<></>);
    });
});
afterEach(() => {
    act(() => tree.unmount());
});

test('shows service and context as navigation rows alongside provider, model and reasoning', () => {
    act(() => tree.update(<ModelSelectorHomeScreen />));
    expect(rows().map(({ props }) => [props.label, props.value])).toEqual([
        ['modelSelectorProviderLabel', 'OpenAI'],
        ['modelSelectorModelLabel', 'model'],
        ['modelSelectorServiceLabel', 'Fast'],
        ['modelSelectorContextLabel', 'modelSelectorContextAutoShort'],
        ['modelSelectorReasoningLabel', 'High'],
    ]);
    expect(options()).toHaveLength(0);
    act(() => rows()[2].props.onPress());
    expect(router.push).toHaveBeenCalledWith({ pathname: '/model-selector/service-tier' });
    act(() => rows()[3].props.onPress());
    expect(router.push).toHaveBeenCalledWith({ pathname: '/model-selector/context-window' });
    expect(mockDispatch).not.toHaveBeenCalled();
});

test('shows the localized standard tier and the selected token count', () => {
    mockPicker.mockReturnValue({
        ...picker,
        selected_service_mode: null,
        selected_context_window: 128000,
        service_rows: picker.service_rows.map((row) => ({
            ...row,
            selected: row.id === 'standard',
        })),
        context_rows: picker.context_rows.map((row) => ({
            ...row,
            selected: row.window === 128000,
        })),
    });
    act(() => tree.update(<ModelSelectorHomeScreen />));
    expect(rows()[2].props.value).toBe('modelSelectorServiceStandard');
    expect(rows()[3].props.value).toBe('128,000');
});

test('hides unsupported settings independently', () => {
    mockPicker.mockReturnValue({ ...picker, service_rows: [] });
    act(() => tree.update(<ModelSelectorHomeScreen />));
    expect(rows().map((row) => row.props.label)).not.toContain('modelSelectorServiceLabel');
    expect(rows().map((row) => row.props.label)).toContain('modelSelectorContextLabel');
    mockPicker.mockReturnValue({ ...picker, context_rows: [] });
    act(() => tree.update(<ModelSelectorHomeScreen />));
    expect(rows().map((row) => row.props.label)).toContain('modelSelectorServiceLabel');
    expect(rows().map((row) => row.props.label)).not.toContain('modelSelectorContextLabel');
});

test('filters service tiers, marks the current selection and disables unavailable tiers', () => {
    act(() => tree.update(<ModelSelectorServiceTierScreen />));
    expect(options().map((row) => row.props.selected)).toEqual([false, true, false]);
    expect(options()[2].findByType(Pressable).props.disabled).toBe(true);
    expect(options()[0].props.label).toBe('modelSelectorServiceStandard');
    act(() => options()[0].props.onPress());
    expect(mockDispatch).toHaveBeenCalledWith({
        kind: 'select_service_mode',
        identity,
        id: 'standard',
    });
    search(' FAST ');
    expect(options()).toHaveLength(1);
    act(() => options()[0].props.onPress());
    expect(mockDispatch).toHaveBeenLastCalledWith({
        kind: 'select_service_mode',
        identity,
        id: 'fast',
    });
    expect(router.back).toHaveBeenCalledTimes(2);
});

test('filters token counts and sends a number for a manual window and null for Auto', () => {
    act(() => tree.update(<ModelSelectorContextWindowScreen />));
    expect(options().map((row) => [row.props.label, row.props.selected])).toEqual([
        ['modelSelectorContextAuto:16000', true],
        ['modelSelectorContextUpTo:128000', false],
    ]);
    act(() => options()[0].props.onPress());
    expect(mockDispatch).toHaveBeenCalledWith({
        kind: 'select_context_window',
        identity,
        window: null,
    });
    search('128');
    expect(options()).toHaveLength(1);
    act(() => options()[0].props.onPress());
    expect(mockDispatch).toHaveBeenLastCalledWith({
        kind: 'select_context_window',
        identity,
        window: 128000,
    });
    expect(router.back).toHaveBeenCalledTimes(2);
});

test('warns about unavailable saved choices without marking Auto as selected', () => {
    mockPicker.mockReturnValue({
        ...picker,
        selected_context_window: 64000,
        service_rows: picker.service_rows.map((row) => ({
            ...row,
            available: row.id === 'standard',
        })),
        context_rows: [{ window: null, tokens: 16000, selected: false }],
    });
    act(() => tree.update(<ModelSelectorHomeScreen />));
    expect(tree.root.findAllByType(SelectorError).map((row) => row.props.children)).toEqual([
        'modelSelectorServiceInvalid',
        'modelSelectorContextInvalid',
    ]);
    expect(rows()[2].props.selected).toBe(false);
    expect(rows()[3].props.selected).toBe(false);
    act(() => tree.update(<ModelSelectorContextWindowScreen />));
    expect(options()[0].props.selected).toBe(false);
});
