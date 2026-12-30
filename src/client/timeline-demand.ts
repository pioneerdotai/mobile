import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { timelineIndex } from './timeline-index';
import { mobileClientBinding } from './mobile-client-binding';
import type { TimelineSnapshot } from './generated/timeline_snapshot';

/** RN owns viewability and AppState; request decisions belong to Client. */
export function useTimelineDemand(snapshot: TimelineSnapshot | null | undefined, enabled: boolean) {
    const consumer = useId();
    const generation = useRef(1);
    const foreground = useRef(AppState.currentState === 'active');
    const lease = useRef<{ threadId: string; generation: number } | null>(null);
    const [appState, setAppState] = useState(AppState.currentState);
    const rowOrder = useMemo(
        () => timelineIndex(snapshot)?.ids ?? snapshot?.rows?.map((row) => row.id) ?? [],
        [snapshot],
    );
    const visible = useRef({
        threadId: snapshot?.thread_id,
        rowIds: [] as string[],
        viewedRowIds: [] as string[],
        rowOrder: [] as readonly string[],
        generation: snapshot?.generation,
        latest: null as string | null,
        viewed: null as string | null,
        scrollGeneration: 0,
    });
    const active = enabled && appState === 'active';
    const release = useCallback(() => {
        const acquired = lease.current;
        if (!acquired) return;
        lease.current = null;
        mobileClientBinding.dispatch({
            schema_version: 1,
            intent: {
                kind: 'timeline',
                intent: {
                    kind: 'exit',
                    thread_id: acquired.threadId,
                    consumer_id: consumer,
                    generation: acquired.generation,
                },
            },
        });
        generation.current = acquired.generation + 1;
    }, [consumer]);
    useEffect(() => {
        const subscription = AppState.addEventListener('change', (state) => {
            foreground.current = state === 'active';
            if (!foreground.current) release();
            setAppState(state);
        });
        return () => subscription.remove();
    }, [release]);
    const publish = useCallback(
        (before?: { row: string; scroll: number }) => {
            if (
                !active ||
                !foreground.current ||
                !snapshot ||
                lease.current?.threadId !== snapshot.thread_id
            )
                return;
            const input = visible.current;
            if (input.threadId !== snapshot.thread_id) return;
            // Completion can move a late answer behind newer Turns. Old geometry
            // cannot acknowledge it until the list reports viewability again.
            let viewabilityIsCurrent = input.generation === snapshot.generation;
            if (viewabilityIsCurrent && input.rowOrder !== rowOrder) {
                const lastViewedIndex = input.viewedRowIds.reduce(
                    (last, id) => Math.max(last, input.rowOrder.indexOf(id)),
                    -1,
                );
                for (let i = 0; i <= lastViewedIndex; i++) {
                    if (input.rowOrder[i] !== rowOrder[i]) {
                        viewabilityIsCurrent = false;
                        break;
                    }
                }
            }
            mobileClientBinding.dispatch({
                schema_version: 1,
                intent: {
                    kind: 'timeline',
                    intent: {
                        kind: 'update',
                        demand: {
                            thread_id: snapshot.thread_id,
                            consumer_id: consumer,
                            generation: generation.current,
                            source_revision: snapshot.source_revision,
                            row_ids: before ? [before.row] : input.rowIds,
                            viewed_row_ids:
                                !before && viewabilityIsCurrent ? input.viewedRowIds : [],
                            threshold: 6,
                            before: true,
                            after: !before,
                            work: true,
                            presented_rows: true,
                            scroll_generation: before?.scroll ?? input.scrollGeneration,
                            latest_user_turn_id: before ? null : input.latest,
                            viewed_through_turn_id:
                                !before && viewabilityIsCurrent ? input.viewed : null,
                            read_requires_unread: false,
                            prefetch_on_visibility: !!before,
                            boundary_request_limit: 4294967295,
                        },
                    },
                },
            });
        },
        [active, snapshot, consumer, rowOrder],
    );
    const threadId = snapshot?.thread_id;
    useEffect(() => {
        if (!active || !threadId) return;
        lease.current = { threadId, generation: generation.current };
        return release;
    }, [active, threadId, release]);
    useEffect(() => {
        publish();
    }, [publish]);
    const update = useCallback(
        (
            rowIds: string[],
            latest: string | null,
            viewed: string | null,
            scrollGeneration: number,
            viewedRowIds: string[] = rowIds,
        ) => {
            visible.current = {
                threadId: snapshot?.thread_id,
                rowIds,
                viewedRowIds,
                rowOrder,
                generation: snapshot?.generation,
                latest,
                viewed,
                scrollGeneration,
            };
            publish();
        },
        [publish, snapshot?.thread_id, snapshot?.generation, rowOrder],
    );
    const consumeScroll = useCallback(
        (scrollGeneration: number) => {
            if (!active || !foreground.current || !threadId || lease.current?.threadId !== threadId)
                return;
            mobileClientBinding.dispatch({
                schema_version: 1,
                intent: {
                    kind: 'timeline',
                    intent: {
                        kind: 'consume_scroll',
                        thread_id: threadId,
                        consumer_id: consumer,
                        generation: generation.current,
                        scroll_generation: scrollGeneration,
                    },
                },
            });
        },
        [active, threadId, consumer],
    );
    // A seek asks for the preceding page without claiming that any row was viewed.
    const earlier = useCallback(
        (nextScroll: () => number) => {
            if (!snapshot?.page.has_more_before || !snapshot.rows.length) return false;
            if (typeof snapshot.status === 'string')
                publish({ row: snapshot.rows[0].id, scroll: nextScroll() });
            return true;
        },
        [snapshot, publish],
    );
    return { update, consumeScroll, earlier };
}
