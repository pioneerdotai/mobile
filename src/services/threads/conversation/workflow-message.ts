import type { ComposerReplyTarget } from '@/client/generated/composer_reply_target';
import type { PendingRequest } from '@/client/generated/pending_request';

type AnswerFile = { artifactId: string; versionId: string; displayName: string };
type Action = { id: string; label: string };
type Message = {
    control: 'message';
    id: string;
    title: string;
    question: string;
    description?: string | null;
    messageVersion?: number | null;
    updatedAtMs?: number | null;
    actions?: Action[] | null;
    answer?: { text?: string; attachments?: AnswerFile[] } | null;
};
type Payload = { questions: Message[]; owner: string; closed?: boolean; answered?: boolean };

function workflowReport(request?: PendingRequest | null) {
    if (
        request?.origin.origin !== 'cli_runtime' ||
        request.origin.runtime_id !== '__workflow__' ||
        request.payload.source !== 'cli_runtime'
    )
        return null;
    const data = request.payload.request.payload as Payload | undefined;
    const question = data?.questions?.[0];
    if (!data || question?.control !== 'message') return null;
    return {
        question,
        requestId: request.request_id,
        owner: data.owner,
        closed: !!data.closed || !!question.answer,
        answered: !!data.answered,
    };
}

export function workflowMessage(request?: PendingRequest | null) {
    const report = workflowReport(request);
    if (!report) return null;
    const { question } = report;
    const body = question.answer
        ? (question.answer.text ?? '')
        : [question.question, question.description].filter(Boolean).join('\n\n');
    return { ...report, body };
}
export type WorkflowMessage = NonNullable<ReturnType<typeof workflowMessage>>;

export function workflowTarget(
    message: WorkflowMessage,
    kind: 'answer' | 'quote',
    heading: string,
): ComposerReplyTarget {
    const { requestId, question, body } = message;
    return {
        turn_id: requestId,
        author_display_name: heading,
        preview: Array.from(body.trimStart().slice(0, 240).split('\n', 1)[0])
            .slice(0, 120)
            .join(''),
        ...(kind === 'answer'
            ? {
                  workflow_request_id: requestId,
                  workflow_message_version: question.messageVersion ?? null,
              }
            : { workflow_quote: heading + '\n' + body }),
    };
}

export function matchesWorkflowTarget(
    target: ComposerReplyTarget,
    request?: PendingRequest | null,
) {
    const live = workflowReport(request);
    return (
        !!live &&
        !live.closed &&
        live.requestId === target.workflow_request_id &&
        (live.question.messageVersion ?? null) === (target.workflow_message_version ?? null)
    );
}
