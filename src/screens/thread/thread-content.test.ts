import { describe, expect, it } from '@jest/globals';
import { threadContent } from './thread-content';

const child = { thread_id: 'child', workspace_id: 'workspace' };
const opening = {
    threadId: child.thread_id,
    taskChildThread: true,
    navigation: {
        workspace_id: child.workspace_id,
        lineage: [
            {
                parent_thread_id: 'parent',
                child_thread_id: child.thread_id,
                workspace_id: child.workspace_id,
                title: 'Task',
            },
        ],
    },
    snapshot: null,
    hasRows: false,
    hasThread: false,
    treeReady: true,
    waitingForPage: true,
    waitingForSnapshot: true,
    error: null,
};

describe('opening a task from the parent timeline', () => {
    it('keeps a single loader through the first snapshot until the first page', () => {
        expect(threadContent(opening).kind).toBe('loading');
        const subscribed = { ...opening, snapshot: child };
        expect(threadContent(subscribed).kind).toBe('loading');
        expect(threadContent({ ...subscribed, hasRows: true }).kind).toBe('timeline');
        expect(threadContent({ ...subscribed, waitingForPage: false }).kind).toBe('timeline');
    });

    it('renders published rows before the child arrives in the directory or thread store', () => {
        const published = { ...opening, hasRows: true, treeReady: false };
        expect(threadContent(published)).toEqual({ kind: 'timeline', conversation: child });
        expect(threadContent({ ...published, threadId: 'other' }).kind).toBe('loading');
        expect(
            threadContent({
                ...published,
                navigation: { ...opening.navigation, workspace_id: 'other' },
            }).kind,
        ).toBe('loading');
    });

    it('distinguishes a missing ID, an unknown root thread, a disconnect and a failed open', () => {
        expect(threadContent({ ...opening, threadId: '' }).kind).toBe('invalid');
        expect(threadContent({ ...opening, taskChildThread: false }).kind).toBe('invalid');
        expect(threadContent({ ...opening, waitingForSnapshot: false }).kind).toBe('unavailable');
        expect(threadContent({ ...opening, error: 'failed' }).kind).toBe('unavailable');
    });
});
