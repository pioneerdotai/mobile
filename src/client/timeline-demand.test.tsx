import React from 'react';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, jest } from '@jest/globals';
import { AppState, type AppStateStatus } from 'react-native';
import { mobileClientBinding } from './mobile-client-binding';
import type { TimelineSnapshot } from './generated/timeline_snapshot';
import { useTimelineDemand } from './timeline-demand';

jest.mock('./mobile-client-binding', () => ({ mobileClientBinding: { dispatch: jest.fn() } }));

describe('timeline semantic binding lifecycle', () => {
    it('delivers viewability, exits in background, reacquires and releases only its scope', async () => {
        let appStateChanged!: (state: AppStateStatus) => void;
        const remove = jest.fn();
        // Preserve the React Native mock's subscription for the next timeline mount.
        jest.spyOn(AppState, 'addEventListener').mockImplementationOnce((_event, listener) => {
            appStateChanged = listener;
            return { remove };
        });
        Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'active' });
        let publish!: ReturnType<typeof useTimelineDemand>;
        function Probe({ thread = 'a' }: { thread?: string }) {
            publish = useTimelineDemand(
                { thread_id: thread, source_revision: 1 } as TimelineSnapshot,
                true,
            );
            return null;
        }
        let tree!: ReactTestRenderer;
        await act(async () => {
            tree = renderer.create(<Probe />);
        });
        await act(async () => {
            publish.update(['prefetch'], null, null, 0, []);
        });
        expect(
            jest.mocked(mobileClientBinding.dispatch).mock.calls.at(-1)![0].intent,
        ).toMatchObject({
            kind: 'timeline',
            intent: { kind: 'update', demand: { row_ids: ['prefetch'], viewed_row_ids: [] } },
        });
        await act(async () => {
            publish.update(['row', 'prefetch'], 'turn', 'turn', 1, ['row']);
        });
        const dispatch = jest.mocked(mobileClientBinding.dispatch);
        const latest = () => dispatch.mock.calls.at(-1)![0].intent;
        expect(latest()).toMatchObject({
            kind: 'timeline',
            intent: {
                kind: 'update',
                demand: {
                    thread_id: 'a',
                    row_ids: ['row', 'prefetch'],
                    viewed_row_ids: ['row'],
                    read_requires_unread: false,
                    viewed_through_turn_id: 'turn',
                    generation: 1,
                },
            },
        });
        await act(async () => {
            appStateChanged('background');
            // A queued viewability callback may run before React commits AppState.
            publish.update(['row'], 'turn', 'turn', 2);
        });
        expect(latest()).toMatchObject({
            kind: 'timeline',
            intent: { kind: 'exit', thread_id: 'a', generation: 1 },
        });
        const count = dispatch.mock.calls.length;
        await act(async () => {
            publish.update(['row'], 'turn', 'turn', 2);
        });
        expect(dispatch.mock.calls).toHaveLength(count);
        await act(async () => {
            appStateChanged('active');
        });
        expect(latest()).toMatchObject({
            kind: 'timeline',
            intent: { kind: 'update', demand: { generation: 2 } },
        });
        await act(async () => {
            tree.update(<Probe thread="b" />);
        });
        expect(latest()).toMatchObject({
            kind: 'timeline',
            intent: { kind: 'exit', thread_id: 'a', generation: 2 },
        });
        await act(async () => {
            publish.update(['b-row'], 'b-turn', 'b-turn', 0);
        });
        expect(latest()).toMatchObject({
            kind: 'timeline',
            intent: {
                kind: 'update',
                demand: { thread_id: 'b', row_ids: ['b-row'], generation: 3 },
            },
        });
        await act(async () => {
            tree.unmount();
        });
        expect(latest()).toMatchObject({
            kind: 'timeline',
            intent: { kind: 'exit', thread_id: 'b', generation: 3 },
        });
        expect(dispatch.mock.calls.every(([request]) => request.intent.kind === 'timeline')).toBe(
            true,
        );
        // The shared Rust viewport path owns personal inbox receipts. Navigation
        // and JS prefetch never dispatch an optimistic inbox dismissal.
        expect(remove).toHaveBeenCalledTimes(1);
    });
    it('retires viewability while the screen is disabled and republishes it on completion revisions', async () => {
        Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'active' });
        const dispatch = jest.mocked(mobileClientBinding.dispatch);
        dispatch.mockClear();
        let publish!: ReturnType<typeof useTimelineDemand>;
        function Probe({
            enabled,
            revision = 1,
            reordered = false,
            generation = 1,
        }: {
            enabled: boolean;
            revision?: number;
            reordered?: boolean;
            generation?: number;
        }) {
            publish = useTimelineDemand(
                {
                    thread_id: 'answer-thread',
                    generation,
                    source_revision: revision,
                    rows: (reordered ? ['later', 'answer'] : ['answer', 'later']).map((id) => ({
                        id,
                    })),
                } as unknown as TimelineSnapshot,
                enabled,
            );
            return null;
        }
        let tree!: ReactTestRenderer;
        await act(async () => {
            tree = renderer.create(<Probe enabled={false} />);
        });
        await act(async () => {
            publish.update(['answer'], null, null, 0, ['answer']);
        });
        expect(dispatch).not.toHaveBeenCalled();
        await act(async () => {
            tree.update(<Probe enabled />);
        });
        expect(dispatch.mock.calls.at(-1)![0].intent).toMatchObject({
            kind: 'timeline',
            intent: { kind: 'update', demand: { viewed_row_ids: ['answer'], source_revision: 1 } },
        });
        await act(async () => {
            tree.update(<Probe enabled revision={2} />);
        });
        expect(dispatch.mock.calls.at(-1)![0].intent).toMatchObject({
            kind: 'timeline',
            intent: { kind: 'update', demand: { viewed_row_ids: ['answer'], source_revision: 2 } },
        });
        await act(async () => {
            tree.update(<Probe enabled revision={3} reordered />);
        });
        expect(dispatch.mock.calls.at(-1)![0].intent).toMatchObject({
            kind: 'timeline',
            intent: {
                kind: 'update',
                demand: { viewed_row_ids: [], viewed_through_turn_id: null },
            },
        });
        await act(async () => {
            publish.update(['answer'], null, null, 0, ['answer']);
        });
        expect(dispatch.mock.calls.at(-1)![0].intent).toMatchObject({
            kind: 'timeline',
            intent: { kind: 'update', demand: { viewed_row_ids: ['answer'], source_revision: 3 } },
        });
        await act(async () => {
            tree.update(<Probe enabled revision={4} reordered generation={2} />);
        });
        expect(dispatch.mock.calls.at(-1)![0].intent).toMatchObject({
            kind: 'timeline',
            intent: {
                kind: 'update',
                demand: { viewed_row_ids: [], viewed_through_turn_id: null, source_revision: 4 },
            },
        });
        await act(async () => {
            tree.update(<Probe enabled={false} revision={3} reordered />);
        });
        expect(dispatch.mock.calls.at(-1)![0].intent).toMatchObject({
            kind: 'timeline',
            intent: { kind: 'exit' },
        });
        const count = dispatch.mock.calls.length;
        await act(async () => {
            publish.update(['answer'], null, null, 0, ['answer']);
        });
        expect(dispatch.mock.calls).toHaveLength(count);
        await act(async () => {
            tree.unmount();
        });
    });
});
