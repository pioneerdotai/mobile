import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import {
    dispatchComposerCatalog,
    useComposerCatalog,
    useComposerCatalogPublication,
    useComposerPicker,
} from './composer-catalog';
import type { ComposerCatalogPublication } from './generated/composer_catalog_publication';
import { composerResourcesAvailable } from './composer-resources';
import type { ComposerPublication } from './generated/composer_publication';
import { mobileClientBinding } from './mobile-client-binding';

jest.mock('./mobile-client-binding', () => {
    const stores = new Map<
        string,
        { payload: unknown; listeners: Set<() => void>; store: unknown }
    >();
    return {
        install: (thread: string, payload: unknown) => {
            const key = thread;
            const current = stores.get(key)!;
            current.payload = payload === null ? null : { payload };
            current.listeners.forEach((listener) => listener());
        },
        mobileClientBinding: {
            scope: (scope: { thread_id: string }) => {
                const key = scope.thread_id;
                if (!stores.has(key)) {
                    const current = {
                        payload: null as unknown,
                        listeners: new Set<() => void>(),
                        store: {},
                    };
                    current.store = {
                        getSnapshot: () => current.payload,
                        subscribe: (listener: () => void) => {
                            current.listeners.add(listener);
                            return () => {
                                current.listeners.delete(listener);
                            };
                        },
                    };
                    stores.set(key, current);
                }
                return stores.get(key)!.store;
            },
            dispatch: jest.fn(() => ({
                schema_version: 1,
                sequence: 1,
                outcome: 'changed',
                effects: [],
            })),
            drain: jest.fn(),
        },
    };
});
const install = (
    jest.requireMock('./mobile-client-binding') as {
        install: (thread: string, input: ComposerCatalogPublication | null) => void;
    }
).install;
const dispatch = jest.mocked(mobileClientBinding.dispatch);
let rendered: ComposerCatalogPublication | null;
let renders: number;
const Candidate = ({ thread }: { thread: string }) => {
    const input = useComposerCatalogPublication(thread);
    useEffect(() => {
        rendered = input;
        renders += 1;
    }, [input]);
    return null;
};
const publication = (thread: string): ComposerCatalogPublication => ({
    thread_id: thread,
    draft_id: 1,
    revision: 3,
    skills: { packs: [], standalone: [] },
    skill_request: { generation: 2, state: { kind: 'ready' } },
    apps: [],
    app_request: { generation: 0, state: { kind: 'idle' } },
    plugins: [],
    plugin_request: { generation: 0, state: { kind: 'idle' } },
    mcp_servers: [],
    mcp_tools: [],
    mcp_request: { generation: 0, state: { kind: 'idle' } },
    tool_requests: {},
    session: {
        identity: { thread_id: thread, draft_id: 1, generation: 7 },
        kind: 'skills',
        selection: { kind: 'immediate' },
    },
});
let root: ReactTestRenderer | undefined;
beforeEach(() => {
    dispatch.mockClear();
    jest.mocked(mobileClientBinding.drain).mockClear();
    renders = 0;
});
afterEach(() => {
    act(() => root?.unmount());
    root = undefined;
});

describe('composer catalog publication adapter', () => {
    it('keeps picker results visible while draft restoration waits for history', () => {
        const Draft = ({ ready }: { ready: boolean }) => {
            const catalog = useComposerCatalog('draft', 1, { kind: 'skills' }, ready);
            useEffect(() => {
                rendered = catalog;
            }, [catalog]);
            return null;
        };
        act(() => {
            root = create(<Draft ready={false} />);
        });
        const cached = publication('draft');
        act(() => install('draft', cached));
        expect(rendered).toBe(cached);
        expect(dispatch).not.toHaveBeenCalled();
        act(() => root?.update(<Draft ready />));
        expect(dispatch).toHaveBeenCalledTimes(1);
        expect(dispatch).toHaveBeenCalledWith({
            schema_version: 1,
            intent: {
                kind: 'composer_catalog',
                intent: {
                    kind: 'observe',
                    thread_id: 'draft',
                    draft_id: 1,
                    catalog: { kind: 'skills' },
                },
            },
        });
    });

    it('dispatches one selection intent and drains catalog and composer scopes', () => {
        const identity = { thread_id: 'a', draft_id: 1, generation: 7 };
        dispatchComposerCatalog({ kind: 'toggle_mcp', identity, key: 'server' });
        expect(dispatch).toHaveBeenCalledTimes(1);
        expect(dispatch).toHaveBeenCalledWith({
            schema_version: 1,
            intent: {
                kind: 'composer_catalog',
                intent: { kind: 'toggle_mcp', identity, key: 'server' },
            },
        });
        expect(mobileClientBinding.drain).toHaveBeenCalledWith({
            kind: 'composer_catalog',
            thread_id: 'a',
        });
        expect(mobileClientBinding.drain).toHaveBeenCalledWith({
            kind: 'composer',
            thread_id: 'a',
        });
    });
    it('publishes only matching thread state without echo after route switch', () => {
        act(() => {
            root = create(<Candidate thread="a" />);
        });
        const input = publication('a');
        act(() => install('a', input));
        expect(rendered).toBe(input);
        expect(dispatch).not.toHaveBeenCalled();
        act(() => root?.update(<Candidate thread="b" />));
        const other = publication('b');
        act(() => install('b', other));
        const count = renders;
        act(() =>
            install('a', {
                ...input,
                revision: 4,
                skill_request: { generation: 2, state: { kind: 'failed', message: 'late' } },
            }),
        );
        expect(rendered).toBe(other);
        expect(renders).toBe(count);
    });
    it('retires a picker when a confirmed target changes in the same draft', () => {
        mobileClientBinding.scope({ kind: 'composer_catalog', thread_id: 'picker' });
        const first = publication('picker');
        install('picker', first);
        let active: unknown;
        const Picker = ({ target }: { target: string }) => {
            const state = useComposerPicker('picker', 1, 'skills', true, target);
            useEffect(() => {
                active = state.identity;
            }, [state.identity]);
            return null;
        };
        act(() => {
            root = create(<Picker target="local" />);
        });
        expect(active).toEqual(first.session!.identity);
        act(() => install('picker', { ...first, revision: 5, session: null }));
        expect(active).toBeNull();
        act(() => root!.update(<Picker target="remote/project" />));
        expect(dispatch).toHaveBeenCalledTimes(3);
        expect(dispatch).toHaveBeenNthCalledWith(
            2,
            expect.objectContaining({
                intent: {
                    kind: 'composer_catalog',
                    intent: { kind: 'close_picker', identity: first.session!.identity },
                },
            }),
        );
        act(() => install('picker', first));
        expect(active).toBeNull();
    });
    it('opens one owned picker and closes its original identity on unmount', () => {
        mobileClientBinding.scope({ kind: 'composer_catalog', thread_id: 'picker' });
        const input = publication('picker');
        install('picker', input);
        let identity: unknown;
        const Picker = () => {
            const state = useComposerPicker('picker', 1, 'skills', true);
            useEffect(() => {
                identity = state.identity;
            }, [state.identity]);
            return null;
        };
        act(() => {
            root = create(<Picker />);
        });
        expect(identity).toEqual(input.session!.identity);
        expect(dispatch).toHaveBeenCalledTimes(1);
        act(() => install('picker', { ...input, revision: 4 }));
        expect(dispatch).toHaveBeenCalledTimes(1);
        act(() => {
            root!.unmount();
            root = undefined;
        });
        expect(dispatch).toHaveBeenLastCalledWith({
            schema_version: 1,
            intent: {
                kind: 'composer_catalog',
                intent: { kind: 'close_picker', identity: input.session!.identity },
            },
        });
    });
});

describe('composer resources at the selected destination', () => {
    const pair = { gatewayId: 'b', publicationId: 'second' };
    const targets = (id: string, resources?: boolean, model = true, supported = true) =>
        ({
            saved: { pair, destination: model ? { target: pair } : null },
            gateways: [{ machine: { id }, supported, resources }],
        }) as unknown as ComposerPublication['targets'];

    it('requires the exact gateway, a model and negotiated support for remote resources', () => {
        expect(composerResourcesAvailable(targets('b', true))).toBe(true);
        expect(composerResourcesAvailable(targets('a', true))).toBe(false);
        expect(composerResourcesAvailable(targets('b', true, false))).toBe(false);
        expect(composerResourcesAvailable(targets('b', true, true, false))).toBe(false);
        expect(composerResourcesAvailable(targets('b'))).toBe(false);
        expect(composerResourcesAvailable(targets('b', false))).toBe(false);
        expect(composerResourcesAvailable(undefined)).toBe(true);
    });
});
