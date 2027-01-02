import type { Target } from './targets';
import { PushError, token, uuid, PUSH_ORIGIN, type request } from './protocol';

export type Route = {
    endpoint: string;
    gateway_id: string;
    principal_id: string;
    device_id: string;
    session_id: string;
    connection_id: number;
};
type Sender = { subscriptionId: string; sendToken: string };
export type Action =
    | { kind: 'resolve' | 'open_task'; params: { subscriptionId: string; eventId: string } }
    | { kind: 'reconcile'; params: { subscriptionId: string; eventIds: string[] } }
    | { kind: 'status' }
    | { kind: 'bind'; params: Sender & { expectedRevision: number } }
    | { kind: 'unbind'; params: { subscriptionId: string; expectedRevision: number } };
type Status = {
    version: number;
    mode: 'disabled' | 'pioneer' | 'custom';
    origin?: string;
    revision: number;
    subscriptionId?: string;
};
export type Reply =
    | { kind: 'target'; value: Target }
    | { kind: 'reconciled'; value: { eventIds: string[] } }
    | { kind: 'task_thread'; value: string }
    | { kind: 'status'; value: Status }
    | { kind: 'unsupported' | 'denied' | 'conflict' | 'unavailable' | 'stale' };
export type Link = {
    owner: string;
    endpoints: string[];
    id: string;
    revision?: number;
    expectedRevision?: number;
    retiring?: boolean;
};
export type GatewayNotice = 'gatewayUnavailable' | 'gatewayMismatch' | 'gatewayDisabled';
type Ports = {
    muted?: (owner: string) => boolean;
    notice?: (reason: GatewayNotice | null) => void;
    load: () => Link[];
    save: (links: Link[]) => void;
    secret: (id: string) => Promise<string | null>;
    stage: (id: string, value: string) => Promise<void>;
    erase: (id: string) => Promise<void>;
    rpc: (route: Route, action: Action) => Promise<Reply>;
    call: typeof request;
};
const owner = (route: Route) =>
    JSON.stringify([PUSH_ORIGIN, route.gateway_id, route.principal_id, route.device_id]);

export type SavedEndpoint = { id: string; server_gateway_id?: string | null };

export function linkForEndpoint(links: readonly Link[], endpoint: SavedEndpoint) {
    return links.find((link) => linkedEndpoint(link, endpoint.id, [endpoint]) === endpoint.id);
}

// A saved endpoint may be edited or reused. Reject a known server mismatch
// before selecting it, then check the full authenticated identity on connection.
export function linkedEndpoint(
    link: Link,
    selected: string | null | undefined,
    endpoints: readonly SavedEndpoint[],
) {
    const [origin, gateway] = JSON.parse(link.owner);
    if (origin !== PUSH_ORIGIN || !gateway || link.retiring || link.revision === undefined)
        return undefined;
    const aliases = endpoints.filter(
        (e) =>
            link.endpoints.includes(e.id) &&
            (!e.server_gateway_id || e.server_gateway_id === gateway),
    );
    return (aliases.find((e) => e.id === selected) ?? aliases[0])?.id;
}

// Endpoint IDs are local aliases. Losing connectivity or changing the selected
// endpoint never removes an alias. Only an authoritative registry or logout can.
export class PushBindings {
    private route: Route | null = null;
    private tail = Promise.resolve();
    constructor(private ports: Ports) {}

    update(route: Route | null, endpoints?: string[], removed?: string) {
        if (this.route !== route) this.ports.notice?.(null);
        this.route = route;
        const links = this.ports.load();
        for (const link of links) {
            if (link.retiring) continue;
            link.endpoints = link.endpoints.filter(
                (id) =>
                    id !== removed &&
                    (!endpoints || endpoints.includes(id)) &&
                    (!route || id !== route.endpoint || link.owner === owner(route)),
            );
            if (route && owner(route) === link.owner && !link.endpoints.includes(route.endpoint))
                link.endpoints.push(route.endpoint);
            if (!link.endpoints.length) link.retiring = true;
        }
        this.ports.save(links);
    }

    remove(endpoint: string) {
        const prior = this.route;
        this.update(prior?.endpoint === endpoint ? null : prior, undefined, endpoint);
        return prior;
    }

    hasRevocations() {
        return this.ports.load().some((link) => link.retiring);
    }

    allows(id: string) {
        return !this.ports.load().some((link) => link.id === id && link.retiring);
    }

    matches(id: string, route: Route) {
        return this.ports
            .load()
            .some(
                (link) =>
                    !link.retiring &&
                    link.id === id &&
                    link.owner === owner(route) &&
                    link.endpoints.includes(route.endpoint) &&
                    link.revision !== undefined,
            );
    }

    // Serialize uncertain HTTP/RPC outcomes. Always reread the journal after
    // awaits so a logout during bind cannot resurrect the old route.
    sync(key: string, owned: readonly string[], enabled: boolean, previous?: Route | null) {
        const run = this.tail.then(async () => {
            const route = this.route;
            const retry = await this.drain(key, previous ?? route);
            if (route && enabled && this.route === route) {
                try {
                    await this.bind(key, owned, route);
                } catch (error) {
                    if (this.route === route) this.ports.notice?.('gatewayUnavailable');
                    throw error;
                }
            }
            if (retry) throw new Error('Push revocation pending');
        });
        this.tail = run.catch(() => {});
        return run;
    }

    private async drain(key: string, route: Route | null) {
        let retry = false;
        for (const link of this.ports.load().filter((l) => l.retiring)) {
            try {
                await this.ports.call(key, 'subscriptions/' + link.id, undefined, 'DELETE');
            } catch (error) {
                if (!(error instanceof PushError && [403, 404, 410].includes(error.status))) {
                    retry = true;
                    continue;
                }
            }
            if (route && link.owner === owner(route) && link.revision !== undefined) {
                const reply = await this.ports
                    .rpc(route, {
                        kind: 'unbind',
                        params: { subscriptionId: link.id, expectedRevision: link.revision },
                    })
                    .catch(() => null);
                if (!reply || reply.kind === 'unavailable') {
                    retry = true;
                    continue;
                }
            }
            await this.ports.erase(link.id);
            this.ports.save(this.ports.load().filter((l) => l.id !== link.id));
        }
        return retry;
    }

    private retire(id: string) {
        this.ports.save(
            this.ports
                .load()
                .map((l) => (l.id === id ? { ...l, retiring: true, endpoints: [] } : l)),
        );
    }

    private async bind(key: string, owned: readonly string[], route: Route): Promise<void> {
        const status = await this.ports.rpc(route, { kind: 'status' });
        if (this.route !== route) return;
        if (status.kind === 'unsupported' || status.kind === 'denied') {
            this.ports.notice?.('gatewayUnavailable');
            return;
        }
        if (status.kind !== 'status') throw new Error('Gateway push status unavailable');
        const remote = status.value;
        this.ports.notice?.(
            remote.mode === 'disabled'
                ? 'gatewayDisabled'
                : remote.version !== 1
                  ? 'gatewayUnavailable'
                  : remote.origin !== PUSH_ORIGIN
                    ? 'gatewayMismatch'
                    : null,
        );
        let link = this.ports.load().find((l) => l.owner === owner(route) && !l.retiring);
        if (remote.mode === 'disabled' || remote.origin !== PUSH_ORIGIN || remote.version !== 1) {
            if (link) {
                this.retire(link.id);
                if (await this.drain(key, route)) throw new Error('Push revocation pending');
            }
            return;
        }
        if (link && remote.subscriptionId === link.id && owned.includes(link.id)) {
            if (link.revision !== remote.revision) await this.accept(link.id, remote.revision);
            return;
        }
        if (link?.revision !== undefined) {
            this.retire(link.id);
            if (await this.drain(key, route)) throw new Error('Push revocation pending');
            link = undefined;
            // Unbind can advance revision. Read it again before a replacement.
            if (this.route !== route) return;
            return this.bind(key, owned, route);
        }
        if (link && remote.revision !== link.expectedRevision) {
            // A lost ACK was handled above. Another revision superseded this attempt.
            this.retire(link.id);
            if (await this.drain(key, route)) throw new Error('Push revocation pending');
            return;
        }
        if (!link) {
            if (this.route !== route) return;
            link = {
                id: uuid(),
                owner: owner(route),
                endpoints: [route.endpoint],
                expectedRevision: remote.revision,
            };
            this.ports.save([...this.ports.load(), link]);
        }
        const id = link.id;
        const saved = await this.ports.secret(id);
        const sender = { subscriptionId: id, sendToken: saved ?? token() };
        if (!saved) await this.ports.stage(id, sender.sendToken);
        if (this.route !== route || !this.allows(id)) return;
        let created = false;
        try {
            const sub = await this.ports.call<{
                subscriptionId: string;
                revision: number;
                enabled: boolean;
            }>(key, 'subscriptions', sender);
            created = true;
            // A recreated subscription starts enabled. Restore a prior mute before
            // the gateway receives its sender capability, including on a replay.
            if (this.ports.muted?.(link.owner) && sub.enabled) {
                if (sub.subscriptionId !== id) throw new Error('Unexpected subscription');
                await this.ports.call(
                    key,
                    'subscriptions/' + id,
                    {
                        expectedRevision: sub.revision,
                        enabled: false,
                    },
                    'PUT',
                );
            }
        } catch (error) {
            if (!created && error instanceof PushError && [409, 410].includes(error.status))
                this.retire(id);
            throw error;
        }
        if (this.route !== route || !this.allows(id)) return;
        const reply = await this.ports.rpc(route, {
            kind: 'bind',
            params: { ...sender, expectedRevision: remote.revision },
        });
        if (reply.kind === 'status' && reply.value.subscriptionId === id) {
            await this.accept(id, reply.value.revision);
            return;
        }
        if (reply.kind === 'denied' || reply.kind === 'unsupported') {
            if (this.route === route) this.ports.notice?.('gatewayUnavailable');
            this.retire(id);
            if (await this.drain(key, route)) throw new Error('Push revocation pending');
            return;
        }
        throw new Error('Push binding needs reconciliation');
    }

    private async accept(id: string, revision: number) {
        await this.ports.erase(id);
        this.ports.save(this.ports.load().map((l) => (l.id === id ? { ...l, revision } : l)));
    }
}
