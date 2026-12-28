import { createContext } from 'react';
import type { PendingRequest } from '@/client/generated/pending_request';
import type { Question } from '@/components/questionnaire';

export const WorkflowDraftScope = createContext<string | null>(null);
type Draft = { activeId?: string; values: Record<string, string> };
type Saved = {
    scope: string;
    thread: string;
    request: string;
    fields: readonly Question[];
    draft: Draft;
};
// Only non-secret workflow forms use this session-local cache. Virtualized
// timeline rows can unmount even while the thread stays open.
const forms = new Map<string, Saved>();

export function pruneWorkflowForms(
    scope: string | null,
    thread: string,
    pending: PendingRequest[],
) {
    for (const [key, saved] of forms) {
        if (
            saved.scope !== scope ||
            (saved.thread === thread && !pending.some((p) => p.request_id === saved.request))
        ) {
            forms.delete(key);
        }
    }
}

export function workflowFormDraft(
    scope: string | null,
    thread: string,
    request: PendingRequest,
    fields: readonly Question[],
) {
    if (
        !scope ||
        request.payload.source !== 'cli_runtime' ||
        request.origin.origin !== 'cli_runtime' ||
        request.origin.runtime_id !== '__workflow__'
    )
        return undefined;
    const run = (request.payload.request.payload as { runId?: string } | null)?.runId;
    if (!run) return undefined;
    const key = JSON.stringify([scope, request.workspace_id, thread, request.request_id, run]);
    const old = forms.get(key);
    const values: Record<string, string> = {};
    if (old)
        for (const field of fields) {
            const previous = old.fields.find((q) => q.id === field.id);
            if (
                previous &&
                JSON.stringify(previous) === JSON.stringify(field) &&
                Object.prototype.hasOwnProperty.call(old.draft.values, field.id)
            ) {
                values[field.id] = old.draft.values[field.id];
            }
        }
    return {
        key,
        initial: { activeId: old?.draft.activeId, values },
        save(draft: Draft) {
            forms.delete(key);
            forms.set(key, { scope, thread, request: request.request_id, fields, draft });
            if (forms.size > 64) forms.delete(forms.keys().next().value!);
        },
        clear() {
            forms.delete(key);
        },
    };
}
