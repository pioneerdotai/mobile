import { fromByteArray } from 'base64-js';

// Custom builds replace this origin together with the EAS project.
export const PUSH_ORIGIN = 'https://push.getpioneer.dev';

export type PushMessage =
    | { kind: 'verify'; attemptId: string; nonce: string }
    | { kind: 'dismiss'; subscriptionId: string; eventId: string; eventIds: string[] }
    | { kind: 'test'; subscriptionId: string; eventId: string }
    | {
          kind: 'event';
          subscriptionId: string;
          eventId: string;
          type: string;
          payload?: Record<string, unknown>;
      };

const uuidPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const record = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value === 'object' && !Array.isArray(value);

export const MAX_DISMISS_IDS = 48;
export function validEventIds(ids: unknown): ids is string[] {
    return (
        Array.isArray(ids) &&
        ids.length > 0 &&
        ids.length <= MAX_DISMISS_IDS &&
        ids.every((id) => typeof id === 'string' && uuidPattern.test(id)) &&
        new Set(ids.map((id) => id.toLowerCase())).size === ids.length
    );
}

export function parseMessage(raw: unknown): PushMessage | null {
    if (!record(raw)) return null;
    let value: unknown = raw;
    if (typeof raw.dataString === 'string') {
        try {
            value = JSON.parse(raw.dataString);
        } catch {
            return null;
        }
    }
    if (!record(value) || value.v !== 1) return null;
    const { kind, attemptId, nonce, subscriptionId, eventId, type, payload } = value;
    if (kind === 'verify') {
        return typeof attemptId === 'string' &&
            uuidPattern.test(attemptId) &&
            typeof nonce === 'string' &&
            /^[A-Za-z0-9_-]{43}$/.test(nonce)
            ? { kind, attemptId, nonce }
            : null;
    }
    if (
        typeof subscriptionId !== 'string' ||
        !uuidPattern.test(subscriptionId) ||
        typeof eventId !== 'string' ||
        !uuidPattern.test(eventId)
    )
        return null;
    if (kind === 'test') return { kind, subscriptionId, eventId };
    // A control must never fall through to ordinary notifications or tap navigation.
    if (kind === 'event' && type === 'notification.dismiss') {
        if (
            !record(payload) ||
            Object.keys(payload).length !== 1 ||
            !validEventIds(payload.eventIds) ||
            payload.eventIds.some((id) => id.toLowerCase() === eventId.toLowerCase())
        )
            return null;
        return { kind: 'dismiss', subscriptionId, eventId, eventIds: payload.eventIds };
    }
    if (kind === 'event' && typeof type === 'string' && (payload === undefined || record(payload)))
        return { kind, subscriptionId, eventId, type, payload };
    return null;
}

export function uuid() {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    return Array.from(
        bytes,
        (v, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + v.toString(16).padStart(2, '0'),
    ).join('');
}

export function token() {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
    return fromByteArray(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export class PushError extends Error {
    constructor(
        readonly status: number,
        readonly retryAfter = 0,
    ) {
        super('Push request failed');
    }
}
export async function request<T>(
    key: string,
    path: string,
    body?: object,
    method = body ? 'POST' : 'GET',
): Promise<T> {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 16000);
    try {
        const res = await fetch(PUSH_ORIGIN + '/v1/' + path, {
            method,
            signal: abort.signal,
            redirect: 'error',
            headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
            body: body ? JSON.stringify(body) : undefined,
        });
        if (!res.ok) throw new PushError(res.status, Number(res.headers.get('Retry-After')) || 0);
        if (res.status === 204) return undefined as T;
        return await res.json();
    } finally {
        clearTimeout(timer);
    }
}
