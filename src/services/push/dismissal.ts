import { dismissNotificationAsync, getPresentedNotificationsAsync } from 'expo-notifications';
import { storage } from '@/storage';
import type { Action, Reply, Route } from './bindings';
import { MAX_DISMISS_IDS, parseMessage, validEventIds } from './protocol';

// Silent commands and visible alerts can arrive in either order, even across
// process launches. Keep only a bounded list of opaque route pairs, never text.
const recentKey = 'push.dismissed.v1';
const pair = (subscription: string, event: string) => `${subscription}/${event}`;
const recent = (): string[] => JSON.parse(storage.getString(recentKey) ?? '[]');
export const wasDismissed = (subscription: string, event: string) =>
    recent().includes(pair(subscription, event));

type Allowed = (subscription: string) => boolean;
type Presented = Awaited<ReturnType<typeof getPresentedNotificationsAsync>>;

async function remove(items: Presented, ids: Set<string>, allowed: Allowed) {
    const identifiers = new Set<string>();
    for (const { request } of items) {
        const message = parseMessage(request.content.data);
        if (
            message?.kind === 'event' &&
            ids.has(pair(message.subscriptionId, message.eventId)) &&
            allowed(message.subscriptionId) &&
            request.identifier
        )
            identifiers.add(request.identifier);
    }
    await Promise.all([...identifiers].map((id) => dismissNotificationAsync(id)));
}

export async function dismissEvents(subscription: string, events: string[], allowed: Allowed) {
    if (!allowed(subscription)) return false;
    const ids = new Set(events.map((event) => pair(subscription, event)));
    const retained = recent().filter((id) => !ids.has(id));
    storage.set(recentKey, JSON.stringify([...retained, ...ids].slice(-256)));
    await remove(await getPresentedNotificationsAsync(), ids, allowed);
    return true;
}

export async function reconcilePresented(
    route: Route | null,
    known: Allowed,
    matches: (subscription: string, route: Route) => boolean,
    rpc: (route: Route, action: Action) => Promise<Reply>,
) {
    const items = await getPresentedNotificationsAsync();
    if (!items.length) return;
    const dismissed = new Set(recent());
    if (dismissed.size) await remove(items, dismissed, known);
    if (!route) return;
    const allowed = (id: string) => known(id) && matches(id, route);
    const groups = new Map<string, Set<string>>();
    for (const { request } of items) {
        const message = parseMessage(request.content.data);
        if (message?.kind !== 'event') continue;
        const { subscriptionId, eventId } = message;
        if (dismissed.has(pair(subscriptionId, eventId)) || !allowed(subscriptionId)) continue;
        const group = groups.get(subscriptionId) ?? new Set<string>();
        group.add(eventId);
        groups.set(subscriptionId, group);
    }
    for (const [subscriptionId, group] of groups) {
        const events = [...group];
        for (let i = 0; i < events.length; i += MAX_DISMISS_IDS) {
            if (!allowed(subscriptionId)) break;
            const eventIds = events.slice(i, i + MAX_DISMISS_IDS);
            const reply = await rpc(route, {
                kind: 'reconcile',
                params: { subscriptionId, eventIds },
            });
            if (reply.kind !== 'reconciled') break;
            const ids = reply.value?.eventIds;
            if (validEventIds(ids) && ids.every((id) => eventIds.includes(id))) {
                // Enumerate again after the network round trip: OS identifiers
                // may no longer refer to the same alert, or the user logged out.
                await dismissEvents(subscriptionId, ids, allowed);
            }
        }
    }
}
