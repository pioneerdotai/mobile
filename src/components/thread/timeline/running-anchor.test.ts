import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { ViewInstance } from 'react-native';

import { RunningAnchors } from './running-anchor';

function mountAnchor() {
    const anchors = new RunningAnchors();
    const content = {} as ViewInstance;
    anchors.contentRef.current = content;
    const pending: { complete: (top: number) => void; fail: () => void }[] = [];
    const row = {
        measureLayout(relative, done, fail) {
            expect(relative).toBe(content);
            pending.push({ complete: (top) => done(0, top, 300, 20), fail: () => fail?.() });
        },
    } as ViewInstance;
    const update = jest.fn();
    const unsubscribe = anchors.watch('status', update, null);
    const detach = anchors.attach('status', row);
    return { anchors, pending, detach, unsubscribe, update, row };
}

describe('running avatar alignment', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });
    afterEach(() => {
        jest.useRealTimers();
    });

    it('uses the latest status center after a burst of work rows moves it down', () => {
        const { anchors, pending, update } = mountAnchor();
        jest.advanceTimersByTime(20);
        anchors.schedule();
        anchors.schedule();
        jest.advanceTimersByTime(20);
        expect(pending).toHaveLength(2);
        pending[1].complete(624);
        pending[0].complete(600);
        expect(update.mock.calls).toEqual([[634]]);
        anchors.schedule();
        jest.advanceTimersByTime(20);
        pending[2].fail();
        expect(update).toHaveBeenLastCalledWith(null);
    });

    it('ignores an old measurement when the same cell is recycled and remounted', () => {
        const { anchors, pending, update, row, detach, unsubscribe } = mountAnchor();
        jest.advanceTimersByTime(20);
        detach();
        anchors.attach('status', row);
        pending[0].complete(600);
        expect(update.mock.calls).toEqual([[null]]);
        jest.advanceTimersByTime(20);
        pending[1].complete(700);
        expect(update).toHaveBeenLastCalledWith(710);
        anchors.schedule();
        unsubscribe();
        jest.advanceTimersByTime(20);
        expect(pending).toHaveLength(2);
    });
});
