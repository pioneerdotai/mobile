import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import isEqual from 'lodash/isEqual';
import { timelineIndex, type TimelineIndex } from '@/client/timeline-index';
import type {
    TimelineGroup,
    TimelineSnapshot,
    TimelineRowSnapshot,
} from '@/client/generated/timeline_snapshot';
import type { TimelineRow } from '@/services/threads/conversation/timeline';
import { localizeTimelineRow } from '@/services/threads/conversation/localization';
import { useTimelineSelector } from './use-timeline-selector';

const localizedRows = new WeakMap<TimelineRowSnapshot, Map<string, TimelineRow>>();
const emptyRows: TimelineRow[] = [];
const emptyGroups: TimelineGroup[] = [];

const localize = (row: TimelineRowSnapshot, language: string): TimelineRow => {
    let localized = localizedRows.get(row);
    if (!localized) {
        localized = new Map();
        localizedRows.set(row, localized);
    }
    let result = localized.get(language);
    if (!result) {
        result = { ...localizeTimelineRow(row), presentationLocale: language };
        localized.set(language, result);
    }
    return result;
};

// The list owns order, recycling types, media placement and scroll anchors.
// Text, progress, actions and other live content belong to the mounted cell.
const changesLayout = (a: TimelineRow, b: TimelineRow) => {
    if (a.type !== b.type || a.key !== b.key) return true;
    if ('turnId' in a && 'turnId' in b && a.turnId !== b.turnId) return true;
    if ('itemId' in a && 'itemId' in b && a.itemId !== b.itemId) return true;
    if (a.type === 'tool-call' && b.type === 'tool-call' && !isEqual(a.taskReview, b.taskReview))
        return true;
    // Push navigation and foreground visibility use these row states even when the key is stable.
    if (a.workDetail !== b.workDetail) return true;
    if (a.type === 'task-anchor' && b.type === 'task-anchor')
        return (
            a.runId !== b.runId ||
            a.taskId !== b.taskId ||
            a.status !== b.status ||
            !!a.errorPreview !== !!b.errorPreview
        );
    if (a.type === 'system-event' && b.type === 'system-event') return a.level !== b.level;
    if (a.type === 'user-message' && b.type === 'user-message')
        return a.mode !== b.mode || a.deleted !== b.deleted;
    if (a.type === 'assistant-message' && b.type === 'assistant-message') {
        return (
            a.phase !== b.phase ||
            a.streaming !== b.streaming ||
            a.taskTimeline !== b.taskTimeline ||
            Boolean(
                a.generatedImages?.length ||
                a.generatedVideos?.length ||
                a.generatedAudio?.length ||
                b.generatedImages?.length ||
                b.generatedVideos?.length ||
                b.generatedAudio?.length,
            )
        );
    }
    if (
        (a.type === 'work-group' || a.type === 'running') &&
        (b.type === 'work-group' || b.type === 'running')
    )
        return a.state !== b.state;
    return false;
};

const createLayoutSelector = (language: string) => {
    let previous: TimelineIndex | undefined;
    let layoutRows = emptyRows;
    let groups = emptyGroups;
    return (snapshot: TimelineSnapshot | null) => {
        const index = timelineIndex(snapshot);
        if (
            !index ||
            !previous ||
            index.someChanged(previous, (row, i) =>
                changesLayout(layoutRows[i], localize(row, language)),
            )
        ) {
            layoutRows = snapshot?.rows.map((row) => localize(row, language)) ?? emptyRows;
        }
        previous = index;
        const nextGroups = snapshot?.groups ?? emptyGroups;
        if (
            groups.length !== nextGroups.length ||
            nextGroups.some((group, i) => {
                const old = groups[i];
                return (
                    old.id !== group.id ||
                    old.first_row !== group.first_row ||
                    old.last_row !== group.last_row ||
                    old.current_principal !== group.current_principal ||
                    old.has_running !== group.has_running ||
                    old.user_message !== group.user_message ||
                    !isEqual(old.author, group.author)
                );
            })
        )
            groups = nextGroups;
        return { layoutRows, groups };
    };
};

export const useThreadPresentation = (threadId: string | null | undefined) => {
    const { i18n } = useTranslation('threads');
    const language = i18n.resolvedLanguage ?? i18n.language;
    const snapshot = useTimelineSelector(threadId, (value) => value);
    const selectLayout = useMemo(() => createLayoutSelector(language), [language]);
    const layout = useMemo(() => selectLayout(snapshot), [selectLayout, snapshot]);
    return { snapshot, ...layout };
};

export function useThreadRow(threadId: string, layout: TimelineRow) {
    const { i18n } = useTranslation('threads');
    const row = useTimelineSelector(threadId, (snapshot) => {
        const index = timelineIndex(snapshot);
        return index
            ? index.get(layout.key)
            : snapshot?.rows.find((entry) => entry.id === layout.key);
    });
    if (!row) return layout;
    const current = localize(row, i18n.resolvedLanguage ?? i18n.language);
    return layout.mediaPlaceholder
        ? { ...current, mediaPlaceholder: layout.mediaPlaceholder }
        : current;
}
