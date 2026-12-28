import type { TimelineRowSnapshot, TimelineSnapshot } from './generated/timeline_snapshot';

// The index belongs to an immutable publication. Restoring a previous snapshot
// on a failed batch also restores its order, row values and lookup table.
const indexes = new WeakMap<object, TimelineIndex>();
const PAGE_SIZE = 64;

export const timelineIndex = (payload: unknown) =>
    payload && typeof payload === 'object' ? indexes.get(payload) : undefined;

export class TimelineIndex {
    private flat?: TimelineRowSnapshot[];

    private constructor(
        readonly ids: readonly string[],
        private readonly positions: ReadonlyMap<string, number>,
        private readonly pages: readonly TimelineRowSnapshot[][],
    ) {}

    static register(snapshot: TimelineSnapshot) {
        const { rows } = snapshot;
        const ids = rows.map((row) => row.id);
        const positions = new Map<string, number>();
        ids.forEach((id, index) => positions.set(id, index));
        if (positions.size !== ids.length) return;
        const pages: TimelineRowSnapshot[][] = [];
        for (let i = 0; i < rows.length; i += PAGE_SIZE) pages.push(rows.slice(i, i + PAGE_SIZE));
        const index = new TimelineIndex(Object.freeze(ids), positions, pages);
        index.flat = rows;
        indexes.set(snapshot, index);
    }

    get(id: string) {
        const index = this.positions.get(id);
        return index === undefined
            ? undefined
            : this.pages[Math.floor(index / PAGE_SIZE)][index % PAGE_SIZE];
    }

    hasUserMessage(turnId: string) {
        // Voice commits normally resolve near the tail. Don't flatten the
        // publication to check for one pending turn.
        for (let i = this.pages.length - 1; i >= 0; i--) {
            if (
                this.pages[i].some(
                    (row) => row.content?.kind === 'UserMessage' && row.item?.turn_id === turnId,
                )
            )
                return true;
        }
        return false;
    }

    // Only the page directory and touched pages are copied. No link to the
    // previous revision is retained, even for long streams of token updates.
    replace(rows: readonly TimelineRowSnapshot[]): TimelineIndex | null {
        if (!rows.length) return this;
        const pages = this.pages.slice();
        for (const row of rows) {
            const index = this.positions.get(row.id);
            if (index === undefined) return null;
            const page = Math.floor(index / PAGE_SIZE);
            const offset = index % PAGE_SIZE;
            const previous = this.pages[page][offset];
            if (pages[page][offset] !== previous || row.revision <= previous.revision) return null;
            if (pages[page] === this.pages[page]) pages[page] = pages[page].slice();
            pages[page][offset] = row;
        }
        return new TimelineIndex(this.ids, this.positions, pages);
    }

    // Compare with the last rendered snapshot, which may be several batches behind.
    someChanged(
        previous: TimelineIndex,
        predicate: (row: TimelineRowSnapshot, index: number) => boolean,
    ) {
        if (this.ids !== previous.ids) return true;
        if (this === previous) return false;
        return this.pages.some(
            (page, i) =>
                page !== previous.pages[i] &&
                page.some(
                    (row, j) => row !== previous.pages[i][j] && predicate(row, i * PAGE_SIZE + j),
                ),
        );
    }

    // Preserve the wire DTO for serialization and consumers that explicitly
    // request the full array. Indexed readers never need to flatten a delta.
    attach(header: object) {
        const index = this;
        const payload = Object.freeze({
            ...header,
            get rows() {
                if (!index.flat) {
                    index.flat = index.pages.flat();
                    Object.freeze(index.flat);
                }
                return index.flat;
            },
        });
        indexes.set(payload, this);
        return payload;
    }
}
