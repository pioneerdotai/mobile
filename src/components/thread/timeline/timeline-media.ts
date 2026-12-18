import type { Thread, Turn } from '@/client/generated/client_active_thread_snapshot';
import type { TimelineRow } from '@/services/threads/conversation/timeline';

type ThreadMediaContext = {
    origin_kind?: Thread['origin_kind'];
    turns: readonly Pick<Turn, 'id' | 'mode'>[];
};

// The work row can arrive before the prompt, or be replayed from a page with no
// live turn. Only the mode of that same turn describes what is being generated.
export const withMediaPlaceholders = (
    rows: TimelineRow[],
    thread: ThreadMediaContext | null | undefined,
    taskChildThread: boolean,
): TimelineRow[] => {
    if (!taskChildThread && thread?.origin_kind !== 'task_run') return rows;

    const pending = new Map<string, number>();
    rows.forEach((row, index) => {
        if (
            (row.type === 'running' || row.type === 'work-group') &&
            (row.state === 'starting' || row.state === 'running') &&
            row.turnId
        ) {
            pending.set(row.turnId, index);
        }
    });
    if (!pending.size) return rows;

    const modes = new Map<string, Turn['mode']>();
    for (const turn of thread?.turns ?? []) {
        if (pending.has(turn.id) && turn.mode) modes.set(turn.id, turn.mode);
    }
    for (const row of rows) {
        if (row.type === 'user-message' && pending.has(row.turnId) && row.mode) {
            modes.set(row.turnId, row.mode);
        }
        if (
            row.type === 'assistant-message' &&
            (row.generatedImages?.length ||
                row.generatedVideos?.length ||
                row.generatedAudio?.length)
        ) {
            pending.delete(row.turnId);
        }
    }
    let result = rows;
    for (const [turnId, index] of pending) {
        const mode = modes.get(turnId);
        if (mode !== 'Image' && mode !== 'Video' && mode !== 'Speech') continue;
        if (result === rows) result = rows.slice();
        result[index] = { ...rows[index], mediaPlaceholder: mode === 'Speech' ? 'speech' : true };
    }
    return result;
};

export const isStandaloneMedia = (row: Extract<TimelineRow, { type: 'assistant-message' }>) => {
    const media = [
        ...(row.generatedImages ?? []),
        ...(row.generatedVideos ?? []),
        ...(row.generatedAudio ?? []),
    ];
    return (
        media.length === 1 &&
        !row.htmlPublications?.length &&
        (row.text === media[0].display_name || (!row.text.trim() && !row.markdown?.nodes?.length))
    );
};
