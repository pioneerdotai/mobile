import { ChevronRight } from 'lucide-react-native';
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
type Label = (key: string, args?: Record<string, string | number>) => string;
export type AccessScreen = 'home' | 'publish' | Space;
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
    const [failedEdit, setFailedEdit] = useState<Edit>();
    const [closed, setClosed] = useState(false);
    const active = useRef<Edit | undefined>(undefined);
    const revision = link?.revision;
    const data = snapshot?.revision === revision ? snapshot?.access : undefined;
    const reload = useCallback(() => {
        if (!revision || edits.length || busy) return;
        setFailure(undefined);
        setFailedEdit(undefined);
        setClosed(false);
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
                if (edit.remote == null) setClosed(reply.grant == null);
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
            } else if (reply.kind === 'failed') {
                setFailedEdit(edit);
                setFailure(reply.problem);
            }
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
        if (failure !== 'conflict') {
            setFailure(undefined);
            setFailedEdit(undefined);
        }
        setClosed(false);
        const grant = data.grants.find((g) => same(g, workspace, remote))?.id;
        setEdits((prev) =>
            prev.some((e) => e.revision === revision && same(e, workspace, remote))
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
        failedEdit,
        closed,
        reload,
        peer,
        navigation,
        loading: busy && !pending.length,
    };
}

type Props = {
    state: ReturnType<typeof useAccess>;
    screen: AccessScreen;
    local: string;
    navigate: (s: AccessScreen) => void;
    label: Label;
};
export function ResourceAccess({ state, screen, navigate, label, local }: Props) {
    const { data, grants, toggle, pending, failure, reload, peer, loading } = state;
    const { theme } = useUnistyles();

    useEffect(() => {
        if (
            screen !== 'home' ||
            data?.problem !== 'unreachable' ||
            failure ||
            loading ||
            pending.length
        )
            return;
        const timer = setTimeout(reload, 5000);
        return () => clearTimeout(timer);
    }, [screen, data, failure, loading, pending.length, reload]);
    const counts = new Map<string | undefined, number>();
    const remote = typeof screen === 'object' ? screen.id : undefined;
    const selected = new Set<string>();
    for (const grant of grants) {
        const key = grant.remote ?? undefined;
        counts.set(key, (counts.get(key) ?? 0) + 1);
        if (key === remote) selected.add(grant.workspace);
    }
    const total = data?.local.length ?? 0;
    const count = (id?: string) => label('access_count', { selected: counts.get(id) ?? 0, total });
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
    const retry = (refresh = false) => (
        <Pressable
            accessibilityRole="button"
            style={s.mutedButton}
            onPress={reload}
            disabled={loading || pending.length > 0}
        >
            <Text style={s.action}>{label(refresh ? 'access_refresh' : 'retry')}</Text>
        </Pressable>
    );
    function status(title: string, description?: string, canRetry = false) {
        return (
            <View style={s.center}>
                <Text fontWeight="medium">{title}</Text>
                {description ? <Text style={s.note}>{description}</Text> : null}
                {canRetry ? retry() : null}
            </View>
        );
    }
    function remoteList() {
        if (!data) return failure ? null : status(label('access_loading'));
        if (data.problem === 'unreachable')
            return status(label('access_offline', { peer }), label('access_reconnect'));
        if (data.problem === 'incompatible')
            return status(label('access_upgrade', { peer }), label('access_version'));
        if (data.problem)
            return status(
                label(
                    data.problem === 'paused'
                        ? 'peer_paused'
                        : data.problem === 'forbidden' || data.problem === 'revoked'
                          ? data.problem
                          : 'access_failed',
                ),
                undefined,
                true,
            );
        if (!data.remote.length)
            return status(label('access_empty'), label('access_empty_detail', { peer }));
        return data.remote.map((space, i) => row(space, space.name, count(space.id), i > 0));
    }
    function content() {
        if (screen === 'home')
            return (
                <>
                    <View style={s.section}>
                        <View style={s.caption}>
                            {' '}
                            <Text style={s.title}>{label('access_for') + ' ' + peer}</Text>
                            <Text style={s.small}>{label('access_publish', { peer })}</Text>
                        </View>
                        <View style={s.card}>
                            {data
                                ? row('publish', label('access_spaces', { local }), count())
                                : failure
                                  ? null
                                  : status(label('access_loading'))}
                        </View>
                    </View>
                    <View style={s.section}>
                        <View style={s.caption}>
                            {' '}
                            <Text style={s.title}>{label('access_to') + ' ' + peer}</Text>
                            <Text style={s.small}>{label('access_remote', { local })}</Text>
                        </View>
                        <View style={s.card}>{remoteList()}</View>
                    </View>
                </>
            );
        if (!data) return failure ? null : status(label('access_loading'));
        if (remote && (data.problem || !data.remote.some((r) => r.id === remote)))
            return data.problem ? remoteList() : status(label('access_revoked'));
        return (
            <>
                <View style={s.section}>
                    <View style={s.space}>
                        <Text style={s.grow} fontWeight="semibold">
                            {screen === 'publish' ? local : screen.name}
                        </Text>
                        <Text style={s.note}>
                            {label('access_selected', { selected: selected.size, total })}
                        </Text>
                    </View>
                    <Text style={s.note}>
                        {screen === 'publish'
                            ? label('access_published', { peer })
                            : label('access_consumers', { peer, local, workspace: screen.name })}
                    </Text>
                </View>
                <View style={s.card}>
                    {!total ? status(label('access_no_local')) : null}
                    {data.local.map((space, i) => {
                        const checked = selected.has(space.id);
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
                                <View style={[s.checkbox, checked && s.checked]} />
                            </Pressable>
                        );
                    })}
                </View>
                {screen === 'publish' && state.closed && !selected.size && !pending.length ? (
                    <Text style={s.note}>{label('access_closed', { peer, local })}</Text>
                ) : null}
            </>
        );
    }
    const failed = data?.local.find((w) => w.id === state.failedEdit?.workspace);
    const message = () => {
        if (failure === 'conflict') return label('access_conflict');
        if (failure === 'paused') return label('peer_paused');
        if (failure === 'revoked' || failure === 'forbidden') return label(failure);
        return failed
            ? label(
                  state.failedEdit?.grant == null ? 'access_grant_failed' : 'access_save_failed',
                  { workspace: failed.name },
              )
            : label('access_failed');
    };
    return (
        <>
            {content()}
            {failure ? (
                <View style={s.section}>
                    <Text accessibilityRole="alert" style={s.error}>
                        {message()}
                    </Text>
                    {retry(failure === 'conflict')}
                </View>
            ) : null}
        </>
    );
}
