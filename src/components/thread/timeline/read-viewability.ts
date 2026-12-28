import type { TimelineRow } from '@/services/threads/conversation/timeline';

export const latestUserMessageIndex = (rows: readonly TimelineRow[]): number => {
    for (let index = rows.length - 1; index >= 0; index -= 1) {
        if (rows[index]?.type === 'user-message') return index;
    }
    return -1;
};

export const viewedThroughLatestUserTurn = (
    rows: readonly TimelineRow[],
    visibleIndices: readonly number[],
    latestUserIndex = latestUserMessageIndex(rows),
): string | null => {
    if (latestUserIndex < 0 || !visibleIndices.some((index) => index >= latestUserIndex)) {
        return null;
    }
    const row = rows[latestUserIndex];
    return row?.type === 'user-message' ? row.turnId : null;
};

/** Only rows reported as viewed; prefetch/fallback ranges must never mark read. */
export const viewedTimelineRowIds = (
    rows: readonly TimelineRow[],
    visibleIndices: readonly number[],
): string[] => [
    ...new Set(visibleIndices.flatMap((index) => (rows[index] ? [rows[index].key] : []))),
];
