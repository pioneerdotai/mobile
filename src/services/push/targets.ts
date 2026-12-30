import type { TimelineRow } from '@/services/threads/conversation/timeline';
import type { PushMessage } from './protocol';

type Run = { taskId: string; runId: string };
type Thread = { threadId: string; turnId: string };
export type Destination = { workspaceId: string } & (
    | ({ kind: 'task'; resultTurnIds?: string[] } & Run)
    | ({ kind: 'thread'; eventType: string } & Thread)
    | ({
          kind: 'request';
          requestId: string;
          runtimeId: string;
          state: 'pending' | 'resolved';
      } & Thread)
    | ({ kind: 'review'; threadId: string; candidateId: string; anchorTurnId?: string } & Run)
    | ({
          kind: 'workflow';
          workflowId: string;
          runId: string;
          nested: boolean;
          outcome: string;
      } & Thread)
);
export type Target =
    Destination | { kind: 'unavailable' } | { kind: 'invitation'; invitationId: string };
export type EventMessage = Extract<PushMessage, { kind: 'event' }>;

function matchesRow(row: TimelineRow, type: string, data: Record<string, unknown>) {
    switch (type) {
        case 'message.mentioned':
            return row.type === 'user-message' && !row.deleted && row.turnId === data.turnId;
        case 'turn.completed':
        case 'turn.failed':
            return (
                ((row.type === 'assistant-message' &&
                    row.phase === 'final_answer' &&
                    !row.streaming) ||
                    (type === 'turn.failed' &&
                        ((row.type === 'system-event' && row.level === 'error') ||
                            (row.type === 'work-group' && row.state === 'failed') ||
                            (row.type === 'task-anchor' && !!row.errorPreview)))) &&
                row.turnId === data.turnId
            );
        case 'request':
        case 'input.requested':
        case 'approval.requested':
            return (
                row.type === 'pending-request' &&
                row.entry.request.request_id === data.requestId &&
                (row.entry.request.origin.origin !== 'cli_runtime' ||
                    row.entry.request.origin.runtime_id === data.runtimeId) &&
                row.turnId === data.turnId
            );
        case 'task':
        case 'task.completed':
        case 'task.failed':
            return (
                row.type === 'task-anchor' &&
                !!data.runId &&
                row.runId === data.runId &&
                row.taskId === data.taskId &&
                (type === 'task' ||
                    ['completed', 'succeeded', 'failed', 'timed_out'].includes(
                        row.status.toLowerCase(),
                    ))
            );
        case 'review':
        case 'task.review_requested':
            return (
                row.type === 'tool-call' &&
                !!row.taskReview?.items.some(
                    (candidate) =>
                        candidate.task_id === data.taskId &&
                        (!candidate.run_id || candidate.run_id === data.runId) &&
                        candidate.candidate_id === data.candidateId,
                )
            );
        case 'workflow':
        case 'workflow.completed':
        case 'workflow.failed':
            return (
                row.type === 'system-event' &&
                !!data.runId &&
                row.itemId === 'workflow:' + data.runId
            );
        default:
            return false;
    }
}

export function destinationIndex(rows: TimelineRow[], target: Destination) {
    const type = target.kind === 'thread' ? target.eventType : target.kind;
    for (let i = rows.length - 1; i >= 0; i--) if (matchesRow(rows[i], type, target)) return i;
    if (target.kind === 'task' && target.resultTurnIds?.length) {
        for (let i = rows.length - 1; i >= 0; i--) {
            const row = rows[i];
            if (
                'turnId' in row &&
                row.turnId &&
                target.resultTurnIds.includes(row.turnId) &&
                ((row.type === 'assistant-message' &&
                    row.phase === 'final_answer' &&
                    !row.streaming) ||
                    (row.type === 'work-group' && row.state === 'failed') ||
                    (row.type === 'system-event' && row.level === 'error'))
            )
                return i;
        }
    }
    if (target.kind === 'workflow' && target.nested)
        return rows.findIndex((row) => 'turnId' in row && row.turnId === target.turnId);
    if (target.kind === 'request' && target.state === 'resolved')
        return rows.findIndex((row) => 'turnId' in row && row.turnId === target.turnId);
    return -1;
}

export function visibleEvent(
    event: EventMessage,
    workspace: string,
    thread: string,
    rows: TimelineRow[],
) {
    const data = event.payload;
    if (!data || data.workspaceId !== workspace || (data.threadId && data.threadId !== thread))
        return false;
    if (!data.threadId && event.type !== 'task.completed' && event.type !== 'task.failed')
        return false;
    return rows.some((row) => matchesRow(row, event.type, data));
}

// Foreground presentation decisions must be synchronous. Never fetch using a payload.
let active: ((message: EventMessage) => boolean) | undefined;
export function watchVisible(check: (message: EventMessage) => boolean) {
    active = check;
    return () => {
        if (active === check) active = undefined;
    };
}
export const alreadyVisible = (message: EventMessage) => active?.(message) === true;

type View = {
    endpoint: string;
    connectionId: number;
    ready: boolean;
    workspace: string;
    thread: string;
    focus: (target: Destination) => 'missing' | 'pending' | 'visible';
    refresh: () => Promise<void>;
    earlier: () => boolean;
};
let view: View | undefined;
export function mountView(next: View) {
    view = next;
    return () => {
        if (view === next) view = undefined;
    };
}
export function activeView(
    endpoint: string,
    workspace: string,
    thread: string,
    connectionId: number,
) {
    return view?.endpoint === endpoint &&
        view.connectionId === connectionId &&
        view.workspace === workspace &&
        view.thread === thread
        ? view
        : undefined;
}
