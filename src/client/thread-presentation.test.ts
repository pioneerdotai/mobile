import { describe, expect, mock, spyOn, test } from 'bun:test';
import wire from './fixtures/thread-presentation-wire.json';
import acceptedRows from './fixtures/thread-presentation-rows.json';
import type {
    ClientProcessChangeBatchDto,
    TimelineChangeSet,
} from './generated/client_process_change_batch_dto';
import type { ClientScopedSnapshotDto } from './generated/client_scoped_snapshot_dto';
import type { TimelineSnapshot } from './generated/timeline_snapshot';
import { timelineIndex } from './timeline-index';
import { MobileClientBinding, type MobileClientBridge } from './mobile-client-binding';

mock.module('@/locale/i18n', () => ({ default: { t: (key: string) => key } }));
const { localizeTimelineRow } = await import('@/services/threads/conversation/localization');

const fixture = (initial = wire.initial as ClientScopedSnapshotDto) => {
    let replacement = wire.next as ClientScopedSnapshotDto | null;
    let resnapshots = 0;
    const bridge: MobileClientBridge = {
        snapshot: (scope) => (scope.kind === 'timeline' ? initial : null),
        resnapshot: () => {
            resnapshots++;
            return replacement;
        },
        dispatch: () => ({ schema_version: 1, sequence: 0, outcome: 'changed', effects: [] }),
        changes: () => ({ schema_version: 1, changes: [] }),
        completeEffect: () => {
            throw new Error('unused');
        },
        cancelEffect: () => {
            throw new Error('unused');
        },
    };
    const binding = new MobileClientBinding(bridge);
    const store = binding.scope({ kind: 'timeline', thread_id: 'a' });
    binding.applyProcessBatch({
        schema_version: 1,
        closed: false,
        effects: [],
        sequence: wire.initial.sequence,
        resnapshot: true,
        changes: [
            {
                sequence: wire.initial.sequence,
                predecessor: null,
                snapshots: [wire.initial as ClientScopedSnapshotDto],
                timeline_changes: [],
            },
        ],
    });
    return {
        binding,
        bridge,
        store,
        resnapshots: () => resnapshots,
        setReplacement: (value: ClientScopedSnapshotDto | null) => {
            replacement = value;
        },
    };
};

describe('shared timeline publication', () => {
    test('applies the actual Rust/FFI ordered batch and retains every unchanged row', () => {
        const f = fixture();
        const first = f.store.getSnapshot()!;
        const rows = (first.payload as TimelineSnapshot).rows;
        let notifications = 0;
        const unsubscribe = f.store.subscribe(() => notifications++);
        f.binding.applyProcessBatch(wire.batch as ClientProcessChangeBatchDto);
        const next = f.store.getSnapshot()!;
        const nextRows = (next.payload as TimelineSnapshot).rows;
        expect(next).toEqual(wire.next as ClientScopedSnapshotDto);
        expect(notifications).toBe(1);
        expect(nextRows[0]).not.toBe(rows[0]);
        for (let ix = 1; ix < rows.length; ix++) expect(nextRows[ix]).toBe(rows[ix]);
        f.binding.applyProcessBatch(wire.batch as ClientProcessChangeBatchDto);
        expect(f.store.getSnapshot()).toBe(next);
        expect(notifications).toBe(1);
        expect(f.resnapshots()).toBe(0);
        unsubscribe();
    });

    test('shares order across pages and skipped revisions without mutating older snapshots', () => {
        const seed = (wire.initial.payload as unknown as TimelineSnapshot).rows[0];
        const rows = Array.from({ length: 150 }, (_, i) => ({ ...seed, id: String(i) }));
        const f = fixture({
            ...wire.initial,
            payload: { ...wire.initial.payload, rows },
        } as ClientScopedSnapshotDto);
        const first = f.store.getSnapshot()!.payload as TimelineSnapshot;
        const index = timelineIndex(first)!;
        const change = (revision: number, positions: number[]) => {
            const sequence = wire.initial.sequence + revision - 1;
            return {
                sequence,
                predecessor: sequence - 1,
                snapshots: [
                    {
                        ...wire.header,
                        sequence,
                        revisions: { ...wire.header.revisions, scoped: revision },
                        payload: { ...wire.header.payload, revision },
                    } as ClientScopedSnapshotDto,
                ],
                timeline_changes: [
                    {
                        ...wire.delta,
                        from_revision: revision - 1,
                        to_revision: revision,
                        replaced: positions.map((i) => ({ ...rows[i], revision })),
                    } as TimelineChangeSet,
                ],
            };
        };
        const publish = (...changes: ReturnType<typeof change>[]) =>
            f.binding.applyProcessBatch({
                ...wire.batch,
                sequence: changes.at(-1)!.sequence,
                changes,
            });
        const observed: TimelineSnapshot[] = [];
        const unsubscribe = f.store.subscribe(() => {
            observed.push(f.store.getSnapshot()!.payload as TimelineSnapshot);
        });
        publish(change(2, [0, 63, 64]), change(3, [64, 149]));
        expect(observed).toHaveLength(1);
        const second = observed[0];
        const next = timelineIndex(second)!;
        expect(next.ids).toBe(index.ids);
        const changed: number[] = [];
        next.someChanged(index, (row, position) => {
            expect(row).toBe(next.get(String(position))!);
            changed.push(position);
            return false;
        });
        expect(changed).toEqual([0, 63, 64, 149]);
        publish(change(4, [149]));
        publish(change(5, []));
        expect(observed[2].rows).toBe(observed[1].rows);
        expect(observed[2].rows[149].revision).toBe(4);
        expect(second.rows[149].revision).toBe(3);
        expect(second.rows[0].revision).toBe(2);
        expect(second.rows[65]).toBe(first.rows[65]);
        expect(first.rows[0].revision).toBe(1);
        expect(Object.isFrozen(second.rows)).toBe(true);
        expect(Object.isFrozen(second.rows[64].content)).toBe(true);
        expect(JSON.parse(JSON.stringify(second)).rows).toEqual(second.rows);
        expect(f.resnapshots()).toBe(0);
        unsubscribe();
    });

    test('restores the index and delivery fence after a failed composer read and retries once', () => {
        const f = fixture();
        f.binding.scope({ kind: 'composer', thread_id: 'a' });
        const before = f.store.getSnapshot();
        const index = timelineIndex(before!.payload)!;
        let notifications = 0;
        const unsubscribe = f.store.subscribe(() => notifications++);
        const read = spyOn(f.bridge, 'snapshot').mockImplementationOnce(() => {
            throw new Error('composer read failed');
        });
        const batch = wire.batch as ClientProcessChangeBatchDto;
        try {
            expect(() => f.binding.applyProcessBatch(batch)).toThrow('composer read failed');
            expect(f.store.getSnapshot()).toBe(before);
            expect(timelineIndex(f.store.getSnapshot()!.payload)).toBe(index);
            expect(index.get('user')!.revision).toBe(1);
            expect(notifications).toBe(0);
            f.binding.applyProcessBatch(batch);
            expect(f.store.getSnapshot()).toEqual(wire.next as ClientScopedSnapshotDto);
            expect(notifications).toBe(1);
            expect(f.resnapshots()).toBe(0);
        } finally {
            read.mockRestore();
            unsubscribe();
        }
    });

    test('reindexes insertion, removal and reordering before the next replacement', () => {
        const f = fixture();
        const initial = f.store.getSnapshot()!.payload as TimelineSnapshot;
        const batch = structuredClone(wire.batch) as ClientProcessChangeBatchDto;
        const delta = batch.changes.at(-1)!.timeline_changes![0];
        delta.removed = ['deleted'];
        delta.inserted = [{ ...initial.rows[1], id: 'new' }];
        delta.order = [
            ...initial.rows
                .map((row) => row.id)
                .filter((id) => id !== 'deleted')
                .reverse(),
            'new',
        ];
        f.binding.applyProcessBatch(batch);
        const ordered = f.store.getSnapshot()!.payload as TimelineSnapshot;
        expect(ordered.rows.map((row) => row.id)).toEqual(delta.order);
        expect(timelineIndex(ordered)!.ids).not.toBe(timelineIndex(initial)!.ids);
        expect(timelineIndex(ordered)!.get('deleted')).toBeUndefined();
        const sequence = batch.sequence + 1;
        const update = {
            ...delta,
            inserted: [],
            removed: [],
            from_revision: 2,
            to_revision: 3,
            order: null,
            replaced: [{ ...delta.inserted[0], revision: 3 }],
        };
        const header = batch.changes.at(-1)!.snapshots[0];
        f.binding.applyProcessBatch({
            ...batch,
            sequence,
            changes: [
                {
                    predecessor: batch.sequence,
                    sequence,
                    timeline_changes: [update],
                    snapshots: [
                        {
                            ...header,
                            sequence,
                            revisions: { ...header.revisions, scoped: 3 },
                            payload: { ...wire.header.payload, revision: 3 },
                        },
                    ],
                },
            ],
        });
        const last = f.store.getSnapshot()!.payload as TimelineSnapshot;
        expect(last.rows.at(-1)).toEqual(update.replaced[0]);
        expect(last.rows[0]).toBe(initial.rows.at(-1)!);
        expect(f.resnapshots()).toBe(0);
    });

    test('keeps the pinned image in a final answer after snapshot replay', () => {
        const { rows } = wire.initial.payload as unknown as TimelineSnapshot;
        const row = rows.find((item) => item.content?.kind === 'AgentMessage')!;
        const artifact = {
            artifact_id: 'image-1',
            version_id: 'version-1',
            display_name: 'result.png',
            kind: 'generated_image',
            status: 'ready',
        } as const;
        expect(
            localizeTimelineRow({
                ...row,
                content: {
                    ...row.content!,
                    text: '',
                    attachments: [{ id: 'image-1', title: 'result.png', kind: 'image', artifact }],
                },
            }),
        ).toMatchObject({ type: 'assistant-message', generatedImages: [artifact] });
    });

    test('keeps the pinned video in a final answer after snapshot replay', () => {
        const { rows } = wire.initial.payload as unknown as TimelineSnapshot;
        const row = rows.find((item) => item.content?.kind === 'AgentMessage')!;
        const artifact = {
            artifact_id: 'video-1',
            version_id: 'version-1',
            display_name: 'result.mp4',
            kind: 'video',
            status: 'ready',
        } as const;
        expect(
            localizeTimelineRow({
                ...row,
                content: {
                    ...row.content!,
                    text: '',
                    attachments: [{ id: 'video-1', title: 'result.mp4', kind: 'video', artifact }],
                },
            }),
        ).toMatchObject({ type: 'assistant-message', generatedVideos: [artifact] });
    });

    test('preserves the Work disclosure state and row ID across detail updates', () => {
        const snapshot = wire.initial.payload as unknown as TimelineSnapshot;
        for (const index of [3, 4, 5, 6, 7, 8, 9, 10]) {
            const row = snapshot.rows[index]!;
            for (const workDetail of ['collapsed', 'loading', 'open'] as const) {
                const localized = localizeTimelineRow({
                    ...row,
                    item: { ...row.item!, opaque_meta: { workDetail } },
                });
                expect(localized.key).toBe(row.id);
                expect(localized.workDetail).toBe(workDetail);
            }
        }
    });

    test('localizes Client row kinds without a source aggregate or render fingerprint', () => {
        const snapshot = wire.initial.payload as unknown as TimelineSnapshot;
        const rows = snapshot.rows.map(localizeTimelineRow);
        expect(rows.map((row) => row.type)).toEqual([
            'user-message',
            'user-message',
            'work-group',
            'reasoning',
            'system-event',
            'command-execution',
            'file-change',
            'tool-call',
            'tool-call',
            'tool-call',
            'tool-call',
            'assistant-message',
            'task-anchor',
            'pending-request',
            'running',
        ]);
        expect(rows[0]).toMatchObject({
            key: snapshot.rows[0]!.id,
            text: 'initial',
            presentationRevision: 1,
        });
        expect(rows[1]).toMatchObject({ text: '', deleted: true, attachments: [] });
        expect(rows[2]).toMatchObject({ type: 'work-group', turnId: 'work', state: 'completed' });
        expect(rows[5]).toMatchObject({
            command: 'printf hello',
            outputPreview: 'hello\nworld    !',
            terminalText: '$ printf hello\nhello\nworld    !',
        });
        expect(rows[8]).toMatchObject({ host: 'example.test:8443' });
        expect(rows[14]).toMatchObject({ startedAtUnixMs: 1000, elapsedLabel: null });
        expect(rows.every((row) => !('renderFingerprint' in row))).toBe(true);
    });

    test('keeps every pending insertion position from the direct Rust/FFI fixture', () => {
        for (const fixture of Object.values(wire.pending_positions)) {
            const snapshot = fixture.snapshot.payload as unknown as TimelineSnapshot;
            expect(
                snapshot.rows
                    .map(localizeTimelineRow)
                    .map((row) =>
                        row.type === 'pending-request'
                            ? 'pending'
                            : row.type === 'running'
                              ? 'running'
                              : 'user',
                    ),
            ).toEqual(fixture.expected as ('user' | 'running' | 'pending')[]);
        }
    });

    test('matches the committed shell row output captured before migration', () => {
        const timezone = process.env.TZ;
        process.env.TZ = 'Europe/Moscow';
        const clock = spyOn(Date, 'now').mockReturnValue(1000);
        try {
            const rows = (wire.initial.payload as unknown as TimelineSnapshot).rows
                .map(localizeTimelineRow)
                .map((row) => {
                    const value = { ...row };
                    delete value.presentationRevision;
                    delete value.presentationLocale;
                    delete value.semanticWorkItem;
                    // HTML publications were added after this historical shell fixture.
                    if (value.type === 'assistant-message') {
                        expect(value.htmlPublications).toEqual([]);
                        delete value.htmlPublications;
                    }
                    return value;
                });
            // The historical shell predates work status and generated media.
            expect(rows).toEqual(
                acceptedRows.map((row) => {
                    if (row.type === 'work-group') return { ...row, state: 'completed' };
                    if (row.type === 'assistant-message') {
                        return {
                            ...row,
                            generatedImages: [],
                            generatedAudio: [],
                            generatedVideos: [],
                        };
                    }
                    return row;
                }) as unknown as typeof rows,
            );
        } finally {
            clock.mockRestore();
            if (timezone === undefined) delete process.env.TZ;
            else process.env.TZ = timezone;
        }
    });

    test('keeps the task run address and labels only linked cards with the gateway', () => {
        const rows = (wire.initial.payload as unknown as TimelineSnapshot).rows;
        const card = rows.find((row) => row.id === 'task-block');
        if (card?.item?.item.type !== 'task') throw new Error('Missing task fixture');
        const task = card.item.item;
        expect(localizeTimelineRow(card)).toMatchObject({
            type: 'task-anchor',
            title: task.title,
        });
        const childThreadId = 'linked/ref/run';
        const linked = { referenceId: 'ref', runId: 'run', gatewayName: 'oskin1' };
        for (const attachment of ['attached', 'detached'] as const) {
            expect(
                localizeTimelineRow({
                    ...card,
                    item: {
                        ...card.item,
                        item: { ...task, linked, childThreadId, runId: 'run', attachment },
                    },
                }),
            ).toMatchObject({
                type: 'task-anchor',
                itemId: card.item.id,
                taskId: task.taskId,
                title: `${task.title} · oskin1`,
                childThreadId,
                runId: 'run',
            });
        }
    });

    test('maps both retained coalesced row variants directly from their semantic tokens', () => {
        for (const kind of ['CompletedTaskTools', 'RepeatedTaskWait'] as const) {
            const snapshot = {
                ...wire.initial.payload.rows[2]!,
                id: 'coalesced',
                turn_id: 'turn',
                item: null,
                content: null,
                value: {
                    Timeline: {
                        key: 'coalesced',
                        author: null,
                        kind: {
                            CoalescedTools: {
                                toggle_key: 'turn-work-group::turn',
                                count: 3,
                                is_open: true,
                                kind,
                            },
                        },
                    },
                },
            } as TimelineSnapshot['rows'][number];
            expect(localizeTimelineRow(snapshot)).toMatchObject({
                type: 'tool-group',
                key: 'coalesced',
                turnId: 'turn',
                count: 3,
                expanded: true,
                items: [],
                kind: kind === 'CompletedTaskTools' ? 'completedTaskTools' : 'repeatedTaskWait',
            });
        }
    });

    test('recovers a process sequence gap by replacing the affected scope', () => {
        const f = fixture();
        const batch = structuredClone(wire.batch) as ClientProcessChangeBatchDto;
        batch.changes[0]!.predecessor = batch.changes[0]!.predecessor! + 1;
        f.binding.applyProcessBatch(batch);
        expect(f.resnapshots()).toBe(1);
        expect(f.store.getSnapshot()).toEqual(wire.next as ClientScopedSnapshotDto);
    });

    test('revision gaps, wrong generations and malformed membership use a scoped resnapshot', () => {
        const corruptions = [
            (delta: TimelineChangeSet) => {
                delta.replaced.push(delta.replaced[0]);
            },
            (delta: TimelineChangeSet) => {
                delta.replaced[0].revision = 1;
            },
            (delta: TimelineChangeSet) => {
                delta.replaced[0].id = 'unknown';
            },
            (delta: TimelineChangeSet) => {
                delta.replaced[0].revision = -1;
            },
            (delta: TimelineChangeSet) => {
                delta.from_revision = 99;
            },
            (delta: TimelineChangeSet) => {
                delta.generation++;
            },
            (delta: TimelineChangeSet) => {
                delta.order = Array(wire.initial.payload.rows.length).fill(
                    wire.initial.payload.rows[0]!.id,
                );
            },
            (delta: TimelineChangeSet) => {
                delta.removed = ['missing-row'];
            },
            (delta: TimelineChangeSet) => {
                delta.inserted = [delta.replaced[0]!];
            },
        ];
        for (const corrupt of corruptions) {
            const f = fixture();
            const batch = structuredClone(wire.batch) as ClientProcessChangeBatchDto;
            corrupt(batch.changes.at(-1)!.timeline_changes![0]!);
            f.binding.applyProcessBatch(batch);
            expect(f.resnapshots()).toBe(1);
            expect(f.store.getSnapshot()).toEqual(wire.next as ClientScopedSnapshotDto);
        }
    });
});
