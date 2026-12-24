import { Check, ChevronRight } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { Command } from '@/client/generated/client_intent';
import type {
    Access,
    Grant,
    Link,
    Problem,
    Space,
} from '@/client/generated/gateway_links_publication';
import { Pressable } from '@/components/primitives/pressable';
import { Text } from '@/components/primitives/text';
import { styles as s } from './styles';
import type { useLinks } from './use-links';

type Edit = Extract<Command, { action: 'toggle_access' }>;
type Label = (key: string) => string;
export type AccessScreen = 'home' | 'publish' | 'remote' | Space;
const same = (g: Grant | Edit, workspace: string, remote?: string) =>
    g.workspace === workspace && (g.remote ?? undefined) === remote;

export function applyEdit(grants: Grant[], edit: Edit, id?: string | null) {
    const next = grants.filter((g) => !same(g, edit.workspace, edit.remote ?? undefined));
    if (id != null) next.push({ workspace: edit.workspace, remote: edit.remote, id });
    return next;
}

export function useAccess(
    link: Link | undefined,
    send: ReturnType<typeof useLinks>['send'],
    busy: boolean,
) {
    const [snapshot, setSnapshot] = useState<{ revision: string; access: Access }>();
    const [edits, setEdits] = useState<Edit[]>([]);
    const [failure, setFailure] = useState<Problem>();
    const active = useRef<Edit | undefined>(undefined);
    const revision = link?.revision;
    const data = snapshot?.revision === revision ? snapshot?.access : undefined;
    const reload = useCallback(() => {
        if (!revision || edits.length || busy) return;
        setFailure(undefined);
        send({ action: 'access', revision }, (reply) => {
            if (reply.kind === 'access') setSnapshot({ revision, access: reply.access });
            if (reply.kind === 'failed') setFailure(reply.problem);
        });
    }, [revision, send, edits.length, busy]);

    // The native settings scope holds the latest reply. Serialize writes while
    // showing all pending edits immediately, including when navigating back.
    useEffect(() => {
        const edit = edits[0];
        if (!edit || active.current || busy) return;
        active.current = edit;
        send(edit, (reply) => {
            active.current = undefined;
            if (reply.kind === 'access_changed') {
                setSnapshot((prev) =>
                    prev?.revision === edit.revision
                        ? {
                              ...prev,
                              access: {
                                  ...prev.access,
                                  grants: applyEdit(prev.access.grants, edit, reply.grant),
                              },
                          }
                        : prev,
                );
            } else if (reply.kind === 'failed') setFailure(reply.problem);
            setEdits((prev) => prev.filter((e) => e !== edit));
        });
    }, [edits, send, busy]);
    const pending = edits.filter((e) => e.revision === revision);
    const grants = pending.reduce(
        (list, edit) => applyEdit(list, edit, edit.grant == null ? '' : null),
        data?.grants ?? [],
    );
    const toggle = (workspace: string, remote?: string) => {
        if (!data || !revision) return;
        const grant = data.grants.find((g) => same(g, workspace, remote))?.id;
        setEdits((prev) =>
            prev.some((e) => same(e, workspace, remote))
                ? prev
                : [
                      ...prev,
                      {
                          action: 'toggle_access',
                          revision,
                          workspace,
                          remote: remote ?? null,
                          grant: grant ?? null,
                      },
                  ],
        );
    };
    const peer = link?.peer.name ?? '';
    const navigation = (
        screen: AccessScreen | undefined,
        label: Label,
    ): { title?: string; back?: AccessScreen } => {
        if (!screen) return {};
        if (screen === 'home') return { title: label('access') };
        if (typeof screen === 'object') return { title: screen.name, back: 'remote' };
        return {
            title: label(screen === 'publish' ? 'access_for' : 'access_to') + ' ' + peer,
            back: 'home',
        };
    };
    return {
        data,
        grants,
        toggle,
        pending,
        failure,
        reload,
        peer,
        navigation,
        loading: busy && !pending.length,
    };
}

type Props = {
    state: ReturnType<typeof useAccess>;
    screen: AccessScreen;
    navigate: (s: AccessScreen) => void;
    label: Label;
};
export function ResourceAccess({ state, screen, navigate, label }: Props) {
    const { data, grants, toggle, pending, failure, reload, peer, loading } = state;
    const { theme } = useUnistyles();
    const count = (remote?: string) =>
        grants.filter((g) => (g.remote ?? undefined) === remote).length +
        ' / ' +
        (data?.local.length ?? 0);
    const row = (next: AccessScreen, title: string, detail: string, divider = false) => (
        <Pressable
            key={typeof next === 'string' ? next : next.id}
            style={[s.row, divider && s.rowDivider]}
            accessibilityRole="button"
            onPress={() => navigate(next)}
        >
            <Text style={s.grow}>{title}</Text>
            <Text style={s.note}>{detail}</Text>
            <ChevronRight color={theme.colors.typography} size={theme.space(5)} />
        </Pressable>
    );
    const issue =
        failure ?? (screen === 'remote' || typeof screen === 'object' ? data?.problem : null);
    function content() {
        if (!data) return failure ? null : <Text style={s.note}>{label('loading')}</Text>;
        if (screen === 'home')
            return (
                <View style={s.card}>
                    {row('publish', label('access_for') + ' ' + peer, count())}
                    {row(
                        'remote',
                        label('access_to') + ' ' + peer,
                        data.problem ? label('route_unavailable') : String(data.remote.length),
                        true,
                    )}
                </View>
            );
        if (screen === 'remote') {
            if (data.problem) return null;
            if (!data.remote.length) return <Text style={s.note}>{label('access_empty')}</Text>;
            return (
                <>
                    <Text style={s.note}>{label('access_remote')}</Text>
                    <View style={s.card}>
                        {data.remote.map((space, i) =>
                            row(space, space.name, count(space.id), i > 0),
                        )}
                    </View>
                </>
            );
        }
        const remote = screen === 'publish' ? undefined : screen.id;
        if (remote && !data.remote.some((r) => r.id === remote))
            return issue ? null : <Text style={s.note}>{label('access_revoked')}</Text>;
        if (!data.local.length) return <Text style={s.note}>{label('access_no_local')}</Text>;
        return (
            <>
                <Text style={s.note}>{label(remote ? 'access_consumers' : 'access_publish')}</Text>
                <View style={s.card}>
                    {data.local.map((space, i) => {
                        const checked = grants.some((g) => same(g, space.id, remote));
                        const disabled = loading || pending.some((e) => same(e, space.id, remote));
                        return (
                            <Pressable
                                key={space.id}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked, disabled }}
                                disabled={disabled}
                                onPress={() => toggle(space.id, remote)}
                                style={[s.row, i > 0 && s.rowDivider]}
                            >
                                <Text style={s.grow}>{space.name}</Text>
                                <View style={[s.checkbox, checked && s.checked]}>
                                    {checked ? (
                                        <Check
                                            size={theme.space(4)}
                                            color={theme.colors.background}
                                        />
                                    ) : null}
                                </View>
                            </Pressable>
                        );
                    })}
                </View>
            </>
        );
    }
    return (
        <>
            {issue ? (
                <View style={s.section}>
                    <Text style={s.error}>{label(issue === 'paused' ? 'peer_paused' : issue)}</Text>
                    <Pressable
                        accessibilityRole="button"
                        style={s.mutedButton}
                        onPress={reload}
                        disabled={loading || pending.length > 0}
                    >
                        <Text style={s.action}>{label('access_refresh')}</Text>
                    </Pressable>
                </View>
            ) : null}
            {content()}
        </>
    );
}
