import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { WorkflowDraftScope, workflowFormDraft, pruneWorkflowForms } from './workflow-form-drafts';
import { PendingRequestCard } from './cli-runtime-pending-requests';
import type { TimelinePendingRequest } from '@/services/threads/conversation/timeline';
import { dispatchApprovalAction } from '@/client/approval-actions';

const fields = [
    { id: 'A', question: 'First?', description: 'Read issues', is_secret: true },
    { id: 'B', question: 'Second?', description: 'Write issues', is_secret: true },
];
const mockAction = {
    request_generation: 7,
    generation: 1,
    can_respond: true,
    state: { kind: 'idle' },
};
jest.mock('@/client/approval-actions', () => ({
    dispatchApprovalAction: jest.fn(() => ({ outcome: 'changed' })),
    useApprovalAction: () => mockAction,
}));
jest.mock('@/client', () => ({
    pioneerClient: {
        pendingRequestPresentation: ({ request }: { request: { kind: string } }) => ({
            presentation: {
                title: 'Approve?',
                details: [],
                message: 'Move issues',
                user_input_questions: request.kind === 'user_input' ? fields : [],
                actions: ['cancel_turn', 'deny', 'allow_for_turn', 'allow'].map((kind) => ({
                    kind,
                    resolution: { resolution: kind },
                })),
            },
        }),
    },
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('react-native-unistyles', () => {
    const theme = {
        colors: { neutral: {} },
        space: (value: number) => value * 4,
        radius: {},
        fontSize: { xs: {}, sm: {}, default: {} },
        fontWeight: { medium: {}, semibold: {}, bold: {} },
    };
    return {
        StyleSheet: { create: (factory: (t: typeof theme) => unknown) => factory(theme) },
        useUnistyles: () => ({ theme }),
    };
});
jest.mock('@/components/primitives/box', () => ({ Box: 'Box' }));
jest.mock('@/components/primitives/input', () => ({ Input: 'Input' }));
jest.mock('@/components/primitives/pressable', () => ({ Pressable: 'Pressable' }));
jest.mock('@/components/primitives/text', () => ({ Text: 'Text' }));
jest.mock('@/components/primitives/hstack', () => ({ HStack: 'HStack' }));
jest.mock('@/components/primitives/vstack', () => ({ VStack: 'VStack' }));

let tree: ReactTestRenderer | undefined;
const render = (kind = 'user_input') => {
    const entry = {
        request: { kind, request_id: 'req', origin: { origin: 'native_permission_gate' } },
    } as TimelinePendingRequest;
    const element = <PendingRequestCard threadId="parent" entry={entry} canRespond />;
    act(() => {
        if (tree) tree.update(element);
        else tree = create(element);
    });
};
const press = (label: string) =>
    act(() => {
        tree!.root.findByProps({ children: label }).parent!.props.onPress();
    });
const field = () => tree!.root.findByProps({ secureTextEntry: true });
const typeValue = (value: string) => act(() => field().props.onChangeText(value));
beforeEach(() => {
    mockAction.request_generation = 7;
    mockAction.state.kind = 'idle';
    mockAction.can_respond = true;
    jest.clearAllMocks();
});
afterEach(() => {
    act(() => tree?.unmount());
    tree = undefined;
});
describe('timeline questionnaire', () => {
    it('isolates saved answers by session, thread, run and question and forgets resolved forms', () => {
        const request = (runId: string) =>
            ({
                workspace_id: 'workspace',
                request_id: 'question',
                origin: { origin: 'cli_runtime', runtime_id: '__workflow__' },
                payload: { source: 'cli_runtime', request: { payload: { runId } } },
            }) as TimelinePendingRequest['request'];
        const field = { id: 'a', control: 'input' as const, question: 'Name?' };
        const read = (scope = 'u', thread = 't', run = 'r', question = field) =>
            workflowFormDraft(scope, thread, request(run), [question])!;
        read().save({ activeId: 'a', values: { a: 'Draft' } });
        expect(read('different').initial.values).toEqual({});
        expect(read('u', 'other').initial.values).toEqual({});
        expect(read('u', 't', 'different').initial.values).toEqual({});
        expect(read('u', 't', 'r', { ...field, question: 'New?' }).initial.values).toEqual({});
        pruneWorkflowForms('u', 'other', []);
        expect(read().initial.values).toEqual({ a: 'Draft' });
        pruneWorkflowForms('u', 't', []);
        expect(read().initial.values).toEqual({});
    });
    it('appends a sibling to the open workflow and preserves multiline drafts by suspension', () => {
        const notes = { id: 'notes', control: 'textarea', question: 'What else?' };
        const title = { id: 'title', control: 'input', question: 'Title?' };
        const open = (generation: number, questions: (typeof notes)[]) => {
            mockAction.request_generation = generation;
            const entry = {
                request: {
                    kind: 'user_input',
                    request_id: 'card',
                    origin: { origin: 'cli_runtime', runtime_id: '__workflow__' },
                    payload: {
                        source: 'cli_runtime',
                        request: { kind: 'user_input', payload: { runId: 'run', questions } },
                    },
                },
            } as TimelinePendingRequest;
            const element = (
                <WorkflowDraftScope.Provider value="session">
                    <PendingRequestCard threadId="parent" entry={entry} canRespond />
                </WorkflowDraftScope.Provider>
            );
            act(() => {
                if (tree) tree.update(element);
                else tree = create(element);
            });
        };
        const input = () => tree!.root.findByProps({ secureTextEntry: false });
        open(7, [notes]);
        expect(input().props.multiline).toBe(true);
        expect(input().props.submitBehavior).toBe('newline');
        act(() => input().props.onChangeText('one\ntwo'));
        open(8, [notes, title]);
        expect(input().props.value).toBe('one\ntwo');
        press('next');
        expect(input().props.multiline).toBe(false);
        act(() => input().props.onChangeText('demo'));
        act(() => tree?.unmount());
        tree = undefined;
        open(8, [notes, title]);
        expect(input().props.value).toBe('demo');
        press('back');
        expect(input().props.value).toBe('one\ntwo');
        expect(dispatchApprovalAction).not.toHaveBeenCalled();
        press('submit');
        expect(dispatchApprovalAction).toHaveBeenCalledWith({
            kind: 'respond',
            request_id: 'card',
            thread_id: 'parent',
            request_generation: 8,
            resolution: {
                resolution: 'answered',
                response: { suspensionId: 'notes', decision: 'answer', text: 'one\ntwo' },
            },
        });
        open(9, [title]);
        expect(input().props.value).toBe('demo');
    });
    it('keeps both credentials private until the last step and submits in the visible ancestor', () => {
        render();
        expect(field().props.style[0]).toMatchObject({ fontSize: 14, height: 44, lineHeight: 24 });
        expect(tree!.root.findByProps({ children: 'First?' }).props.style).toMatchObject({
            fontSize: 16,
            lineHeight: 28,
        });
        press('next');
        expect(tree!.root.findByProps({ accessibilityRole: 'alert' }).props.children).toBe(
            'required',
        );
        typeValue(' first ');
        press('next');
        const buttons = tree!.root.findAllByProps({ accessibilityRole: 'button' });
        expect(buttons.map((b) => (b.props.style[0] ?? b.props.style).height)).toEqual([
            44, 36, 36,
        ]);
        expect(buttons[0].parent!.props.style.gap).toBe(12);
        expect(buttons[1].parent!.props.style[0].gap).toBe(0);
        typeValue('second');
        press('back');
        expect(field().props.value).toBe(' first ');
        press('next');
        expect(dispatchApprovalAction).not.toHaveBeenCalled();
        press('save');
        expect(dispatchApprovalAction).toHaveBeenCalledWith({
            kind: 'respond',
            request_id: 'req',
            thread_id: 'parent',
            request_generation: 7,
            resolution: { resolution: 'save_secrets', values: { A: ' first ', B: 'second' } },
        });
        mockAction.state.kind = 'pending';
        render();
        expect(field().props.editable).toBe(false);
        expect(
            tree!.root
                .findAllByProps({ accessibilityRole: 'button' })
                .every((b) => b.props.disabled),
        ).toBe(true);
        mockAction.state.kind = 'failed';
        render();
        expect(tree!.root.findByProps({ accessibilityRole: 'alert' }).props.children).toBe(
            'save_error',
        );
        press('retry');
        expect(dispatchApprovalAction).toHaveBeenCalledTimes(2);
    });
    it('shows a single prompt with no counter or back button and preserves the original key', () => {
        const second = fields.pop()!;
        try {
            render();
            expect(tree!.root.findAllByProps({ children: 'progress' })).toHaveLength(0);
            expect(tree!.root.findAllByProps({ children: 'back' })).toHaveLength(0);
            expect(tree!.root.findByProps({ children: 'Read issues' }).props.style).toMatchObject({
                fontSize: 14,
                lineHeight: 20,
            });
            expect(field().props.placeholder).toBe('placeholder');
            typeValue('  ');
            press('save');
            expect(dispatchApprovalAction).not.toHaveBeenCalled();
            typeValue('value');
            press('save');
            expect(dispatchApprovalAction).toHaveBeenCalledWith(
                expect.objectContaining({
                    resolution: { resolution: 'save_secrets', values: { A: 'value' } },
                }),
            );
        } finally {
            fields.push(second);
        }
    });
    it('drops drafts when the request is replaced and denies without values on cancel', () => {
        render();
        typeValue('previous');
        mockAction.request_generation++;
        render();
        expect(field().props.value).toBe('');
        press('cancel');
        expect(dispatchApprovalAction).toHaveBeenCalledWith(
            expect.objectContaining({ request_generation: 8, resolution: { resolution: 'deny' } }),
        );
    });
    it('resets every draft when response access is revoked', () => {
        render();
        typeValue('private');
        press('next');
        typeValue('another');
        mockAction.can_respond = false;
        render();
        expect(tree!.root.findAllByProps({ accessibilityRole: 'button' })).toHaveLength(0);
        expect(field().props.editable).toBe(false);
        mockAction.can_respond = true;
        render();
        expect(field().props.value).toBe('');
        expect(dispatchApprovalAction).not.toHaveBeenCalled();
    });
    it('requires a selection and explicit submit even for one question', () => {
        render('permission_approval');
        press('submit');
        expect(tree!.root.findByProps({ accessibilityRole: 'alert' }).props.children).toBe(
            'select',
        );
        press('allow_turn');
        expect(dispatchApprovalAction).not.toHaveBeenCalled();
        const radios = tree!.root.findAllByProps({ accessibilityRole: 'radio' });
        expect(radios[1].props.accessibilityState.checked).toBe(true);
        expect(radios[1].props.style[0]).toMatchObject({
            minHeight: 46,
            paddingHorizontal: 12,
            paddingVertical: 10,
        });
        press('submit');
        expect(dispatchApprovalAction).toHaveBeenCalledWith(
            expect.objectContaining({ resolution: { resolution: 'allow_for_turn' } }),
        );
    });
});
