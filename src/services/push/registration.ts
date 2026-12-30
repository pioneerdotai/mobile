import { PushError, request, token, uuid } from './protocol';

type Settings = { enabled: boolean; revision: number; locale: string; enabledTypes: string[] };
type Device = {
    deviceId: string;
    generation: number;
    state: 'active' | 'suspended';
    settings: Settings;
    subscriptions: { subscriptionId: string; enabled: boolean; revision: number }[];
};
type Attempt = { id: string; address: string; expiresAt: number; sent?: boolean; nonce?: string };
export type Installation = {
    key: string;
    generation: number;
    address?: string;
    pending?: Attempt;
    test?: { subscriptionId: string; sendToken: string };
};
type Ports = {
    read: () => Promise<Installation | null>;
    save: (state: Installation) => Promise<void>;
    projectId: string;
    platform: string;
    call: typeof request;
    subscriptions: (ids: string[], muted: string[]) => void;
    currentSettings?: () => { enabled: boolean; locale: string };
    types?: (existing: string[]) => string[];
    gatewayEnabled?: (id: string) => boolean | undefined;
    gatewaySyncFailures?: (ids: string[]) => void;
};

const attemptLifetime = 300_000;
const noticeAt = (attempt: Attempt) => attempt.expiresAt - attemptLifetime + 30_000;

export type RegistrationStatus =
    { state: 'ready' | 'off' } | { state: 'waiting' | 'delayed'; checkAt: number };

export class PushRegistration {
    // A muted subscription still belongs to the installation. Replacing it
    // during reconciliation would silently re-enable that Gateway.
    private owned: string[] = [];
    get subscriptionIds(): readonly string[] {
        return this.owned;
    }
    private tail: Promise<unknown> = Promise.resolve();
    constructor(private readonly ports: Ports) {}

    // Foreground, background task and native token listener share a single writer.
    private run<T>(fn: () => Promise<T>): Promise<T> {
        const result = this.tail.then(fn, fn);
        this.tail = result.catch(() => {});
        return result;
    }

    private async accept(state: Installation, device: Device) {
        this.owned = device.subscriptions.map((s) => s.subscriptionId);
        this.ports.subscriptions(
            device.subscriptions.filter((s) => s.enabled).map((s) => s.subscriptionId),
            device.subscriptions.filter((s) => !s.enabled).map((s) => s.subscriptionId),
        );
        if (!state.pending || device.generation <= state.generation) return;
        state.generation = device.generation;
        state.address = state.pending.address;
        delete state.pending;
        await this.ports.save(state);
    }

    private async verify(state: Installation, attempt: Attempt) {
        try {
            const device = await this.ports.call<Device>(state.key, 'devices/verify', {
                attemptId: attempt.id,
                nonce: attempt.nonce,
            });
            await this.accept(state, device);
            return device;
        } catch (error) {
            if (error instanceof PushError) {
                if (error.status === 401) delete attempt.nonce;
                if ([404, 409, 410].includes(error.status)) delete state.pending;
                await this.ports.save(state);
            }
            throw error;
        }
    }

    prove(attemptId: string, nonce: string) {
        return this.run(async () => {
            const state = await this.ports.read();
            const a = state?.pending;
            if (!state || !a || a.id !== attemptId || a.expiresAt <= Date.now()) return false;
            a.nonce = nonce;
            await this.ports.save(state);
            await this.verify(state, a);
            return true;
        });
    }

    private async reconcile(state: Installation, device: Device, enabled: boolean, locale: string) {
        const { call, gatewayEnabled, types } = this.ports;
        for (let attempt = 0; ; attempt++) {
            try {
                const current = this.ports.currentSettings?.();
                if (current) ({ enabled, locale } = current);
                const settings = device.settings;
                const desired = types?.(settings.enabledTypes) ?? settings.enabledTypes;
                if (
                    settings.enabled !== enabled ||
                    settings.locale !== locale ||
                    (types && desired.join() !== [...settings.enabledTypes].sort().join())
                ) {
                    const write = (enabledTypes: string[]) =>
                        call(
                            state.key,
                            'devices/settings',
                            {
                                enabled,
                                locale,
                                expectedRevision: settings.revision,
                                enabledTypes,
                            },
                            'PUT',
                        );
                    try {
                        await write(desired);
                    } catch (error) {
                        // Older v1 deployments predate mentions. Preserve the local choice
                        // and retry the full list on the next reconciliation.
                        if (!(
                            error instanceof PushError &&
                            error.status === 400 &&
                            desired.includes('message.mentioned') &&
                            !settings.enabledTypes.includes('message.mentioned')
                        ))
                            throw error;
                        const legacy = desired.filter((type) => type !== 'message.mentioned');
                        if (
                            settings.enabled !== enabled ||
                            settings.locale !== locale ||
                            legacy.join() !== [...settings.enabledTypes].sort().join()
                        )
                            await write(legacy);
                    }
                }
                const failures = new Map<string, unknown>();
                for (const sub of device.subscriptions) {
                    const value = gatewayEnabled?.(sub.subscriptionId);
                    if (value === undefined || value === sub.enabled) continue;
                    try {
                        const updated = await call<typeof sub>(
                            state.key,
                            'subscriptions/' + sub.subscriptionId,
                            { enabled: value, expectedRevision: sub.revision },
                            'PUT',
                        );
                        if (
                            updated.subscriptionId !== sub.subscriptionId ||
                            updated.enabled !== value
                        )
                            throw new Error('Unexpected subscription');
                        Object.assign(sub, updated);
                    } catch (error) {
                        // Each subscription has its own revision. A rejected write on
                        // one gateway must not starve the others on every reconnect.
                        failures.set(sub.subscriptionId, error);
                        continue;
                    }
                    await this.accept(state, device);
                }
                this.ports.gatewaySyncFailures?.([...failures.keys()]);
                if (failures.size) {
                    const errors = [...failures.values()];
                    throw (
                        errors.find((e) => e instanceof PushError && e.status === 409) ?? errors[0]
                    );
                }
                return;
            } catch (error) {
                if (!(error instanceof PushError && error.status === 409) || attempt >= 2)
                    throw error;
                device = await call<Device>(state.key, 'devices/me');
                await this.accept(state, device);
            }
        }
    }

    syncPreferences(enabled: boolean, locale: string) {
        return this.run(async () => {
            const state = await this.ports.read();
            if (!state?.generation) return;
            const device = await this.ports.call<Device>(state.key, 'devices/me');
            await this.accept(state, device);
            await this.reconcile(state, device, enabled, locale);
        });
    }

    sync(enabled: boolean, locale: string, address?: string): Promise<RegistrationStatus> {
        return this.run<RegistrationStatus>(async () => {
            const { call, save, read, projectId, platform } = this.ports;
            let state = await read();
            let device: Device | undefined;
            if (state) {
                try {
                    device = await call<Device>(state.key, 'devices/me');
                    // verify may have succeeded just before the connection was lost.
                    await this.accept(state, device);
                } catch (e) {
                    if (!(e instanceof PushError) || ![401, 410].includes(e.status)) throw e;
                    if (e.status === 410 || state.generation > 0) state = null;
                }
            }
            if (!device) {
                this.owned = [];
                this.ports.subscriptions([], []);
            }
            if (enabled && state?.pending?.nonce && state.pending.expiresAt > Date.now()) {
                device = await this.verify(state, state.pending);
            }
            if (device && state) await this.reconcile(state, device, enabled, locale);
            if (!enabled) return { state: 'off' };
            if (!address || !projectId) throw new Error('Push configuration is unavailable');
            if (!state) state = { key: token(), generation: 0 };
            if (state.pending && state.pending.expiresAt <= Date.now()) {
                delete state.pending;
                await save(state);
            }
            if (!state.pending && device?.state === 'active' && state.address === address)
                return { state: 'ready' };

            // Save before the network call. A challenge can arrive before the 202.
            const attempt = state.pending ?? {
                id: uuid(),
                address,
                expiresAt: Date.now() + attemptLifetime,
            };
            // Replay the same idempotent request to detect a paused worker.
            // This does not send another challenge or extend the expiry.
            if (!attempt.sent || Date.now() >= noticeAt(attempt)) {
                state.pending = attempt;
                await save(state);
                const rotate = state.generation > 0;
                try {
                    const reply = await call<{ attemptId: string; expiresAt: number }>(
                        state.key,
                        rotate ? 'devices/token' : 'devices/register',
                        {
                            projectId,
                            platform,
                            attemptId: attempt.id,
                            expoPushToken: attempt.address,
                        },
                        rotate ? 'PUT' : 'POST',
                    );
                    if (reply.attemptId !== attempt.id)
                        throw new Error('Invalid registration response');
                    attempt.sent = true;
                    attempt.expiresAt = reply.expiresAt * 1000;
                    await save(state);
                } catch (error) {
                    if (error instanceof PushError && [409, 410].includes(error.status)) {
                        delete state.pending;
                        await save(state);
                    }
                    throw error;
                }
            }
            const checkAt = noticeAt(attempt);
            return Date.now() >= checkAt
                ? { state: 'delayed', checkAt: attempt.expiresAt }
                : { state: 'waiting', checkAt };
        });
    }

    // Owned only by this installation. Gateway subscriptions are separate.
    sendTest(subscriptionId?: string) {
        return this.run(async () => {
            const state = await this.ports.read();
            if (!state?.generation || state.pending) throw new Error('Device is not verified');
            if (subscriptionId) {
                const reply = await this.ports.call<{ result: string }>(state.key, 'tests', {
                    subscriptionId,
                    eventId: uuid(),
                });
                if (reply.result !== 'queued') throw new Error('Test suppressed');
                return;
            }
            if (!state.test) {
                state.test = { subscriptionId: uuid(), sendToken: token() };
                await this.ports.save(state);
            }
            const { call } = this.ports;
            try {
                await call(state.key, 'subscriptions', state.test);
                const device = await call<Device>(state.key, 'devices/me');
                await this.accept(state, device);
                const response = await call<{ result: string }>(state.key, 'tests', {
                    subscriptionId: state.test.subscriptionId,
                    eventId: uuid(),
                });
                if (response.result !== 'queued') throw new Error('Test suppressed');
            } catch (error) {
                if (error instanceof PushError && [404, 410].includes(error.status)) {
                    delete state.test;
                    await this.ports.save(state);
                }
                throw error;
            }
        });
    }
}
