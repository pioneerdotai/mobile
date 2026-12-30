import { describe, it, expect } from '@jest/globals';
import type { TimelineRow } from '@/services/threads/conversation/timeline';
import { enabledTypes } from './categories';
import {
    activeView,
    mountView,
    destinationIndex,
    visibleEvent,
    type EventMessage,
} from './targets';

describe('push navigation and settings', () => {
    it('requires both domain and error category and keeps reviews independent', () => {
        expect(enabledTypes({ tasks: false, workflows: false }, [])).toEqual([
            'approval.requested',
            'input.requested',
            'message.mentioned',
            'task.review_requested',
            'turn.completed',
            'turn.failed',
        ]);
        const list = enabledTypes({ errors: false, completions: false }, ['future.type']);
        expect(list.filter((type) => type.endsWith('.failed'))).toEqual([]);
        expect(list).not.toContain('turn.completed');
        expect(list).toEqual(
            expect.arrayContaining(['task.completed', 'workflow.completed', 'future.type']),
        );
        expect(enabledTypes({ mentions: false }, ['message.mentioned'])).not.toContain(
            'message.mentioned',
        );
    });

    it('chooses the actual reply, not a same-turn prompt or commentary', () => {
        const rows = [
            { type: 'user-message', turnId: 'v' },
            { type: 'assistant-message', turnId: 'v', phase: 'final_answer' },
            { type: 'assistant-message', turnId: 'v', phase: 'commentary' },
        ] as TimelineRow[];
        const target = { kind: 'thread', workspaceId: 'w', threadId: 't', turnId: 'v' } as const;
        expect(destinationIndex(rows, { ...target, eventType: 'turn.completed' })).toBe(1);
        expect(destinationIndex(rows, { ...target, eventType: 'message.mentioned' })).toBe(0);
        const message: EventMessage = {
            kind: 'event',
            type: 'turn.completed',
            subscriptionId: 's',
            eventId: 'e',
            payload: { workspaceId: 'w', threadId: 't', turnId: 'v' },
        };
        expect(visibleEvent(message, 'w', 't', rows)).toBe(true);
        expect(visibleEvent(message, 'w', 't', rows.slice(2))).toBe(false);
        expect(visibleEvent(message, 'other', 't', rows)).toBe(false);
        expect(visibleEvent(message, 'w', 'other', rows)).toBe(false);
    });

    it('keeps runs distinct and supports an authorized delivered turn', () => {
        const rows = [
            { type: 'task-anchor', taskId: 'x', runId: 'old' },
            { type: 'assistant-message', turnId: 'reply', phase: 'final_answer' },
        ] as TimelineRow[];
        const task = { kind: 'task', workspaceId: 'w', taskId: 'x', runId: 'new' } as const;
        expect(destinationIndex(rows, task)).toBe(-1);
        expect(destinationIndex(rows, { ...task, resultTurnIds: ['reply'] })).toBe(1);
        expect(destinationIndex(rows, { ...task, runId: 'old' })).toBe(0);
    });
});

describe('event identity inside a thread', () => {
    const thread = { workspaceId: 'w', threadId: 't', turnId: 'v' };
    it('waits for the final reply instead of accepting a progress row for the same turn', () => {
        const rows = [
            { type: 'running', turnId: 'v' },
            { type: 'system-event', turnId: 'v', level: 'info' },
            { type: 'assistant-message', turnId: 'v', phase: 'final_answer', streaming: true },
        ] as TimelineRow[];
        expect(
            destinationIndex(rows, { ...thread, kind: 'thread', eventType: 'turn.completed' }),
        ).toBe(-1);
    });
    it('only uses the focused timeline for the current connection generation', () => {
        const release = mountView({
            endpoint: 'mac',
            workspace: 'w',
            thread: 't',
            connectionId: 2,
            ready: true,
            focus: () => 'visible',
            refresh: async () => {},
            earlier: () => false,
        });
        try {
            expect(activeView('mac', 'w', 't', 1)).toBeUndefined();
            expect(activeView('other', 'w', 't', 2)).toBeUndefined();
            expect(activeView('mac', 'w', 't', 2)?.ready).toBe(true);
        } finally {
            release();
        }
        expect(activeView('mac', 'w', 't', 2)).toBeUndefined();
    });
    it('selects the matching runtime request and never fabricates an answered form', () => {
        const rows = ['other', 'agent'].map((runtime_id) => ({
            type: 'pending-request',
            turnId: 'v',
            entry: {
                request: {
                    request_id: 'question',
                    origin: { origin: 'cli_runtime', runtime_id },
                },
            },
        })) as TimelineRow[];
        const request = {
            ...thread,
            kind: 'request',
            requestId: 'question',
            runtimeId: 'agent',
            state: 'pending',
        } as const;
        expect(destinationIndex(rows, request)).toBe(1);
        expect(destinationIndex([], { ...request, state: 'resolved' })).toBe(-1);
    });
    it('uses the candidate and run rather than the first review or latest workflow', () => {
        const rows = [
            { type: 'system-event', itemId: 'workflow:one', turnId: 'v' },
            { type: 'system-event', itemId: 'workflow:two', turnId: 'v' },
            {
                type: 'tool-call',
                taskReview: { items: [{ task_id: 'x', run_id: 'run', candidate_id: 'c' }] },
            },
        ] as unknown as TimelineRow[];
        const review = {
            ...thread,
            kind: 'review',
            runId: 'run',
            taskId: 'x',
            candidateId: 'c',
        } as const;
        expect(destinationIndex(rows, review)).toBe(2);
        expect(destinationIndex(rows, { ...review, candidateId: 'previous' })).toBe(-1);
        const workflow = {
            ...thread,
            kind: 'workflow',
            workflowId: 'flow',
            runId: 'one',
            outcome: 'succeeded',
            nested: false,
        } as const;
        expect(destinationIndex(rows, workflow)).toBe(0);
        expect(destinationIndex(rows, { ...workflow, runId: 'other' })).toBe(-1);
    });
});
