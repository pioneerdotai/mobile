import type { MobileStartupOutcome } from './mobile-startup';
import { sameStartupScope, type StartupTreeScope } from './mobile-startup-readiness';

type Milestone =
    | 'route'
    | 'bridge_begin'
    | 'bridge_end'
    | 'snapshot'
    | 'page_ready'
    | 'first_rows'
    | 'first_empty'
    | 'input_ready'
    | 'authorization'
    | 'runtime'
    | 'selection'
    | 'composer_ready';
type OpeningDetail = {
    key: number;
    origin: 'tap' | 'focus';
    cached?: boolean;
    surface?: 'root' | 'child' | 'pioneer' | 'draft';
    mode?: 'message' | 'cli' | 'api';
    timings: Partial<Record<Milestone, number>>;
};

export type ThreadOpeningSample = {
    kind: 'thread_open';
    started_at_unix_ms: number;
    duration_ms: number;
    outcome: MobileStartupOutcome;
    stages: [];
    opening: OpeningDetail;
};
type Attempt = {
    token: number;
    target: string;
    scope: StartupTreeScope;
    started: number;
    wall: number;
    claimed: boolean;
    detail: OpeningDetail;
    awaitFrame?: boolean;
    completed?: { at: number; outcome: MobileStartupOutcome };
};

// One in-flight navigation, no retained history and no feature demand.
export class ThreadOpeningTimeline {
    private readonly listeners = new Set<() => void>();
    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };
    isCurrent = (token: number | null): boolean => token !== null && this.current?.token === token;
    private sequence = 0;
    private current: Attempt | null = null;
    private deadline: ReturnType<typeof setTimeout> | null = null;
    constructor(
        private readonly record: (sample: ThreadOpeningSample) => void,
        private readonly now = () => performance.now(),
        private readonly wall = () => Date.now(),
    ) {}

    begin(target: string, scope: StartupTreeScope): number {
        if (this.current) this.finish(this.current.token, 'cancelled');
        const token = ++this.sequence;
        this.current = {
            token,
            target,
            scope,
            started: this.now(),
            wall: this.wall(),
            claimed: false,
            detail: {
                // Local telemetry only. No thread, account, route or device identifiers.
                key: 1 + Math.floor(Math.random() * (Number.MAX_SAFE_INTEGER - 1)),
                origin: 'tap',
                timings: {},
            },
        };
        this.deadline = setTimeout(() => this.finish(token, 'cancelled'), 590_000);
        for (const listener of this.listeners) listener();
        return token;
    }
    claim(target: string, scope: StartupTreeScope): number {
        const pending = this.current;
        const token =
            pending &&
            !pending.claimed &&
            pending.target === target &&
            sameStartupScope(pending.scope, scope)
                ? pending.token
                : this.begin(target, scope);
        this.current!.claimed = true;
        if (pending?.token !== token) this.current!.detail.origin = 'focus';
        this.mark(token, 'route');
        return token;
    }
    confirmTarget(token: number, target: string): void {
        if (this.current?.token === token && !this.current.claimed) this.current.target = target;
    }
    navigationKey(target: string): number | undefined {
        return this.current?.target === target ? this.current.detail.key : undefined;
    }
    bridge(target: string): { opening_key?: number } {
        const attempt = this.current;
        if (!attempt || attempt.target !== target) return {};
        this.mark(attempt.token, 'bridge_begin');
        return { opening_key: attempt.detail.key };
    }
    bridgeEnd(key?: number): void {
        if (key !== undefined && this.current?.detail.key === key)
            this.mark(this.current.token, 'bridge_end');
    }
    mark(token: number, name: Milestone): void {
        const attempt = this.current;
        if (!attempt || attempt.token !== token) return;
        attempt.detail.timings[name] ??= Math.max(
            0,
            Math.min(590_000, this.now() - attempt.started),
        );
    }
    retained(target: string, cached: boolean): void {
        if (this.current?.target === target) this.current.detail.cached ??= cached;
    }
    screen(token: number, mode: OpeningDetail['mode'], surface: OpeningDetail['surface']): void {
        const attempt = this.current;
        if (!attempt || attempt.token !== token) return;
        attempt.detail.mode = mode;
        attempt.detail.surface = surface;
        attempt.awaitFrame = true;
    }
    frame(token: number, empty: boolean): void {
        const attempt = this.current;
        if (
            !attempt ||
            attempt.token !== token ||
            attempt.detail.timings.first_rows !== undefined ||
            attempt.detail.timings.first_empty !== undefined
        )
            return;
        this.mark(token, empty ? 'first_empty' : 'first_rows');
        if (attempt.completed) this.finish(token, attempt.completed.outcome);
    }
    observe(
        token: number,
        scope: StartupTreeScope,
        outcome: MobileStartupOutcome | null,
        sendReady = false,
    ): void {
        const attempt = this.current;
        if (attempt?.token !== token) return;
        if (!sameStartupScope(attempt.scope, scope)) return this.finish(token, 'cancelled');
        if (sendReady) this.mark(token, 'composer_ready');
        if (outcome && !attempt.completed) {
            const awaitingFrame =
                attempt.awaitFrame &&
                attempt.detail.timings.first_rows === undefined &&
                attempt.detail.timings.first_empty === undefined;
            if (awaitingFrame && outcome !== 'cancelled' && outcome !== 'authentication_required') {
                // Keep the original readiness duration. Only telemetry awaits a frame.
                attempt.completed = { at: this.now(), outcome };
                if (this.deadline !== null) clearTimeout(this.deadline);
                this.deadline = setTimeout(() => this.finish(token, outcome), 1500);
            } else this.finish(token, outcome);
        }
    }
    finish(token: number, outcome: MobileStartupOutcome): void {
        const attempt = this.current;
        if (!attempt || attempt.token !== token) return;
        const finishedAt = attempt.completed?.at ?? this.now();
        outcome = attempt.completed?.outcome ?? outcome;
        this.current = null;
        if (this.deadline !== null) clearTimeout(this.deadline);
        this.deadline = null;
        for (const listener of this.listeners) listener();
        if (finishedAt - attempt.started > 590_000) outcome = 'cancelled';
        this.record({
            kind: 'thread_open',
            started_at_unix_ms: attempt.wall,
            duration_ms: Math.min(590_000, Math.max(0, finishedAt - attempt.started)),
            outcome,
            stages: [],
            opening: attempt.detail,
        });
    }
}
