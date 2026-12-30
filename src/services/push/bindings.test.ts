import { describe, expect, it } from '@jest/globals';
import { randomFillSync } from 'node:crypto';
import {
    linkForEndpoint,
    linkedEndpoint,
    PushBindings,
    type Reply,
    type Route,
    type Link,
    type Action,
    type GatewayNotice,
} from './bindings';
import { PUSH_ORIGIN, type request } from './protocol';

if (!globalThis.crypto?.getRandomValues) {
    Object.defineProperty(globalThis, 'crypto', {
        configurable: true,
        value: { getRandomValues: randomFillSync },
    });
}

const phone: Route = {
    endpoint: 'lan',
    gateway_id: 'gateway-1',
    principal_id: 'p1',
    device_id: 'd1',
    session_id: 's1',
    connection_id: 1,
};
function fixture() {
    let journal = '[]';
    const keys = new Map<string, string>();
    const active = new Set<string>();
    const remote = new Map<string, string>();
    const calls: string[] = [];
    let lost = false;
    let offline = false;
    let origin = PUSH_ORIGIN;
    const notices: (GatewayNotice | null)[] = [];
    const ports = {
        notice: (reason: GatewayNotice | null) => notices.push(reason),
        load: (): Link[] => JSON.parse(journal),
        save: (links: Link[]) => {
            journal = JSON.stringify(links);
        },
        secret: async (id: string) => keys.get(id) ?? null,
        stage: async (id: string, value: string) => {
            keys.set(id, value);
        },
        erase: async (id: string) => {
            keys.delete(id);
        },
        rpc: async (route: Route, action: Action): Promise<Reply> => {
            calls.push(action.kind);
            if (route.endpoint === 'legacy') return { kind: 'unsupported' };
            if (action.kind === 'bind') {
                expect(action.params.sendToken).toEqual(keys.get(action.params.subscriptionId));
                expect(journal).not.toContain(action.params.sendToken);
                remote.set(route.gateway_id, action.params.subscriptionId);
                if (lost) throw new Error('lost response');
            }
            if (action.kind === 'unbind') remote.delete(route.gateway_id);
            const id = remote.get(route.gateway_id);
            return {
                kind: 'status',
                value: {
                    origin,
                    version: 1,
                    mode: 'pioneer',
                    revision: id ? 1 : 0,
                    subscriptionId: id,
                },
            };
        },
        call: (async (_key: string, path: string, body?: { subscriptionId: string }) => {
            if (offline) throw new Error('offline');
            if (body) active.add(body.subscriptionId);
            else active.delete(path.split('/')[1]!);
        }) as unknown as typeof request,
    };
    const bindings = new PushBindings(ports);
    return {
        ports,
        bindings,
        active,
        keys,
        calls,
        notices,
        sync: () => bindings.sync('device', [...active], true),
        lose: () => {
            lost = true;
        },
        offline: (value: boolean) => {
            offline = value;
        },
        mismatch: () => {
            origin = 'https://foreign.example';
        },
    };
}

describe('Gateway push bindings', () => {
    it('recovers a lost bind acknowledgement after restart without creating a second sender', async () => {
        const f = fixture();
        f.bindings.update(phone);
        f.lose();
        await expect(f.sync()).rejects.toThrow('lost response');
        expect(f.keys.size).toBe(1);
        const restarted = new PushBindings(f.ports);
        restarted.update(phone);
        await restarted.sync('device', [...f.active], true);
        expect(f.keys.size).toBe(0);
        expect(f.calls).toEqual(['status', 'bind', 'status']);
        expect(restarted.matches([...f.active][0]!, phone)).toBe(true);
    });
    it('keeps two Gateways, shares aliases and revokes the last alias even offline', async () => {
        const f = fixture();
        f.bindings.update(phone);
        await f.sync();
        const id = [...f.active][0]!;
        const alias = { ...phone, endpoint: 'vpn' };
        f.bindings.update(alias);
        await f.sync();
        const other = { ...phone, endpoint: 'other', gateway_id: 'gateway-2' };
        f.bindings.update(other);
        await f.sync();
        expect(f.active.size).toBe(2);
        expect(f.bindings.matches(id, other)).toBe(false);
        f.bindings.update(null);
        f.bindings.remove('lan');
        expect(f.bindings.matches(id, alias)).toBe(true);
        f.bindings.remove('vpn');
        f.offline(true);
        await expect(f.sync()).rejects.toThrow();
        expect(f.bindings.allows(id)).toBe(false);
        f.offline(false);
        await f.sync();
        expect(f.active.size).toBe(1);
        expect(f.active.has(id)).toBe(false);
    });
    it('reports a binding failure on this gateway and clears it after reconciliation', async () => {
        const f = fixture();
        f.bindings.update(phone);
        f.offline(true);
        await expect(f.sync()).rejects.toThrow();
        expect(f.notices.at(-1)).toBe('gatewayUnavailable');
        f.offline(false);
        await f.sync();
        expect(f.notices.at(-1)).toBeNull();
    });
    it('does not send credentials to an old or incompatible Gateway', async () => {
        const f = fixture();
        f.bindings.update({ ...phone, endpoint: 'legacy' });
        await f.sync();
        expect(f.notices.at(-1)).toBe('gatewayUnavailable');
        f.mismatch();
        f.bindings.update(phone);
        await f.sync();
        expect(f.notices.at(-1)).toBe('gatewayMismatch');
        expect(f.calls).toEqual(['status', 'status']);
        expect(f.active.size).toBe(0);
    });
    it('preserves subscriptions when disabled, removes old ownership on account change', async () => {
        const f = fixture();
        f.bindings.update(phone);
        await f.sync();
        const id = [...f.active][0]!;
        await f.bindings.sync('device', [...f.active], false);
        expect(f.active.has(id)).toBe(true);
        f.bindings.update({ ...phone, principal_id: 'other', device_id: 'other' });
        expect(f.bindings.matches(id, phone)).toBe(false);
        await f.sync();
        expect(f.active.has(id)).toBe(false);
        expect(f.active.size).toBe(1);
    });
});

describe('routing a push to a saved gateway', () => {
    it('rejects a reused endpoint and ignores unrelated gateways with the same objects', () => {
        const link = {
            id: 's',
            owner: JSON.stringify([PUSH_ORIGIN, 'g1', 'p', 'd']),
            endpoints: ['home', 'office'],
            revision: 4,
        };
        const endpoints = [
            { id: 'home', server_gateway_id: 'g2' },
            { id: 'other', server_gateway_id: 'g1' },
            { id: 'office', server_gateway_id: 'g1' },
        ];
        expect(linkedEndpoint(link, 'home', endpoints)).toBe('office');
        expect(linkForEndpoint([link], endpoints[0]!)).toBeUndefined();
        expect(linkForEndpoint([link], endpoints[2]!)).toBe(link);
        expect(linkedEndpoint(link, 'home', endpoints.slice(0, 2))).toBeUndefined();
        expect(linkedEndpoint({ ...link, retiring: true }, 'office', endpoints)).toBeUndefined();
        expect(
            linkedEndpoint({ ...link, revision: undefined }, 'office', endpoints),
        ).toBeUndefined();
    });
});
