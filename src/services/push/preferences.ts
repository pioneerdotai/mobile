import { create } from 'zustand';
import type { GatewayNotice } from './bindings';
import { storage } from '@/storage';

const laterKey = 'push.laterUntil';
const enabledKey = 'push.enabled';
export const WEEK = 7 * 24 * 60 * 60 * 1000;
export type Permission = 'unknown' | 'ask' | 'blocked' | 'granted';
export type Status = 'off' | 'connecting' | 'waiting' | 'delayed' | 'ready' | 'retry';
export type OpenIntent = {
    kind: 'event' | 'test';
    target?: 'inbox' | 'app';
    eventId: string;
    subscriptionId: string;
    action: string;
};
type State = {
    permission: Permission;
    enabled: boolean;
    laterUntil: number;
    status: Status;
    gatewayNotice: GatewayNotice | null;
    asking: boolean;
    refresh: boolean;
    opened: OpenIntent | null;
};
export const usePushStore = create<State>(() => ({
    permission: 'unknown',
    enabled: storage.getBoolean(enabledKey) ?? true,
    laterUntil: storage.getNumber(laterKey) ?? 0,
    status: 'off',
    gatewayNotice: null,
    asking: false,
    refresh: storage.getBoolean('push.refresh') ?? false,
    opened: null,
}));

export function deferPush() {
    const laterUntil = Date.now() + WEEK;
    storage.set(laterKey, laterUntil);
    usePushStore.setState({ laterUntil });
}
export function expireDeferral() {
    if (Date.now() < usePushStore.getState().laterUntil) return;
    storage.remove(laterKey);
    usePushStore.setState({ laterUntil: 0 });
}
export function updatePermission(permission: Permission) {
    if (permission === 'granted') {
        storage.remove(laterKey);
        usePushStore.setState({ permission, laterUntil: 0 });
    } else usePushStore.setState({ permission });
}
export function preferPush(enabled: boolean) {
    storage.set(enabledKey, enabled);
    usePushStore.setState({ enabled });
}
export function markRefresh(refresh: boolean) {
    storage.set('push.refresh', refresh);
    usePushStore.setState({ refresh });
}
