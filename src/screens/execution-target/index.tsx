import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { Check } from 'lucide-react-native';

import { dispatchComposer, useComposerPublication } from '@/client/composer';
import type { ComposerIntent } from '@/client/generated/client_intent';
import { HStack } from '@/components/primitives/hstack';
import { Pressable } from '@/components/primitives/pressable';
import { Text } from '@/components/primitives/text';
import { VStack } from '@/components/primitives/vstack';
import { ScreenScroll, SelectorCard, SelectorRow } from '@/screens/model-selector';
import { useActiveThreadStore } from '@/stores/active-thread';

type Choice = Extract<ComposerIntent, { kind: 'target' }>['action'];

export const ExecutionTargetScreen = () => {
    const { t } = useTranslation('threads');
    const { t: common } = useTranslation('common');
    const { theme } = useUnistyles();
    const active = useActiveThreadStore((s) => s.activeComposerThreadId);
    const draft = useComposerPublication(active);
    const [identity] = useState(
        () => draft && { thread_id: draft.thread_id, draft_id: draft.draft_id },
    );
    const [menu, show] = useState<'gateway' | 'workspace' | null>(null);
    const choose = useCallback(
        (action: Choice) => {
            if (!identity) return;
            return dispatchComposer({ kind: 'target', ...identity, action });
        },
        [identity],
    );
    useEffect(() => {
        choose({ kind: 'open' });
        return () => {
            choose({ kind: 'cancel' });
        };
    }, [choose]);
    const state =
        draft?.thread_id === identity?.thread_id && draft?.draft_id === identity?.draft_id
            ? draft?.targets
            : null;
    if (!state?.editing) return null;
    const machines = [
        { id: null, name: state.active_name, detail: state.active_address, available: true },
        ...state.gateways.map((g) => ({
            id: g.machine.id,
            name: g.machine.name,
            detail:
                g.machine.name === state.active_name ||
                state.gateways.some(
                    (other) =>
                        other.machine.id !== g.machine.id && other.machine.name === g.machine.name,
                )
                    ? `${g.machine.os} · ${g.machine.id}`
                    : g.machine.os,
            available: g.supported,
        })),
    ];
    const gateway = machines.find((item) => item.id === (state.gateway ?? null));
    const space = state.gateway
        ? state.spaces.find((s) => s.id === state.workspace)?.name
        : state.active_workspace;
    const unavailable = state.failed || (state.gateway && !state.loading && !state.spaces.length);
    const close = () => {
        if (router.canGoBack()) router.back();
    };
    return (
        <ScreenScroll>
            <SelectorCard>
                <SelectorRow
                    label={t('targetGateway')}
                    value={gateway?.name ?? t('targetUnavailable')}
                    selected={Boolean(gateway)}
                    onPress={() => show(menu === 'gateway' ? null : 'gateway')}
                />
                {menu === 'gateway' &&
                    machines.map((item) => (
                        <Pressable
                            key={item.id ?? 'active'}
                            accessibilityRole="button"
                            disabled={!item.available}
                            accessibilityState={{
                                selected: gateway === item,
                                disabled: !item.available,
                            }}
                            onPress={() => {
                                choose({ kind: 'gateway', gateway_id: item.id });
                                show(null);
                            }}
                        >
                            <HStack
                                style={{
                                    padding: theme.space(3),
                                    alignItems: 'center',
                                    gap: theme.space(2),
                                    opacity: item.available ? 1 : 0.5,
                                }}
                            >
                                <Text
                                    style={{
                                        color: item.available
                                            ? theme.colors.typography
                                            : theme.colors.textMuted,
                                    }}
                                >
                                    ●
                                </Text>
                                <VStack style={{ flex: 1 }}>
                                    <Text numberOfLines={1}>{item.name}</Text>
                                    <Text
                                        numberOfLines={1}
                                        style={{ color: theme.colors.textMuted }}
                                    >
                                        {item.detail}
                                    </Text>
                                </VStack>
                                {gateway === item && (
                                    <Check size={theme.space(4)} color={theme.colors.typography} />
                                )}
                            </HStack>
                        </Pressable>
                    ))}
                <SelectorRow
                    label={t('targetWorkspace')}
                    value={space ?? t('targetChoose')}
                    loading={state.loading}
                    selected={Boolean(space)}
                    disabled={!state.spaces.length || state.loading}
                    onPress={() => show(menu === 'workspace' ? null : 'workspace')}
                />
                {menu === 'workspace' &&
                    state.spaces.map((s) => (
                        <SelectorRow
                            key={s.id}
                            label={s.name}
                            selected={s.id === state.workspace}
                            value={s.id === state.workspace ? '✓' : ''}
                            onPress={() => {
                                choose({ kind: 'workspace', publication_id: s.id });
                                show(null);
                            }}
                        />
                    ))}
            </SelectorCard>
            {unavailable ? <Text>{t('targetUnavailable')}</Text> : null}
            <HStack style={{ justifyContent: 'space-between', padding: theme.space(4) }}>
                <Pressable accessibilityRole="button" onPress={close}>
                    <Text>{common('cancel')}</Text>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    disabled={Boolean(
                        state.loading || unavailable || (state.gateway && !state.workspace),
                    )}
                    onPress={() => {
                        if (choose({ kind: 'save' })?.outcome === 'changed') close();
                    }}
                >
                    <Text>{common('save')}</Text>
                </Pressable>
            </HStack>
        </ScreenScroll>
    );
};
