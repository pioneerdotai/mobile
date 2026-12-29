import type { Choices, Category } from './categories';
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
    responseId?: string;
};
type State = {
    choices: Choices;
    gateways: Record<string, boolean>;
    journal: string;
    muted: string[];
    failedSubscriptions: string[];
    permission: Permission;
    enabled: boolean;
    laterUntil: number;
    status: Status;
    notices: Record<string, GatewayNotice | null>;
    asking: boolean;
    refresh: boolean;
    opened: OpenIntent | null;
};
export const usePushStore = create<State>(() => ({
    choices: JSON.parse(storage.getString('push.categories') ?? '{}'),
    gateways: JSON.parse(storage.getString('push.gateways') ?? '{}'),
    journal: '',
    failedSubscriptions: [],
    muted: JSON.parse(storage.getString('push.muted') ?? '[]'),
    permission: 'unknown',
    enabled: storage.getBoolean(enabledKey) ?? true,
    laterUntil: storage.getNumber(laterKey) ?? 0,
    status: 'off',
    notices: {},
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

export function setCategory(category: Category, enabled: boolean) {
    const choices = { ...usePushStore.getState().choices, [category]: enabled };
    storage.set('push.categories', JSON.stringify(choices));
    usePushStore.setState({ choices });
}

export function setGatewayPush(owner: string, enabled: boolean) {
    const gateways = { ...usePushStore.getState().gateways, [owner]: enabled };
    storage.set('push.gateways', JSON.stringify(gateways));
    usePushStore.setState({ gateways });
}
