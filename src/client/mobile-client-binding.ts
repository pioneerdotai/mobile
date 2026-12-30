import { observeTurnStartupReceived } from '@/services/telemetry/turn-startup';
import { TimelineIndex, timelineIndex } from './timeline-index';
import type { TimelineSnapshot } from './generated/timeline_snapshot';
import type { ClientEffectPlan } from './generated/client_effect_plan';
import type {
    ClientProcessChangeBatchDto,
    TimelineChangeSet,
} from './generated/client_process_change_batch_dto';
import type { ClientChangeBatchDto } from './generated/client_change_batch_dto';
import type { ClientEffectCancellationDto } from './generated/client_effect_cancellation_dto';
import type { ClientEffectCompletionDto } from './generated/client_effect_completion_dto';
import type {
    ClientIntentDispatchDto,
    ComposerIntent,
} from './generated/client_intent_dispatch_dto';
import type { ClientScope } from './generated/client_scope';
import type { ClientScopedSnapshotDto } from './generated/client_scoped_snapshot_dto';
import type { ClientTransitionDto } from './generated/client_transition_dto';
import type { ComposerPublication } from './generated/composer_publication';

export const CLIENT_BINDING_SCHEMA_VERSION = 1;

type Listener = () => void;

export type MobileClientRow = Readonly<{
    id: string;
    revision: number;
}>;

export type MobileClientScopeStore = Readonly<{
    subscribe: (listener: Listener) => () => void;
    getSnapshot: () => ClientScopedSnapshotDto | null;
}>;

export type MobileClientBridge = Readonly<{
    waitForPublications?: (afterSequence: number) => Promise<ClientProcessChangeBatchDto>;
    shutdown?: () => void;
    releaseScope?: (scope: ClientScope) => void;
    acquireScope?: (scope: ClientScope) => void;
    dispatch: (request: ClientIntentDispatchDto) => ClientTransitionDto;
    snapshot: (scope: ClientScope, afterRevision: number | null) => ClientScopedSnapshotDto | null;
    changes: (
        scope: ClientScope,
        maximumItems: number,
        afterSequence: number | null,
    ) => ClientChangeBatchDto;
    completeEffect: (request: ClientEffectCompletionDto) => ClientTransitionDto;
    cancelEffect: (request: ClientEffectCancellationDto) => ClientTransitionDto;
    resnapshot: (
        scope: ClientScope,
        receivedPredecessor: number | null,
        lastAppliedSequence: number | null,
    ) => ClientScopedSnapshotDto | null;
}>;

type ScopeState = {
    scope: ClientScope;
    needsResnapshot: boolean;
    snapshot: ClientScopedSnapshotDto | null;
    rows: Map<string, MobileClientRow>;
    lastAppliedSequence: number | null;
    listeners: Set<Listener>;
    focusedRoutes: number;
    store: MobileClientScopeStore;
};

const optionalIdentity = (value: string | null | undefined): string =>
    JSON.stringify(value ?? null);

const scopeKey = (scope: ClientScope): string => {
    switch (scope.kind) {
        case 'administration_page':
            return `${scope.kind}:${scope.page.kind}:${scope.page.kind === 'workspace_members' ? JSON.stringify(scope.page.workspace_id) : ''}`;
        case 'provider_collection':
            return `${scope.kind}:${JSON.stringify([scope.key.workspace_id, scope.key.collection.kind, ...(scope.key.collection.kind === 'models' ? [scope.key.collection.provider, scope.key.collection.purpose] : [])])}`;
        case 'mcp_details':
            return `${scope.kind}:${JSON.stringify([scope.workspace_id, scope.server_id])}`;
        case 'skills_details':
            return `${scope.kind}:${JSON.stringify([scope.workspace_id, scope.skill_id])}`;
        case 'mcp_action':
        case 'skills_action':
            return `${scope.kind}:${JSON.stringify([scope.workspace_id, scope.target])}`;
        case 'skills_upload':
            return `${scope.kind}:${JSON.stringify([scope.workspace_id, scope.operation_id])}`;
        case 'provider_operation':
        case 'provider_runtime':
        case 'task_inbox':
        case 'workspace_tree':
        case 'administration':
        case 'mcp':
        case 'skills':
        case 'plugins':
        case 'apps':
            return `${scope.kind}:${optionalIdentity(scope.workspace_id)}`;
        case 'task':
            return `${scope.kind}:${optionalIdentity(scope.task_id)}`;
        case 'approval_action':
            return `${scope.kind}:${JSON.stringify([scope.thread_id, scope.request_id])}`;
        case 'task_review':
            return `${scope.kind}:${JSON.stringify([scope.thread_id, scope.candidate_id])}`;
        case 'thread':
        case 'timeline':
        case 'composer':
        case 'turn_cancellation':
        case 'composer_model_picker':
        case 'composer_catalog':
        case 'message_deletion':
        case 'message_revisions':
        case 'thread_capability':
        case 'thread_member':
        case 'artifact':
            return `${scope.kind}:${JSON.stringify(scope.thread_id)}`;
        case 'pending_request':
            return `${scope.kind}:${optionalIdentity(scope.workspace_id)}:${optionalIdentity(scope.thread_id)}`;
        case 'sidebar_summary':
            return `${scope.kind}:${JSON.stringify(scope.workspace_id)}:${JSON.stringify(scope.thread_id)}`;
        case 'avatar':
            return `${scope.kind}:${JSON.stringify(scope.principal_id)}`;
        case 'agents_document_content':
            return `${scope.kind}:${JSON.stringify([scope.workspace_id, scope.folder_id ?? null])}`;
        case 'agents_document':
            return `${scope.kind}:${JSON.stringify(scope.workspace_id)}`;
        case 'session':
        case 'navigation':
        case 'provider':
            return scope.kind;
        case 'settings_model_picker':
            return JSON.stringify([scope.kind, scope.picker_id]);
        case 'settings_page':
            return JSON.stringify([scope.kind, scope.page]);
        case 'gateway_setup':
        case 'gateway_destinations':
        case 'profile':
        case 'auth_sessions':
        case 'workflow_review_alert':
        case 'gateway_links':
        case 'device_activation':
        case 'settings':
        case 'administration_operation':
        case 'onboarding_invitation':
            return scope.kind;
    }
};

const assertSchemaVersion = (value: { schema_version: number }): void => {
    if (value.schema_version !== CLIENT_BINDING_SCHEMA_VERSION) {
        throw new Error(`Unsupported Mobile Client schema version: ${value.schema_version}`);
    }
};

const freezeSnapshotValue = <T>(value: T): T => {
    if (typeof value !== 'object' || value === null || Object.isFrozen(value)) {
        return value;
    }
    for (const nested of Object.values(value)) {
        freezeSnapshotValue(nested);
    }
    return Object.freeze(value);
};

const scopedRevision = (snapshot: ClientScopedSnapshotDto): number => snapshot.revisions.scoped;

const isMobileClientRow = (value: unknown): value is MobileClientRow => {
    if (typeof value !== 'object' || value === null) {
        return false;
    }
    const row = value as Record<string, unknown>;
    return (
        typeof row.id === 'string' &&
        typeof row.revision === 'number' &&
        Number.isSafeInteger(row.revision) &&
        row.revision >= 0
    );
};

const memoizeRows = (
    payload: unknown,
    previousRows: Map<string, MobileClientRow>,
    previousPayload: unknown,
): { payload: unknown; rows: Map<string, MobileClientRow> } => {
    if (typeof payload !== 'object' || payload === null) {
        return { payload, rows: new Map() };
    }
    const record = payload as Record<string, unknown>;
    const previous = previousPayload as Record<string, unknown> | null;
    const rows = new Map<string, MobileClientRow>();
    const next = { ...record };
    let rewritten = false;
    for (const field of ['rows', 'members', 'invitations', 'runtimes', 'providers', 'models']) {
        const values = record[field];
        if (!Array.isArray(values) || !values.every(isMobileClientRow)) continue;
        rewritten = true;
        const memoized = values.map((row) => {
            const key = JSON.stringify([field, row.id, row.revision]);
            const stable = previousRows.get(key) ?? freezeSnapshotValue(row);
            rows.set(key, stable);
            return stable;
        });
        const old = previous?.[field];
        next[field] =
            Array.isArray(old) &&
            old.length === memoized.length &&
            old.every((row, i) => row === memoized[i])
                ? old
                : memoized;
    }
    return { payload: rewritten ? next : payload, rows };
};

// A full timeline already has an ID index, so it does not need the generic
// memoization map keyed by serialized [field, id, revision] tuples.
const memoizeTimeline = (payload: unknown, previousPayload: unknown) => {
    if (timelineIndex(payload)) return payload;
    const snapshot = payload as TimelineSnapshot | null;
    if (!Array.isArray(snapshot?.rows) || !snapshot.rows.every(isMobileClientRow)) return payload;
    const previous = timelineIndex(previousPayload);
    const rows = snapshot.rows.map((row) => {
        const old = previous?.get(row.id);
        return old?.revision === row.revision ? old : row;
    });
    if (
        previous &&
        previous.ids.length === rows.length &&
        rows.every((row, i) => previous.ids[i] === row.id && previous.get(row.id) === row)
    ) {
        const { rows: _rows, ...header } = snapshot;
        return previous.attach(freezeSnapshotValue(header));
    }
    const next = { ...snapshot, rows };
    TimelineIndex.register(next);
    return next;
};

// Transport replacement semantics only: every row value and revision comes from Client.
const applyTimelineDelta = (
    previous: unknown,
    snapshot: ClientScopedSnapshotDto,
    delta: TimelineChangeSet,
): object | null => {
    const index = timelineIndex(previous);
    const current = previous as TimelineSnapshot | null | undefined;
    const header = snapshot.payload as Omit<TimelineSnapshot, 'rows'> | null;
    if (
        !current ||
        !header ||
        current.thread_id !== delta.thread_id ||
        header.thread_id !== delta.thread_id ||
        current.revision !== delta.from_revision ||
        current.generation !== delta.generation ||
        header.generation !== delta.generation ||
        header.revision !== delta.to_revision ||
        snapshot.revisions.scoped !== delta.to_revision ||
        delta.to_revision <= delta.from_revision ||
        !index ||
        !Array.isArray(delta.inserted) ||
        !Array.isArray(delta.removed) ||
        !Array.isArray(delta.replaced) ||
        !delta.replaced.every(isMobileClientRow)
    )
        return null;
    if (delta.order == null) {
        if (delta.inserted.length || delta.removed.length) return null;
        const next = index.replace(delta.replaced);
        if (!next) return null;
        for (const row of delta.replaced) freezeSnapshotValue(row);
        return next.attach(freezeSnapshotValue(header));
    }

    if (!Array.isArray(delta.order)) return null;
    const rows = new Map(current.rows.map((row) => [row.id, row]));
    const touched = new Set<string>();
    for (const id of delta.removed) {
        if (touched.has(id) || !rows.delete(id)) return null;
        touched.add(id);
    }
    for (const row of delta.inserted) {
        if (!isMobileClientRow(row) || touched.has(row.id) || rows.has(row.id)) return null;
        touched.add(row.id);
        rows.set(row.id, row);
    }
    for (const row of delta.replaced) {
        const previous = rows.get(row.id);
        if (touched.has(row.id) || !previous || row.revision <= previous.revision) return null;
        touched.add(row.id);
        rows.set(row.id, row);
    }
    const order = delta.order;
    if (
        new Set(order).size !== rows.size ||
        order.length !== rows.size ||
        order.some((id) => !rows.has(id))
    )
        return null;
    return { ...header, rows: order.map((id) => rows.get(id)!) };
};

let processBridge: MobileClientBridge | null = null;

const configuredBridge: MobileClientBridge = {
    releaseScope: (scope) => requireProcessBridge().releaseScope?.(scope),
    acquireScope: (scope) => requireProcessBridge().acquireScope?.(scope),
    shutdown: () => requireProcessBridge().shutdown?.(),
    waitForPublications: (sequence) => {
        const wait = requireProcessBridge().waitForPublications;
        if (!wait) {
            throw new Error('Mobile publication wait is unavailable');
        }
        return wait(sequence);
    },
    dispatch: (request) => requireProcessBridge().dispatch(request),
    snapshot: (scope, afterRevision) => requireProcessBridge().snapshot(scope, afterRevision),
    changes: (scope, maximumItems, afterSequence) =>
        requireProcessBridge().changes(scope, maximumItems, afterSequence),
    completeEffect: (request) => requireProcessBridge().completeEffect(request),
    cancelEffect: (request) => requireProcessBridge().cancelEffect(request),
    resnapshot: (scope, receivedPredecessor, lastAppliedSequence) =>
        requireProcessBridge().resnapshot(scope, receivedPredecessor, lastAppliedSequence),
};

const requireProcessBridge = (): MobileClientBridge => {
    if (!processBridge) {
        throw new Error('Mobile Client binding bridge is not configured');
    }
    return processBridge;
};

export const configureMobileClientBindingBridge = (bridge: MobileClientBridge): void => {
    if (processBridge && processBridge !== bridge) {
        throw new Error('Mobile Client binding bridge is already configured');
    }
    processBridge = bridge;
};

export class MobileClientBinding {
    readonly #bridge: MobileClientBridge;
    readonly #scopes = new Map<string, ScopeState>();
    #processSequence = 0;
    #closed = false;
    #demandGeneration = 0;
    #closeEffects: (() => void) | null = null;
    #effects: ((plans: readonly ClientEffectPlan[]) => void) | null = null;

    attachPlatformEffects(
        deliver: (plans: readonly ClientEffectPlan[]) => void,
        close?: () => void,
    ): () => void {
        if (this.#closed) {
            throw new Error('Mobile Client binding is closed');
        }
        if (this.#effects) {
            throw new Error('Mobile platform effect adapter is already attached');
        }
        this.#effects = deliver;
        this.#closeEffects = close ?? null;
        this.#startDelivery();
        return () => {
            if (this.#effects === deliver) {
                this.#effects = null;
                this.#closeEffects = null;
                close?.();
            }
        };
    }
    #delivery: Promise<void> | null = null;
    #pendingBatch: Promise<ClientProcessChangeBatchDto> | null = null;
    #waitForBatch(): Promise<ClientProcessChangeBatchDto> {
        if (this.#pendingBatch) return this.#pendingBatch;
        const wait = this.#bridge.waitForPublications;
        if (!wait) throw new Error('Mobile publication wait is unavailable');
        const pending = wait(this.#processSequence).finally(() => {
            if (this.#pendingBatch === pending) this.#pendingBatch = null;
        });
        this.#pendingBatch = pending;
        return pending;
    }
    close(): void {
        if (this.#closed) return;
        this.applyProcessBatch({
            schema_version: CLIENT_BINDING_SCHEMA_VERSION,
            sequence: this.#processSequence,
            changes: [],
            effects: [],
            closed: true,
            resnapshot: false,
        });
        this.#bridge.shutdown?.();
    }

    isClosed(): boolean {
        return this.#closed;
    }

    applyProcessBatch(batch: ClientProcessChangeBatchDto): void {
        assertSchemaVersion(batch);
        if (this.#closed) {
            return;
        }
        if (batch.closed) {
            this.#closed = true;
            const close = this.#closeEffects;
            this.#effects = null;
            this.#closeEffects = null;
            close?.();
            const listeners: Listener[] = [];
            for (const state of this.#scopes.values()) {
                state.snapshot = null;
                state.rows.clear();
                listeners.push(...state.listeners);
                state.listeners.clear();
            }
            for (const listener of listeners) {
                listener();
            }
            return;
        }
        if (batch.sequence <= this.#processSequence) {
            this.#effects?.(batch.effects ?? []);
            return;
        }
        let validatedSequence = this.#processSequence;
        let sequenceGap = false;
        for (const change of batch.changes) {
            if (!batch.resnapshot && (change.predecessor ?? 0) !== validatedSequence) {
                sequenceGap = true;
            }
            if (change.sequence <= validatedSequence || change.sequence > batch.sequence) {
                throw new Error('Mobile Client process sequence is invalid');
            }
            const scopes = new Set<string>();
            for (const snapshot of change.snapshots) {
                assertSchemaVersion(snapshot);
                const key = scopeKey(snapshot.scope);
                if (
                    scopes.has(key) ||
                    snapshot.sequence > change.sequence ||
                    (!batch.resnapshot && snapshot.sequence !== change.sequence)
                ) {
                    throw new Error('Mobile Client process snapshot is incoherent');
                }
                scopes.add(key);
            }
            validatedSequence = change.sequence;
        }
        if (validatedSequence !== batch.sequence) {
            throw new Error('Mobile Client process batch watermark is invalid');
        }
        if (sequenceGap) {
            // Recover each retained scope from Client; install all values before observers run.
            const replacements = [...this.#scopes.values()]
                .filter((state) => !state.needsResnapshot)
                .map((state) => {
                    const snapshot = this.#bridge.resnapshot(
                        state.scope,
                        batch.changes[0]?.predecessor ?? null,
                        state.lastAppliedSequence,
                    );
                    if (snapshot) {
                        assertSchemaVersion(snapshot);
                        if (scopeKey(snapshot.scope) !== scopeKey(state.scope))
                            throw new Error('Client resnapshot scope mismatch');
                    }
                    return { state, snapshot };
                });
            const changed = new Set<ScopeState>();
            const restoreHandoff = this.#retainHandoffDelivery();
            try {
                for (const { state, snapshot } of replacements) {
                    const previous = state.snapshot;
                    if (snapshot) this.#applySnapshot(state, snapshot, false);
                    else {
                        state.snapshot = null;
                        state.rows = new Map();
                    }
                    state.lastAppliedSequence = Math.max(
                        state.lastAppliedSequence ?? 0,
                        snapshot?.sequence ?? 0,
                        batch.sequence,
                    );
                    if (state.snapshot !== previous) changed.add(state);
                }
                this.#refreshComposersAfterContent(
                    replacements.map(({ state }) => state),
                    changed,
                );
            } catch (error) {
                restoreHandoff();
                throw error;
            }
            this.#processSequence = batch.sequence;
            this.#effects?.(batch.effects ?? []);
            for (const state of changed) for (const listener of [...state.listeners]) listener();
            return;
        }
        const changed = new Set<ScopeState>();
        const restoreHandoff = this.#retainHandoffDelivery();
        try {
            if (batch.resnapshot) {
                const present = new Set(
                    batch.changes.flatMap((change) =>
                        change.snapshots.map((snapshot) => scopeKey(snapshot.scope)),
                    ),
                );
                // Native filters the batch before its Promise reaches JS. A scope
                // observed during that interval may be absent despite still having
                // a current publication. Confirm omissions with Native before
                // clearing them; install every replacement before notifying React.
                const omitted = [...this.#scopes.values()]
                    .filter(
                        (state) =>
                            !state.needsResnapshot &&
                            !present.has(scopeKey(state.scope)) &&
                            (state.lastAppliedSequence ?? 0) <= batch.sequence,
                    )
                    .map((state) => {
                        const snapshot = this.#bridge.resnapshot(
                            state.scope,
                            null,
                            state.lastAppliedSequence,
                        );
                        if (snapshot) {
                            assertSchemaVersion(snapshot);
                            if (scopeKey(snapshot.scope) !== scopeKey(state.scope))
                                throw new Error('Client resnapshot scope mismatch');
                        }
                        return { state, snapshot };
                    });
                for (const { state, snapshot } of omitted) {
                    const before = state.snapshot;
                    if (snapshot) {
                        this.#applySnapshot(state, snapshot, false);
                        state.lastAppliedSequence = Math.max(
                            state.lastAppliedSequence ?? 0,
                            snapshot.sequence,
                        );
                    } else {
                        state.snapshot = null;
                        state.rows = new Map();
                        state.lastAppliedSequence = batch.sequence;
                    }
                    if (state.snapshot !== before) changed.add(state);
                }
            }
            let predecessor = this.#processSequence;
            for (const change of batch.changes) {
                if (!batch.resnapshot && (change.predecessor ?? 0) !== predecessor) {
                    throw new Error('Mobile Client process sequence gap requires a resnapshot');
                }
                for (const snapshot of change.snapshots) {
                    assertSchemaVersion(snapshot);
                    const state = this.#scopes.get(scopeKey(snapshot.scope));
                    if (!state || state.needsResnapshot) {
                        continue;
                    }
                    const before = state.snapshot;
                    const delta =
                        snapshot.scope.kind === 'timeline'
                            ? change.timeline_changes?.find(
                                  (delta) =>
                                      delta.thread_id ===
                                      (snapshot.scope as Extract<ClientScope, { kind: 'timeline' }>)
                                          .thread_id,
                              )
                            : undefined;
                    if (delta && !batch.resnapshot) {
                        if ((state.lastAppliedSequence ?? 0) >= snapshot.sequence) continue;
                        const payload = applyTimelineDelta(
                            state.snapshot?.payload,
                            snapshot,
                            delta,
                        );
                        if (payload) {
                            this.#applySnapshot(state, { ...snapshot, payload }, false);
                        } else {
                            const fresh = this.#bridge.resnapshot(
                                state.scope,
                                change.predecessor ?? null,
                                state.lastAppliedSequence,
                            );
                            if (fresh) {
                                assertSchemaVersion(fresh);
                                if (scopeKey(fresh.scope) !== scopeKey(state.scope))
                                    throw new Error('Timeline resnapshot scope mismatch');
                                this.#applySnapshot(state, fresh, false);
                            } else {
                                state.snapshot = null;
                                state.rows = new Map();
                            }
                        }
                    } else this.#applySnapshot(state, snapshot, false);
                    state.lastAppliedSequence = Math.max(
                        state.lastAppliedSequence ?? 0,
                        state.snapshot?.sequence ?? 0,
                        snapshot.sequence,
                    );
                    if (before !== state.snapshot) {
                        changed.add(state);
                    }
                }
                predecessor = change.sequence;
            }
            this.#refreshComposersAfterContent(changed, changed);
        } catch (error) {
            restoreHandoff();
            throw error;
        }
        this.#processSequence = batch.sequence;
        this.#effects?.(batch.effects ?? []);
        // Every affected immutable value is installed before any observer runs.
        for (const state of changed) {
            this.#notify([...state.listeners]);
        }
    }

    #startDelivery(): void {
        if (this.#closed || this.#delivery || !this.#bridge.waitForPublications) {
            return;
        }
        const deliver = async () => {
            while (
                !this.#closed &&
                (this.#effects ||
                    [...this.#scopes.values()].some((scope) => scope.listeners.size > 0))
            ) {
                try {
                    const batch = await this.#waitForBatch();
                    this.applyProcessBatch(batch);
                } catch {
                    // A failed bridge call did not advance the applied watermark.
                    // Retrying requests the same ordered batch or a Core resnapshot.
                    await new Promise((resolve) => setTimeout(resolve, 250));
                }
            }
        };
        this.#delivery = deliver().finally(() => {
            this.#delivery = null;
            if (
                !this.#closed &&
                (this.#effects ||
                    [...this.#scopes.values()].some((state) => state.listeners.size > 0))
            )
                this.#startDelivery();
        });
    }

    constructor(bridge: MobileClientBridge = configuredBridge) {
        this.#bridge = bridge;
    }

    async synchronize(): Promise<void> {
        if (this.#closed) {
            return;
        }
        if (!this.#bridge.waitForPublications) {
            throw new Error('Mobile publication wait is unavailable');
        }
        let targetSequence = this.#processSequence;
        for (const state of this.#scopes.values()) {
            if (state.needsResnapshot) continue;
            const snapshot = this.#bridge.snapshot(state.scope, null);
            if (snapshot) {
                assertSchemaVersion(snapshot);
                if (scopeKey(snapshot.scope) !== scopeKey(state.scope)) {
                    throw new Error('Mobile Client snapshot scope does not match its selector');
                }
                targetSequence = Math.max(targetSequence, snapshot.sequence);
            }
        }
        if (targetSequence > this.#processSequence) {
            this.applyProcessBatch(await this.#waitForBatch());
        }
    }

    scope(scope: ClientScope): MobileClientScopeStore {
        return this.#scopeState(scope).store;
    }

    dispatch(request: ClientIntentDispatchDto): ClientTransitionDto {
        assertSchemaVersion(request);
        const transition = this.#bridge.dispatch(request);
        assertSchemaVersion(transition);
        const { intent } = request;
        if (intent.kind === 'composer' && intent.intent.kind === 'edit_text') {
            this.#applyComposerEdit(intent.intent, transition);
        }
        return transition;
    }

    #applyComposerEdit(
        edit: Extract<ComposerIntent, { kind: 'edit_text' }>,
        transition: ClientTransitionDto,
    ): void {
        const scope = { kind: 'composer', thread_id: edit.thread_id } as const;
        const state = this.#scopes.get(scopeKey(scope));
        if (this.#closed || !state || state.needsResnapshot) return;

        const snapshot = transition.composer_edit_snapshot;
        const composer = snapshot?.payload as ComposerPublication | null;
        const current = state.snapshot?.payload as ComposerPublication | null;
        if (
            transition.outcome !== 'changed' ||
            !snapshot ||
            snapshot.schema_version !== CLIENT_BINDING_SCHEMA_VERSION ||
            snapshot.scope?.kind !== 'composer' ||
            snapshot.scope.thread_id !== edit.thread_id ||
            composer?.thread_id !== edit.thread_id ||
            composer.draft_id !== edit.draft_id ||
            (current && current.draft_id !== edit.draft_id) ||
            !Number.isSafeInteger(composer.revision) ||
            composer.revision !== snapshot.revisions?.scoped ||
            !Number.isSafeInteger(snapshot.sequence) ||
            snapshot.sequence <= 0
        ) {
            // Older binaries omit the receipt. A rejected edit may also mean the
            // draft was replaced. Refresh only its owner, never the timeline.
            this.#resnapshot(scope, state, null, state.lastAppliedSequence ?? 0);
            return;
        }

        // This is a full value for one scope. Its change sequence is independent
        // of the command sequence and must not skip other scopes or effects.
        if (snapshot.sequence <= (state.lastAppliedSequence ?? 0)) return;
        state.lastAppliedSequence = snapshot.sequence;
        this.#applySnapshot(state, snapshot);
    }

    completeEffect(request: ClientEffectCompletionDto): ClientTransitionDto {
        assertSchemaVersion(request);
        const transition = this.#bridge.completeEffect(request);
        assertSchemaVersion(transition);
        return transition;
    }

    cancelEffect(request: ClientEffectCancellationDto): ClientTransitionDto {
        assertSchemaVersion(request);
        const transition = this.#bridge.cancelEffect(request);
        assertSchemaVersion(transition);
        return transition;
    }

    #deferredListeners: Set<Listener> | null = null;
    // Scoped changes are drained destructively. An unpublished failed pass must
    // recover through authoritative reads rather than expect those items again.
    #drainNeedsResnapshot = false;
    #notify(listeners: Iterable<Listener>): void {
        observeTurnStartupReceived();
        for (const listener of listeners) {
            if (this.#deferredListeners) this.#deferredListeners.add(listener);
            else listener();
        }
    }
    drain(scope: ClientScope, maximumItems = 64): void {
        if (this.#closed) return;
        const drained = [this.#scopeState(scope)];
        if (this.#deferredListeners) return;
        const listeners = new Set<Listener>();
        this.#deferredListeners = listeners;
        const restoreHandoff = this.#retainHandoffDelivery();
        try {
            this.#drainScope(scope, maximumItems);
            for (const state of this.#scopes.values()) {
                if (state.listeners.size > 0 && scopeKey(state.scope) !== scopeKey(scope)) {
                    this.#drainScope(state.scope, maximumItems);
                    drained.push(state);
                }
            }
            const changed = new Set<ScopeState>();
            this.#refreshComposersAfterContent(drained, changed);
            for (const state of changed) this.#notify([...state.listeners]);
            this.#drainNeedsResnapshot = false;
        } catch (error) {
            restoreHandoff();
            this.#drainNeedsResnapshot = true;
            throw error;
        } finally {
            this.#deferredListeners = null;
        }
        for (const listener of listeners) listener();
    }
    #drainScope(scope: ClientScope, maximumItems: number): void {
        if (!Number.isInteger(maximumItems) || maximumItems < 1 || maximumItems > 256) {
            throw new Error('Mobile Client change batch size must be between 1 and 256');
        }
        const state = this.#scopeState(scope);
        if (state.listeners.size === 0 || this.#drainNeedsResnapshot) {
            this.#resnapshot(scope, state, null, state.lastAppliedSequence ?? 0);
            return;
        }
        const batch = this.#bridge.changes(scope, maximumItems, state.lastAppliedSequence);
        assertSchemaVersion(batch);
        for (const change of batch.changes) {
            if (change.kind === 'resnapshot_required') {
                if (scopeKey(change.scope) !== scopeKey(scope)) {
                    continue;
                }
                this.#resnapshot(scope, state, null, change.latest_sequence);
                continue;
            }

            assertSchemaVersion(change.snapshot);
            if (scopeKey(change.snapshot.scope) !== scopeKey(scope)) {
                continue;
            }
            if (change.snapshot.sequence !== change.sequence) {
                throw new Error('Mobile Client publication sequence does not match its snapshot');
            }
            if (
                state.lastAppliedSequence !== null &&
                change.sequence <= state.lastAppliedSequence
            ) {
                continue;
            }
            const predecessor = change.predecessor ?? null;
            if (predecessor !== state.lastAppliedSequence) {
                this.#resnapshot(scope, state, predecessor, change.sequence);
                continue;
            }
            state.lastAppliedSequence = change.sequence;
            this.#applySnapshot(state, change.snapshot);
        }
    }

    // A covered route keeps its snapshot. Only a focused route needs the
    // initial page, even when several screens subscribe to the same timeline.
    focusTimeline(threadId: string): () => void {
        const state = this.#scopeState({ kind: 'timeline', thread_id: threadId });
        if (state.focusedRoutes++ === 0 && state.listeners.size && !this.#closed)
            this.#setScopeDemand(state, 'visible');
        return () => {
            if (--state.focusedRoutes === 0 && state.listeners.size && !this.#closed)
                this.#setScopeDemand(state, 'prefetch');
        };
    }

    #setScopeDemand(state: ScopeState, demand: 'visible' | 'prefetch' | 'suspended'): void {
        if (
            state.scope.kind !== 'thread' &&
            state.scope.kind !== 'timeline' &&
            state.scope.kind !== 'avatar' &&
            state.scope.kind !== 'task_inbox' &&
            state.scope.kind !== 'task_review' &&
            state.scope.kind !== 'composer' &&
            state.scope.kind !== 'composer_catalog' &&
            state.scope.kind !== 'composer_model_picker' &&
            state.scope.kind !== 'approval_action' &&
            state.scope.kind !== 'message_deletion' &&
            state.scope.kind !== 'message_revisions' &&
            state.scope.kind !== 'turn_cancellation' &&
            state.scope.kind !== 'thread_capability' &&
            state.scope.kind !== 'thread_member' &&
            state.scope.kind !== 'artifact' &&
            state.scope.kind !== 'workspace_tree' &&
            state.scope.kind !== 'mcp' &&
            state.scope.kind !== 'mcp_details' &&
            state.scope.kind !== 'mcp_action' &&
            state.scope.kind !== 'skills' &&
            state.scope.kind !== 'skills_details' &&
            state.scope.kind !== 'skills_action' &&
            state.scope.kind !== 'settings_model_picker' &&
            state.scope.kind !== 'agents_document_content' &&
            state.scope.kind !== 'gateway_setup' &&
            state.scope.kind !== 'gateway_destinations' &&
            state.scope.kind !== 'onboarding_invitation' &&
            state.scope.kind !== 'auth_sessions' &&
            state.scope.kind !== 'profile' &&
            state.scope.kind !== 'gateway_links' &&
            state.scope.kind !== 'device_activation' &&
            state.scope.kind !== 'settings_page' &&
            state.scope.kind !== 'skills_upload'
        )
            return;
        this.dispatch({
            schema_version: 1,
            intent: {
                kind: 'set_scope_demand',
                scope: state.scope,
                demand,
                generation: ++this.#demandGeneration,
            },
        });
    }

    #scopeState(scope: ClientScope): ScopeState {
        const key = scopeKey(scope);
        const existing = this.#scopes.get(key);
        if (existing) {
            return existing;
        }

        if (this.#scopes.size >= 128) {
            const entry = [...this.#scopes.entries()].find(
                ([, value]) => value.listeners.size === 0,
            );
            if (!entry) throw new Error('Mobile Client scope capacity exceeded');
            const [retiredKey, retired] = entry;
            this.#bridge.releaseScope?.(retired.scope);
            retired.snapshot = null;
            retired.rows.clear();
            this.#scopes.delete(retiredKey);
        }
        const state = {} as ScopeState;
        state.scope = scope;
        state.needsResnapshot = false;
        const initialSnapshot = this.#closed ? null : this.#bridge.snapshot(scope, null);
        if (initialSnapshot) {
            assertSchemaVersion(initialSnapshot);
            if (scopeKey(initialSnapshot.scope) !== key) {
                throw new Error('Mobile Client snapshot scope does not match its selector');
            }
        }
        state.snapshot = null;
        state.rows = new Map();
        state.lastAppliedSequence = initialSnapshot?.sequence ?? null;
        state.listeners = new Set();
        state.focusedRoutes = 0;
        state.store = {
            subscribe: (listener) => {
                if (this.#scopes.get(key) !== state)
                    return this.#scopeState(scope).store.subscribe(listener);
                if (this.#closed) {
                    return () => {};
                }
                let subscribed = true;
                const registration = () => {
                    if (subscribed) {
                        listener();
                    }
                };
                const first = state.listeners.size === 0;
                if (first && state.needsResnapshot) {
                    this.#resnapshot(state.scope, state, null, state.lastAppliedSequence ?? 0);
                    state.needsResnapshot = false;
                }
                state.listeners.add(registration);
                if (first) {
                    let acquired = false;
                    try {
                        this.#bridge.acquireScope?.(state.scope);
                        acquired = true;
                        this.#setScopeDemand(
                            state,
                            scope.kind === 'timeline' && !state.focusedRoutes
                                ? 'prefetch'
                                : 'visible',
                        );
                    } catch (error) {
                        state.listeners.delete(registration);
                        state.snapshot = null;
                        state.rows.clear();
                        state.needsResnapshot = true;
                        if (acquired) this.#bridge.releaseScope?.(state.scope);
                        throw error;
                    }
                }
                this.#startDelivery();
                return () => {
                    if (!subscribed) {
                        return;
                    }
                    subscribed = false;
                    state.listeners.delete(registration);
                    if (this.#closed) return;
                    if (state.listeners.size === 0) {
                        try {
                            this.#setScopeDemand(state, 'suspended');
                        } finally {
                            try {
                                this.#bridge.releaseScope?.(state.scope);
                            } finally {
                                state.snapshot = null;
                                state.rows.clear();
                                state.lastAppliedSequence = null;
                                state.needsResnapshot = true;
                            }
                        }
                    }
                };
            },
            getSnapshot: () => this.#scopes.get(key)?.snapshot ?? null,
        };
        if (initialSnapshot) {
            this.#applySnapshot(state, initialSnapshot, false);
        }
        const changed = new Set<ScopeState>();
        this.#refreshComposersAfterContent([state], changed);
        this.#scopes.set(key, state);
        for (const composer of changed) this.#notify([...composer.listeners]);
        return state;
    }

    // A mandatory Send handoff read can fail after other values were installed.
    // Keep the existing observer batch retryable: restore its unpublished values
    // and fences before propagating that error. This local array retains existing
    // immutable values/maps by reference, bounded by the existing 128 scopes.
    #retainHandoffDelivery(): () => void {
        const retained = [...this.#scopes.values()].map((state) => ({
            state,
            snapshot: state.snapshot,
            rows: state.rows,
            sequence: state.lastAppliedSequence,
        }));
        return () => {
            for (const { state, snapshot, rows, sequence } of retained) {
                state.snapshot = snapshot;
                state.rows = rows;
                state.lastAppliedSequence = sequence;
            }
        };
    }

    // Core retires Composer preparing before publishing optimistic content. A
    // separate native content read can overtake an earlier Composer read, even
    // in recovery. Read each retained matching Composer once after content and
    // install all values before observers/effects. No cross-scope sequence equality
    // is required, and the fresh value may already describe a different Send.
    #refreshComposersAfterContent(
        states: Iterable<Pick<ScopeState, 'scope' | 'snapshot'>>,
        changed: Set<ScopeState>,
    ): void {
        if (this.#closed) return;
        const composers = new Map<ScopeState, number>();
        for (const state of states) {
            if (state.scope.kind !== 'thread' && state.scope.kind !== 'timeline') continue;
            const composer = this.#scopes.get(
                scopeKey({ kind: 'composer', thread_id: state.scope.thread_id }),
            );
            if (composer && !composer.needsResnapshot)
                composers.set(
                    composer,
                    Math.max(composers.get(composer) ?? 0, state.snapshot?.sequence ?? 0),
                );
        }
        for (const [composer, contentSequence] of composers) {
            const snapshot = this.#bridge.snapshot(composer.scope, null);
            const previous = composer.snapshot;
            if (snapshot) {
                assertSchemaVersion(snapshot);
                if (scopeKey(snapshot.scope) !== scopeKey(composer.scope))
                    throw new Error('Mobile Client Composer snapshot scope mismatch');
                this.#applySnapshot(composer, snapshot, false);
                composer.lastAppliedSequence = Math.max(
                    composer.lastAppliedSequence ?? 0,
                    snapshot.sequence,
                );
            } else {
                composer.snapshot = null;
                composer.rows = new Map();
                // An absent value read after content also fences publications
                // queued before that content, without inventing a Composer value.
                composer.lastAppliedSequence = Math.max(
                    composer.lastAppliedSequence ?? 0,
                    contentSequence,
                );
            }
            if (composer.snapshot !== previous) changed.add(composer);
        }
    }

    #resnapshot(
        scope: ClientScope,
        state: ScopeState,
        predecessor: number | null,
        receivedSequence: number,
    ): void {
        const snapshot = this.#bridge.resnapshot(scope, predecessor, state.lastAppliedSequence);
        if (snapshot) {
            assertSchemaVersion(snapshot);
            if (scopeKey(snapshot.scope) !== scopeKey(scope)) {
                throw new Error('Mobile Client resnapshot scope does not match its selector');
            }
            const changed = new Set<ScopeState>();
            if (!this.#deferredListeners)
                this.#refreshComposersAfterContent([{ scope, snapshot }], changed);
            // Preserve the newer fence if this is an older recovery response.
            state.lastAppliedSequence = Math.max(state.lastAppliedSequence ?? 0, snapshot.sequence);
            this.#applySnapshot(state, snapshot);
            for (const composer of changed) this.#notify([...composer.listeners]);
        } else {
            // Absence invalidates the value, not the delivery watermark. Older
            // queued publications must not restore a removed snapshot.
            state.lastAppliedSequence = Math.max(state.lastAppliedSequence ?? 0, receivedSequence);
            if (state.snapshot) {
                state.snapshot = null;
                state.rows = new Map();
                this.#notify([...state.listeners]);
            }
        }
    }

    #applySnapshot(state: ScopeState, snapshot: ClientScopedSnapshotDto, notify = true): void {
        if ((state.lastAppliedSequence ?? 0) > snapshot.sequence) return;
        if (state.snapshot && scopedRevision(state.snapshot) >= scopedRevision(snapshot)) {
            return;
        }
        const previousGeneration = (state.snapshot?.payload as { generation?: number } | null)
            ?.generation;
        const incomingGeneration = (snapshot.payload as { generation?: number } | null)?.generation;
        const sameGeneration = previousGeneration === incomingGeneration;
        const previous = sameGeneration ? state.snapshot?.payload : null;
        let payload = snapshot.payload;
        if (state.scope.kind === 'timeline') {
            payload = memoizeTimeline(payload, previous);
        } else {
            const memoized = memoizeRows(
                payload,
                sameGeneration ? state.rows : new Map(),
                previous,
            );
            state.rows = memoized.rows;
            payload = memoized.payload;
        }
        state.snapshot = freezeSnapshotValue({ ...snapshot, payload });
        if (notify) {
            this.#notify([...state.listeners]);
        }
    }
}

export const mobileClientBinding = new MobileClientBinding();
