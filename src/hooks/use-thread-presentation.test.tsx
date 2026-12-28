import React from 'react';
import { describe, expect, it, jest } from '@jest/globals';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import wire from '@/client/fixtures/thread-presentation-wire.json';
import type { ClientScopedSnapshotDto } from '@/client/generated/client_scoped_snapshot_dto';
import type { TimelineSnapshot } from '@/client/generated/timeline_snapshot';
import type { ClientProcessChangeBatchDto } from '@/client/generated/client_process_change_batch_dto';
import { useThreadPresentation, useThreadRow } from './use-thread-presentation';

let mockLanguage = 'en';
const mockListeners = new Set<() => void>();
let mockPublication = wire.initial as unknown as ClientScopedSnapshotDto;
const mockStore = {
    subscribe: (listener: () => void) => {
        mockListeners.add(listener);
        return () => {
            mockListeners.delete(listener);
        };
    },
    getSnapshot: () => mockPublication,
};
const mockThreadStores = new Map<string, typeof mockStore>();
jest.mock('@/client/mobile-client-binding', () => ({
    mobileClientBinding: {
        scope: (scope: { thread_id: string }) => mockThreadStores.get(scope.thread_id) ?? mockStore,
    },
}));
jest.mock('react-i18next', () => ({
    useTranslation: () => ({ i18n: { language: mockLanguage } }),
}));
jest.mock('@/locale/i18n', () => ({ __esModule: true, default: { t: (key: string) => key } }));

describe('published timeline selector', () => {
    it('keeps list data stable while only a replaced cell receives new content', async () => {
        const { MobileClientBinding } = jest.requireActual<
            typeof import('@/client/mobile-client-binding')
        >('@/client/mobile-client-binding');
        const unexpected = () => {
            throw new Error('unexpected bridge call');
        };
        const binding = new MobileClientBinding({
            snapshot: () => wire.initial as ClientScopedSnapshotDto,
            dispatch: () => ({ schema_version: 1, sequence: 0, outcome: 'changed', effects: [] }),
            changes: unexpected,
            resnapshot: unexpected,
            completeEffect: unexpected,
            cancelEffect: unexpected,
        });
        const store = binding.scope({ kind: 'timeline', thread_id: 'a' });
        mockThreadStores.set('a', store as typeof mockStore);
        const batch = structuredClone(wire.batch) as ClientProcessChangeBatchDto;
        batch.changes[0].predecessor = null;
        let selected!: ReturnType<typeof useThreadPresentation>;
        const List = () => {
            selected = useThreadPresentation('a');
            return null;
        };
        const renders = [0, 0];
        const Cell = ({ index }: { index: number }) => {
            const row = useThreadRow('a', selected.layoutRows[index]);
            renders[index]++;
            return row.type === 'user-message' ? row.text : null;
        };
        let tree!: ReactTestRenderer;
        try {
            await act(async () => {
                tree = renderer.create(
                    <>
                        <List />
                        <Cell index={0} />
                        <Cell index={1} />
                    </>,
                );
            });
            const initial = selected;
            const previous = renders.slice();
            await act(async () => binding.applyProcessBatch(batch));
            expect(selected.layoutRows).toBe(initial.layoutRows);
            expect(selected.groups).toBe(initial.groups);
            expect(renders).toEqual([previous[0] + 1, previous[1]]);
            expect(tree.toJSON()).toContain('replacement');
            await act(async () => {
                binding.applyProcessBatch({
                    ...batch,
                    sequence: 9,
                    resnapshot: true,
                    changes: [
                        {
                            sequence: 9,
                            predecessor: 8,
                            snapshots: [
                                {
                                    ...wire.initial,
                                    sequence: 9,
                                    revisions: { ...wire.initial.revisions, scoped: 3 },
                                    payload: {
                                        ...wire.initial.payload,
                                        generation: 2,
                                        revision: 3,
                                    },
                                } as ClientScopedSnapshotDto,
                            ],
                        },
                    ],
                });
            });
            expect(selected.layoutRows).not.toBe(initial.layoutRows);
            expect(tree.toJSON()).toContain('initial');
        } finally {
            await act(async () => tree?.unmount());
            mockThreadStores.clear();
        }
    });

    it('switches A to B and back, restoring rows and ignoring the inactive thread', async () => {
        const publications = new Map(
            ['a', 'b'].map((id) => [
                id,
                {
                    ...wire.initial,
                    scope: { kind: 'timeline', thread_id: id },
                    payload: { ...wire.initial.payload, thread_id: id },
                } as unknown as ClientScopedSnapshotDto,
            ]),
        );
        const listeners = new Map<string, Set<() => void>>();
        for (const id of ['a', 'b']) {
            const registered = new Set<() => void>();
            listeners.set(id, registered);
            mockThreadStores.set(id, {
                subscribe: (listener) => {
                    registered.add(listener);
                    return () => {
                        registered.delete(listener);
                    };
                },
                getSnapshot: () => publications.get(id)!,
            });
        }
        let selected!: ReturnType<typeof useThreadPresentation>;
        const Probe = ({ id }: { id: string }) => {
            selected = useThreadPresentation(id);
            return null;
        };
        let tree!: ReactTestRenderer;
        await act(async () => {
            tree = renderer.create(<Probe id="a" />);
        });
        for (const id of ['a', 'b', 'a', 'b']) {
            await act(async () => {
                tree.update(<Probe id={id} />);
            });
            expect(selected.snapshot?.thread_id).toBe(id);
            expect(selected.layoutRows.length).toBeGreaterThan(0);
            expect(listeners.get(id)?.size).toBe(1);
            const inactive = id === 'a' ? 'b' : 'a';
            expect(listeners.get(inactive)?.size).toBe(0);
            const current = selected;
            await act(async () => {
                publications.set(inactive, {
                    ...publications.get(inactive)!,
                    payload: { ...wire.next.payload, thread_id: inactive },
                });
                for (const listener of listeners.get(inactive)!) listener();
            });
            expect(selected).toBe(current);
        }
        await act(async () => {
            tree.unmount();
        });
        expect([...listeners.values()].every((registered) => registered.size === 0)).toBe(true);
        mockThreadStores.clear();
    });

    it('preserves snapshot and row identities across replacements, shell renders and locale changes', async () => {
        let selected!: ReturnType<typeof useThreadPresentation>;
        const Probe = ({ active = true }: { active?: boolean }) => {
            selected = useThreadPresentation('a');
            return <>{active ? 'active' : 'covered'}</>;
        };
        let tree!: ReactTestRenderer;
        await act(async () => {
            tree = renderer.create(<Probe />);
        });
        const first = selected;
        expect(first.snapshot).toBe(mockPublication.payload);
        await act(async () => {
            tree.update(<Probe />);
        });
        expect(selected.layoutRows).toBe(first.layoutRows);
        const previous = mockPublication.payload as TimelineSnapshot;
        const updated = wire.next.payload as unknown as TimelineSnapshot;
        mockPublication = {
            ...mockPublication,
            revisions: { ...mockPublication.revisions, scoped: 2 },
            payload: { ...updated, rows: [updated.rows[0]!, ...previous.rows.slice(1)] },
        };
        await act(async () => {
            for (const listener of mockListeners) listener();
        });
        expect(selected.layoutRows[0]).not.toBe(first.layoutRows[0]);
        for (let ix = 1; ix < first.layoutRows.length; ix++)
            expect(selected.layoutRows[ix]).toBe(first.layoutRows[ix]);
        const replacement = selected;
        mockLanguage = 'ru';
        await act(async () => {
            tree.update(<Probe />);
        });
        expect(selected.snapshot).toBe(replacement.snapshot);
        expect(selected.layoutRows[1]).not.toBe(replacement.layoutRows[1]);
        mockLanguage = 'en';
        await act(async () => {
            tree.update(<Probe />);
        });
        expect(selected.layoutRows[1]).toBe(replacement.layoutRows[1]);
        const restoredRows = selected.layoutRows;
        await act(async () => {
            tree.update(<Probe active={false} />);
        });
        expect(selected.snapshot).toBe(replacement.snapshot);
        expect(selected.layoutRows).toBe(restoredRows);
        expect(mockListeners.size).toBe(1);
        await act(async () => {
            tree.update(<Probe active />);
        });
        expect(selected.snapshot).toBe(replacement.snapshot);
        expect(selected.layoutRows.length).toBeGreaterThan(0);
        expect(mockListeners.size).toBe(1);
        await act(async () => {
            tree.unmount();
        });
        expect(mockListeners.size).toBe(0);
    });
});
