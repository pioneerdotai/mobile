import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { dispatchApprovalAction } from '@/client/approval-actions';
import type { PendingRequest } from '@/client/generated/pending_request';
import {
    workflowMessage,
    matchesWorkflowTarget,
} from '@/services/threads/conversation/workflow-message';
import { WorkflowMessageRow } from './workflow-message-row';

const request = (version: number, extra: Record<string, unknown> = {}, closed = false) =>
    ({
        request_id: 'req',
        kind: 'user_input',
        origin: { origin: 'cli_runtime', runtime_id: '__workflow__' },
        payload: {
            source: 'cli_runtime',
            request: {
                payload: {
                    owner: 'me',
                    closed,
                    questions: [
                        {
                            id: 'check',
                            control: 'message',
                            title: 'Errors',
                            question: 'Summary',
                            description: '**Details**',
                            messageVersion: version,
                            actions: [{ id: 'fix', label: 'Fix' }],
                            ...extra,
                        },
                    ],
                },
            },
        },
    }) as PendingRequest;

const mockAction = {
    request: request(1),
    request_generation: 7,
    can_respond: true,
    state: { kind: 'idle' },
};
jest.mock('@/client/approval-actions', () => ({
    dispatchApprovalAction: jest.fn(() => ({ outcome: 'changed' })),
    useApprovalAction: () => mockAction,
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('react-native-unistyles', () => {
    const theme = { colors: {}, fontSize: {}, radius: {}, space: (n: number) => n * 4 };
    return { StyleSheet: { create: (factory: (t: typeof theme) => unknown) => factory(theme) } };
});
jest.mock('@/components/primitives/box', () => ({ Box: 'Box' }));
jest.mock('@/components/primitives/text', () => ({ Text: 'Text' }));
jest.mock('@/components/primitives/pressable', () => ({ Pressable: 'Pressable' }));
jest.mock('./markdown-content', () => ({ MarkdownContent: 'Markdown' }));
jest.mock('@/components/overlays/actions', () => ({ ActionsSheet: 'ActionsSheet' }));
jest.mock('@/components/overlays/actions/menu-item', () => ({ MenuItem: 'MenuItem' }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('lucide-react-native', () => ({ Copy: 'Copy', Quote: 'Quote', Reply: 'Reply' }));

const compose = jest.fn();
const open = jest.fn();
let tree: ReactTestRenderer;
function render(row = request(1), principal = 'me') {
    act(() => {
        tree = create(
            <WorkflowMessageRow
                threadId="t"
                message={workflowMessage(row)!}
                currentPrincipalId={principal}
                canRespond
                onCompose={compose}
                onOpenArtifact={open}
            />,
        );
    });
}
const buttons = () => tree.root.findAllByProps({ accessibilityRole: 'button' });
beforeEach(() => {
    jest.clearAllMocks();
    mockAction.request = request(1);
});
afterEach(() => {
    act(() => tree.unmount());
});
describe('workflow correspondence', () => {
    it('sends a shortcut to the workflow with the visible revision and request generation', () => {
        render();
        expect(buttons()).toHaveLength(2);
        act(() => buttons()[0].props.onPress());
        expect(dispatchApprovalAction).toHaveBeenCalledWith({
            kind: 'respond',
            thread_id: 't',
            request_id: 'req',
            request_generation: 7,
            resolution: {
                resolution: 'answered',
                response: {
                    decision: 'message',
                    suspensionId: 'check',
                    messageVersion: 1,
                    action: 'fix',
                    attachments: [],
                    text: '',
                },
            },
        });
        expect(compose).not.toHaveBeenCalled();
    });
    it('keeps an answer separate from an explicit quote of the full report', () => {
        render();
        act(() => buttons()[1].props.onPress());
        const target = compose.mock.calls[0][0] as Parameters<typeof matchesWorkflowTarget>[0];
        expect(target).toMatchObject({ workflow_request_id: 'req', workflow_message_version: 1 });
        expect(target.workflow_quote).toBeUndefined();
        expect(matchesWorkflowTarget(target, request(2))).toBe(false);
        expect(matchesWorkflowTarget(target, request(1, {}, true))).toBe(false);
        act(() =>
            tree.root.find((n) => typeof n.props.onLongPress === 'function').props.onLongPress(),
        );
        act(() => tree.root.findByProps({ title: 'workflowMessage.quote' }).props.onPress());
        expect(compose.mock.calls[1][0]).toMatchObject({
            workflow_quote: 'workflowMessage.from\nSummary\n\n**Details**',
        });
        expect(compose.mock.calls[1][0]).not.toHaveProperty('workflow_request_id');
        expect(dispatchApprovalAction).not.toHaveBeenCalled();
    });
    it('hides controls while a newer report is loading', () => {
        mockAction.request = request(2);
        render();
        expect(buttons()).toHaveLength(0);
    });
    it('keeps other users’ requests read-only', () => {
        render(request(1), 'another');
        expect(buttons()).toHaveLength(0);
    });
    it('opens the exact file revision from an attachment-only historical answer', () => {
        render(
            request(
                1,
                {
                    answer: {
                        attachments: [{ artifactId: 'a', versionId: 'v', displayName: 'note.txt' }],
                    },
                },
                true,
            ),
        );
        expect(buttons()).toHaveLength(1);
        act(() => buttons()[0].props.onPress());
        expect(open).toHaveBeenCalledWith('a', 'v');
        expect(dispatchApprovalAction).not.toHaveBeenCalled();
    });
});
