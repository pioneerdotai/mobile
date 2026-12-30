import type { TimelineConversation } from '@/components/thread/timeline/thread-timeline';
import type { ClientNavigationState } from '@/client/generated/client_navigation_state';

type ThreadContent =
    | { kind: 'timeline'; conversation: TimelineConversation }
    | { kind: 'loading' | 'invalid' | 'unavailable' };

export function threadContent({
    threadId,
    taskChildThread,
    navigation,
    snapshot,
    hasRows,
    hasThread,
    treeReady,
    waitingForPage,
    waitingForSnapshot,
    error,
}: {
    threadId: string;
    taskChildThread: boolean;
    navigation: Pick<ClientNavigationState, 'workspace_id' | 'lineage'> | null;
    snapshot: TimelineConversation | null;
    hasRows: boolean;
    hasThread: boolean;
    treeReady: boolean;
    waitingForPage: boolean;
    waitingForSnapshot: boolean;
    error: string | null;
}): ThreadContent {
    if (!threadId) return { kind: 'invalid' };
    if (snapshot) {
        if (!hasRows && waitingForPage && !error) return { kind: 'loading' };
        return { kind: 'timeline', conversation: snapshot };
    }

    // A new task is navigable before the subscription creates a thread snapshot.
    // Its timeline is published independently and may already contain the first rows.
    if (taskChildThread && hasRows && navigation?.workspace_id) {
        const workspace = navigation.workspace_id;
        const child = navigation.lineage.find((entry) => entry.child_thread_id === threadId);
        if (child?.workspace_id === workspace) {
            return {
                kind: 'timeline',
                conversation: { thread_id: threadId, workspace_id: workspace },
            };
        }
    }
    if (error) return { kind: 'unavailable' };
    if (!taskChildThread && !hasThread) return { kind: treeReady ? 'invalid' : 'loading' };
    return { kind: waitingForSnapshot ? 'loading' : 'unavailable' };
}
