import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { mobileClientBinding } from '@/client/mobile-client-binding';
import type { Command } from '@/client/generated/client_intent';
import type {
    GatewayLinksPublication,
    Overview,
    Problem,
    Reply,
    SavedAddress,
} from '@/client/generated/gateway_links_publication';
import { dispatchSettings } from '@/client/settings';

type Request = { id: string; command: Command; completion?: (reply: Reply) => void };
let serial = 0;

export function useLinks(visible: boolean, refresh: boolean) {
    const scope = mobileClientBinding.scope({ kind: 'gateway_links' });
    const [overview, setOverview] = useState<Overview>();
    const [saved, setSaved] = useState<SavedAddress[]>([]);
    const [error, setError] = useState<Problem>();
    const [busy, setBusy] = useState(false);
    const pending = useRef<Request | undefined>(undefined);
    const deadline = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const reset = useCallback(() => {
        clearTimeout(deadline.current);
        pending.current = undefined;
        setError(undefined);
        setBusy(false);
    }, []);
    useEffect(() => () => clearTimeout(deadline.current), []);
    const send = useCallback(
        (command: Command, completion?: Request['completion']) => {
            if (!visible || (pending.current && pending.current.command.action !== 'list')) {
                if (command.action === 'toggle_access' || command.action === 'access')
                    completion?.({ kind: 'failed', problem: visible ? 'busy' : 'forbidden' });
                return;
            }
            reset();
            const id = 'mobile-links-' + Date.now() + '-' + ++serial;
            pending.current = { id, command, completion };
            setBusy(command.action !== 'list');
            const result = dispatchSettings({ kind: 'gateway_links', request_id: id, command });
            if (result.outcome !== 'changed') {
                reset();
                setError('forbidden');
                if (command.action === 'toggle_access' || command.action === 'access')
                    completion?.({ kind: 'failed', problem: 'forbidden' });
                return;
            }
            deadline.current = setTimeout(() => {
                if (pending.current?.id === id) {
                    reset();
                    setError('unreachable');
                    if (command.action === 'toggle_access' || command.action === 'access')
                        completion?.({ kind: 'failed', problem: 'unreachable' });
                }
            }, 32000);
        },
        [reset, visible],
    );
    useEffect(
        () =>
            scope.subscribe(() => {
                const next = scope.getSnapshot()?.payload as GatewayLinksPublication | undefined;
                const req = pending.current;
                if (!visible || !next || !req || next.request_id !== req.id) return;
                reset();
                if (next.reply.kind === 'failed') {
                    setError(next.reply.problem);
                    if (req.command.action === 'toggle_access' || req.command.action === 'access')
                        req.completion?.(next.reply);
                    return;
                }
                if (next.reply.kind === 'overview') {
                    setOverview(next.reply.overview);
                    setSaved(next.saved);
                }
                req.completion?.(next.reply);
            }),
        [scope, reset, visible],
    );
    useFocusEffect(
        useCallback(() => {
            if (visible) send({ action: 'list' });
            else {
                setOverview(undefined);
                setSaved([]);
            }
            return () => {
                // The subscription stays mounted while another screen has focus.
                // Never discard the callback that advances pending checkbox writes.
                const action = pending.current?.command.action;
                if (action !== 'toggle_access' && action !== 'access') reset();
            };
        }, [reset, send, visible]),
    );
    useFocusEffect(
        useCallback(() => {
            if (!refresh || !visible || error) return;
            const interval = setInterval(() => {
                if (!pending.current) send({ action: 'list' });
            }, 5000);
            return () => clearInterval(interval);
        }, [refresh, visible, error, send]),
    );
    return { overview, saved, busy, error, send, reset, setError };
}
