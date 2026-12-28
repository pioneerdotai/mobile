import { useMemo, useSyncExternalStore } from 'react';
import type { TimelineSnapshot } from '@/client/generated/timeline_snapshot';
import { mobileClientBinding } from '@/client/mobile-client-binding';

const emptyStore = { subscribe: (_listener: () => void) => () => {}, getSnapshot: () => null };

// A mounted route retains its publication across overlays and child routes.
// Viewport work is controlled separately by useTimelineDemand.
export function useTimelineSelector<T>(
    threadId: string | null | undefined,
    select: (snapshot: TimelineSnapshot | null) => T,
): T {
    const store = useMemo(
        () =>
            threadId
                ? mobileClientBinding.scope({ kind: 'timeline', thread_id: threadId })
                : emptyStore,
        [threadId],
    );
    const read = () => select((store.getSnapshot()?.payload as TimelineSnapshot | null) ?? null);
    return useSyncExternalStore(store.subscribe, read, read);
}
