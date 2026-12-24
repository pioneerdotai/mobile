import React from 'react';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import type { GatewayLinksPublication, Reply } from '@/client/generated/gateway_links_publication';

import { useLinks } from './use-links';

let snapshot: GatewayLinksPublication | undefined;
const listeners = new Set<() => void>();
const mockScope = {
    subscribe: (cb: () => void) => {
        listeners.add(cb);
        return () => listeners.delete(cb);
    },
    getSnapshot: () => ({ payload: snapshot }),
};
const mockSend = jest.fn((_request: { request_id: string }) => ({ outcome: 'changed' }));
jest.mock('expo-router', () => ({
    useFocusEffect(cb: React.EffectCallback) {
        jest.requireActual<typeof import('react')>('react').useEffect(cb, [cb]);
    },
}));
jest.mock('@/client/mobile-client-binding', () => ({
    mobileClientBinding: { scope: () => mockScope },
}));
jest.mock('@/client/settings', () => ({
    dispatchSettings: (intent: { request_id: string }) => mockSend(intent),
}));

const state = React.createRef<ReturnType<typeof useLinks>>();
let root: ReactTestRenderer;
function Screen({ visible }: { visible: boolean }) {
    const data = useLinks(visible, true);
    React.useImperativeHandle(state, () => data);
    return null;
}
function publish(request_id: string, reply: Reply) {
    act(() => {
        snapshot = { request_id, reply, saved: [] };
        for (const listener of listeners) listener();
    });
}
const id = () => mockSend.mock.calls.at(-1)![0].request_id;
const overview: Reply = {
    kind: 'overview',
    overview: { links: [], local: { id: 'a', name: 'Mac', os: 'macos' }, ssh_keys: [] },
};

describe('Gateway link management', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        mockSend.mockClear();
        snapshot = undefined;
        act(() => {
            root = renderer.create(<Screen visible />);
        });
    });
    afterEach(() => {
        act(() => root.unmount());
        jest.useRealTimers();
        expect(listeners.size).toBe(0);
    });

    it('never lets a background refresh overwrite a pending action', () => {
        const old = id();
        const done = jest.fn();
        act(() => state.current!.send({ action: 'invite' }, done));
        const invite = id();
        publish(old, overview);
        expect(state.current!.overview).toBeUndefined();
        expect(state.current!.busy).toBe(true);
        act(() => {
            state.current!.send({ action: 'invite' });
            jest.advanceTimersByTime(10000);
        });
        expect(mockSend).toHaveBeenCalledTimes(2);
        publish(invite, {
            kind: 'invitation',
            code: 'test',
            address: 'https://example.test',
            expires: 1,
        });
        expect(done).toHaveBeenCalledTimes(1);
        expect(state.current!.busy).toBe(false);
        act(() => jest.advanceTimersByTime(5000));
        expect(mockSend).toHaveBeenCalledTimes(3);
    });

    it('clears cached data on permission loss and ignores late publications', () => {
        publish(id(), overview);
        expect(state.current!.overview?.local.name).toBe('Mac');
        act(() => jest.advanceTimersByTime(5000));
        const pending = id();
        act(() => root.update(<Screen visible={false} />));
        publish(pending, overview);
        act(() => jest.advanceTimersByTime(40000));
        expect(state.current!.overview).toBeUndefined();
        expect(state.current!.error).toBeUndefined();
        expect(mockSend).toHaveBeenCalledTimes(2);
    });

    it('releases the checkbox queue on timeout and ignores a late approval', () => {
        publish(id(), overview);
        const done = jest.fn();
        const publishSpace = {
            action: 'toggle_access' as const,
            revision: 'paired',
            workspace: 'local',
            remote: null,
            grant: null,
        };
        act(() => state.current!.send(publishSpace, done));
        const first = id();
        act(() => jest.advanceTimersByTime(33000));
        expect(done).toHaveBeenCalledWith({ kind: 'failed', problem: 'unreachable' });
        expect(state.current!.busy).toBe(false);
        const next = jest.fn();
        act(() => state.current!.send({ ...publishSpace, workspace: 'second' }, next));
        const second = id();
        publish(first, { kind: 'access_changed', grant: 'stale' });
        expect(done).toHaveBeenCalledTimes(1);
        expect(next).not.toHaveBeenCalled();
        expect(state.current!.busy).toBe(true);
        publish(second, { kind: 'access_changed', grant: 'current' });
        expect(next).toHaveBeenCalledWith({ kind: 'access_changed', grant: 'current' });
        expect(state.current!.busy).toBe(false);
    });

    it('ignores replies to timed out and dismissed requests', () => {
        const old = id();
        act(() => jest.advanceTimersByTime(33000));
        expect(state.current!.error).toBe('unreachable');
        publish(old, overview);
        expect(state.current!.overview).toBeUndefined();
        const done = jest.fn();
        act(() => state.current!.send({ action: 'invite' }, done));
        act(() => state.current!.reset());
        publish(id(), { kind: 'failed', problem: 'busy' });
        expect(done).not.toHaveBeenCalled();
        expect(state.current!.error).toBeUndefined();
    });
});
