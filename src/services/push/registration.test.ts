import { describe, expect, it, jest } from '@jest/globals';
import { randomFillSync } from 'node:crypto';
import { parseMessage, PushError, request, token, uuid } from './protocol';
import { PushRegistration, type Installation } from './registration';

if (!globalThis.crypto?.getRandomValues) {
    Object.defineProperty(globalThis, 'crypto', {
        configurable: true,
        value: { getRandomValues: randomFillSync },
    });
}
const address = 'ExpoPushToken[unit-test]';
const nonce = token();
const subscriptionId = uuid();
const device = {
    generation: 1,
    state: 'active',
    deviceId: uuid(),
    settings: { enabled: true, locale: 'ru', enabledTypes: ['task.completed'], revision: 2 },
    subscriptions: [
        { subscriptionId, enabled: true, revision: 3 },
        { subscriptionId: uuid(), enabled: false, revision: 2 },
    ],
};
function setup(initial: Installation | null = null) {
    let persisted = initial;
    const call = jest.fn<(...args: Parameters<typeof request>) => Promise<unknown>>();
    const subscriptions = jest.fn();
    const ports = {
        platform: 'ios',
        projectId: uuid(),
        call: call as typeof request,
        subscriptions,
        read: async (): Promise<Installation | null> => JSON.parse(JSON.stringify(persisted)),
        save: async (s: Installation) => {
            persisted = JSON.parse(JSON.stringify(s));
        },
    };
    const client = new PushRegistration(ports);
    const accept = () => ({
        attemptId: persisted!.pending!.id,
        expiresAt: Math.floor(Date.now() / 1000) + 300,
    });
    return {
        client,
        ports,
        call,
        read: ports.read,
        subscriptions,
        accept,
        restart: () => new PushRegistration(ports),
    };
}
const active = () => ({ generation: 1, key: token(), address });
const pending = () => ({ id: uuid(), address, expiresAt: Date.now() + 300000, sent: true });
describe('Pioneer Push registration', () => {
    it('persists before register and accepts an early silent challenge once', async () => {
        const { call, client, read, accept, subscriptions } = setup();
        let proof: Promise<boolean> | undefined;
        let attemptId = '';
        call.mockImplementationOnce(async (key, path, body) => {
            const reply = accept();
            expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/);
            expect(path).toBe('devices/register');
            expect(body).toMatchObject({
                attemptId: reply.attemptId,
                platform: 'ios',
                expoPushToken: address,
            });
            attemptId = reply.attemptId;
            proof = client.prove(attemptId, nonce);
            return reply;
        }).mockResolvedValueOnce(device);
        expect(await client.sync(true, 'ru', address)).toMatchObject({ state: 'waiting' });
        expect(await proof).toBe(true);
        const state = await read();
        expect(state).toMatchObject({ generation: 1, address });
        expect(state?.pending).toBeUndefined();
        expect(subscriptions).toHaveBeenLastCalledWith(
            [subscriptionId],
            [device.subscriptions[1].subscriptionId],
        );
        expect(client.subscriptionIds).toEqual(device.subscriptions.map((s) => s.subscriptionId));
        expect(await client.prove(attemptId, nonce)).toBe(false);
        expect(call).toHaveBeenCalledTimes(2);
    });
    it('retries an interrupted register with the same installation and attempt', async () => {
        const { client, call, read, restart, accept } = setup();
        call.mockRejectedValueOnce(new Error('offline'))
            .mockRejectedValueOnce(new PushError(401))
            .mockImplementationOnce(async () => accept());
        await expect(client.sync(true, 'ru', address)).rejects.toThrow('offline');
        const cached = await read();
        await restart().sync(true, 'ru', address);
        expect(call.mock.calls[2]).toEqual(call.mock.calls[0]);
        expect((await read())?.key).toBe(cached?.key);
    });
    it('waits 30 seconds before checking an accepted registration again', async () => {
        const a = pending();
        const { client, call } = setup({ generation: 0, key: token(), pending: a });
        call.mockRejectedValueOnce(new PushError(401));
        expect(await client.sync(true, 'ru', address)).toEqual({
            state: 'waiting',
            checkAt: a.expiresAt - 270_000,
        });
        expect(call).toHaveBeenCalledTimes(1);
    });
    it('rechecks a delayed attempt without consuming a new challenge on pause', async () => {
        const a = { ...pending(), expiresAt: Date.now() + 250_000 };
        const { client, call, read } = setup({ generation: 0, key: token(), pending: a });
        call.mockRejectedValueOnce(new PushError(401))
            .mockRejectedValueOnce(new PushError(503, 60))
            .mockRejectedValueOnce(new PushError(401))
            .mockResolvedValueOnce({ attemptId: a.id, expiresAt: a.expiresAt / 1000 });
        await expect(client.sync(true, 'ru', address)).rejects.toMatchObject({ status: 503 });
        expect((await read())?.pending).toEqual(a);
        expect(await client.sync(true, 'ru', address)).toEqual({
            state: 'delayed',
            checkAt: a.expiresAt,
        });
        expect(call.mock.calls[1][2]).toMatchObject({ attemptId: a.id });
        expect(call.mock.calls[3]).toEqual(call.mock.calls[1]);
    });
    it('recovers a lost verify response from the generation on the server', async () => {
        const a = pending();
        const { client, call, restart, read } = setup({ generation: 0, key: token(), pending: a });
        call.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(device);
        await expect(client.prove(a.id, nonce)).rejects.toThrow('offline');
        expect((await read())?.pending?.nonce).toBe(nonce);
        expect(await restart().sync(true, 'ru', address)).toEqual({ state: 'ready' });
        expect((await read())?.pending).toBeUndefined();
        expect(call.mock.calls.map((c) => c[1])).toEqual(['devices/verify', 'devices/me']);
    });
    it('retries a proof after restart and synchronizes the locale', async () => {
        const a = { ...pending(), nonce };
        const { client, call } = setup({ generation: 0, key: token(), pending: a });
        call.mockRejectedValueOnce(new PushError(401))
            .mockResolvedValueOnce(device)
            .mockResolvedValueOnce({});
        expect(await client.sync(true, 'fr', address)).toEqual({ state: 'ready' });
        expect(call.mock.calls[1][2]).toEqual({ attemptId: a.id, nonce });
        expect(call.mock.calls[2][2]).toEqual({
            locale: 'fr',
            enabled: true,
            expectedRevision: 2,
            enabledTypes: device.settings.enabledTypes,
        });
    });
    it('rotates only after proof and ignores unrelated or expired attempts', async () => {
        const old = active();
        const { client, call, accept, read } = setup(old);
        call.mockResolvedValueOnce(device)
            .mockImplementationOnce(async () => accept())
            .mockResolvedValueOnce({ ...device, generation: 2 });
        await client.sync(true, 'ru', 'new');
        expect(call.mock.calls[1]).toEqual([
            old.key,
            'devices/token',
            expect.objectContaining({ expoPushToken: 'new' }),
            'PUT',
        ]);
        expect((await read())?.address).toBe(address);
        expect(await client.prove(uuid(), nonce)).toBe(false);
        expect(await client.prove(accept().attemptId, nonce)).toBe(true);
        expect(await read()).toEqual({ ...old, address: 'new', generation: 2 });
        const expired = { ...pending(), expiresAt: Date.now() - 100 };
        const other = setup({ ...old, pending: expired });
        expect(await other.client.prove(expired.id, nonce)).toBe(false);
        expect(other.call).not.toHaveBeenCalled();
    });
    it('turns off delivery without registration or losing category selection', async () => {
        const { client, call } = setup(active());
        call.mockResolvedValueOnce(device).mockResolvedValueOnce({});
        expect(await client.sync(false, 'ru')).toEqual({ state: 'off' });
        expect(call.mock.calls[1].slice(1)).toEqual([
            'devices/settings',
            {
                expectedRevision: 2,
                locale: 'ru',
                enabled: false,
                enabledTypes: device.settings.enabledTypes,
            },
            'PUT',
        ]);
        const fresh = setup();
        await fresh.client.sync(false, 'ru');
        expect(fresh.call).not.toHaveBeenCalled();
    });
    it('requires verification before sending a Gateway test', async () => {
        await expect(setup().client.sendTest(subscriptionId)).rejects.toThrow();
    });
    it('retires a legacy device-only test subscription and retries after a network failure', async () => {
        const test = { subscriptionId: uuid(), sendToken: token() };
        const state = { ...active(), test };
        const { client, call, read } = setup(state);
        call.mockRejectedValueOnce(new PushError(503)).mockResolvedValueOnce(device);
        await client.sync(true, 'ru', address);
        expect((await read())?.test).toEqual(test);
        call.mockResolvedValueOnce(undefined).mockResolvedValueOnce(device);
        await client.sync(true, 'ru', address);
        expect(call.mock.calls[2]).toEqual([
            state.key,
            'subscriptions/' + test.subscriptionId,
            undefined,
            'DELETE',
        ]);
        expect((await read())?.test).toBeUndefined();
        expect(client.subscriptionIds).toEqual(device.subscriptions.map((s) => s.subscriptionId));
    });
    it('parses foreground and headless data without rewriting nested user payload', () => {
        const payload = {
            kind: 'verify',
            data: { text: 'abc', items: [1, false, null] },
            url: 'custom://test',
        };
        const event = {
            v: 1,
            kind: 'event',
            type: 'task.completed',
            subscriptionId,
            eventId: uuid(),
            payload,
        };
        expect(parseMessage({ dataString: JSON.stringify(event) })).toEqual(parseMessage(event));
        expect(parseMessage(event)).toMatchObject({ kind: 'event', payload });
        expect(parseMessage({ dataString: '{' })).toBeNull();
        expect(parseMessage({ ...event, v: 2 })).toBeNull();
        expect(
            parseMessage({ v: 1, kind: 'verify', attemptId: uuid(), nonce: 'invalid' }),
        ).toBeNull();
    });
});

describe('device-specific notification choices', () => {
    it('re-reads the revision and latest choices without changing another gateway', async () => {
        const state = active();
        const { call, ports } = setup(state);
        let latest = ['input.requested'];
        const client = new PushRegistration({
            ...ports,
            types: () => latest,
            gatewayEnabled: (id) => (id === subscriptionId ? false : undefined),
        });
        call.mockResolvedValueOnce(device)
            .mockImplementationOnce(async () => {
                latest = ['turn.completed'];
                throw new PushError(409);
            })
            .mockResolvedValueOnce({
                ...device,
                subscriptions: device.subscriptions.map((s) => ({ ...s })),
                settings: { ...device.settings, revision: 8 },
            })
            .mockResolvedValueOnce({})
            .mockResolvedValueOnce({ subscriptionId, enabled: false, revision: 4 });
        await client.syncPreferences(true, 'ru');
        expect(call.mock.calls[3]).toEqual([
            state.key,
            'devices/settings',
            { enabled: true, locale: 'ru', enabledTypes: latest, expectedRevision: 8 },
            'PUT',
        ]);
        expect(call.mock.calls[4]).toEqual([
            state.key,
            'subscriptions/' + subscriptionId,
            { enabled: false, expectedRevision: 3 },
            'PUT',
        ]);
        expect(call).toHaveBeenCalledTimes(5);
        expect(client.subscriptionIds).toEqual(device.subscriptions.map((s) => s.subscriptionId));
    });

    it('continues with the second gateway if the first write fails and clears the failure on retry', async () => {
        const state = active();
        const { call, ports } = setup(state);
        const failures = jest.fn();
        const client = new PushRegistration({
            ...ports,
            gatewayEnabled: (id) => id !== subscriptionId,
            gatewaySyncFailures: failures,
        });
        const first = { ...device.subscriptions[0] };
        const second = { ...device.subscriptions[1] };
        call.mockResolvedValueOnce({ ...device, subscriptions: [first, second] })
            .mockRejectedValueOnce(new Error('failed write'))
            .mockResolvedValueOnce({ ...second, enabled: true, revision: 3 });
        await expect(client.syncPreferences(true, 'ru')).rejects.toThrow('failed write');
        expect(call.mock.calls[2]).toEqual([
            state.key,
            'subscriptions/' + second.subscriptionId,
            { enabled: true, expectedRevision: 2 },
            'PUT',
        ]);
        expect(failures).toHaveBeenLastCalledWith([subscriptionId]);
        call.mockResolvedValueOnce({
            ...device,
            subscriptions: [first, { ...second, enabled: true, revision: 3 }],
        }).mockResolvedValueOnce({ ...first, enabled: false, revision: 4 });
        await client.syncPreferences(true, 'ru');
        expect(failures).toHaveBeenLastCalledWith([]);
        expect(call).toHaveBeenCalledTimes(5);
    });

    it('uses the selected device subscription directly for tests', async () => {
        const state = active();
        const { call, client } = setup(state);
        call.mockResolvedValueOnce({ result: 'queued' });
        await client.sendTest(subscriptionId);
        expect(call).toHaveBeenCalledTimes(1);
        expect(call).toHaveBeenCalledWith(
            state.key,
            'tests',
            expect.objectContaining({ subscriptionId }),
        );
    });
});
