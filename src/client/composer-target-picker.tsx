import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { composerSnapshot, dispatchComposer, useComposerPublication } from './composer';
import type { TargetAction } from './generated/client_intent';
import type { TargetState } from './generated/composer_publication';
import { useActiveThreadStore } from '@/stores/active-thread';

type TargetPicker = {
    state: TargetState;
    choose: (action: TargetAction) => boolean;
};

const TargetPickerContext = createContext<TargetPicker | null>(null);
export const useComposerTargetPicker = () => useContext(TargetPickerContext);

export function ComposerTargetPickerProvider({ children }: { children: ReactNode }) {
    const active = useActiveThreadStore((s) => s.activeComposerThreadId);
    const draft = useComposerPublication(active);
    const [identity] = useState(
        () => draft && { thread_id: draft.thread_id, draft_id: draft.draft_id },
    );
    const state =
        draft?.thread_id === identity?.thread_id && draft?.draft_id === identity?.draft_id
            ? draft?.targets
            : null;
    const choose = useCallback(
        (action: TargetAction) =>
            !!identity &&
            dispatchComposer({ kind: 'target', ...identity, action }).outcome === 'changed',
        [identity],
    );

    useEffect(() => {
        if (!identity || identity.thread_id !== active || !choose({ kind: 'open' })) return;
        return () => {
            const latest = composerSnapshot(identity.thread_id);
            if (latest?.draft_id === identity.draft_id && latest.targets?.editing) {
                choose({ kind: 'cancel' });
            }
        };
    }, [active, identity, choose]);

    // Remote choices are validated asynchronously. A gateway with just one
    // workspace may also receive its workspace selection from the client.
    useEffect(() => {
        if (!state?.editing || state.loading || state.failed) return;
        const saved = state.saved?.pair;
        if (state.gateway == null) {
            if (saved) choose({ kind: 'save' });
            return;
        }
        if (
            !state.workspace ||
            !state.executors.length ||
            !state.gateways.some((g) => g.machine.id === state.gateway && g.supported) ||
            !state.spaces.some((space) => space.id === state.workspace)
        )
            return;
        if (state.gateway !== saved?.gatewayId || state.workspace !== saved.publicationId) {
            choose({ kind: 'save' });
        }
    }, [state, choose]);

    return (
        <TargetPickerContext.Provider value={state ? { state, choose } : null}>
            {children}
        </TargetPickerContext.Provider>
    );
}
