import { Redirect } from 'expo-router';
import { CircleAlert, CircleCheck, Clock, RotateCw, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Switch } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import Spinner from '@/components/feedback/spinner';
import { Box } from '@/components/primitives/box';
import { HStack } from '@/components/primitives/hstack';
import { Pressable } from '@/components/primitives/pressable';
import { ScrollView } from '@/components/primitives/scrollview';
import { Text } from '@/components/primitives/text';
import { VStack } from '@/components/primitives/vstack';
import { useGatewayStore } from '@/stores/gateway';
import { linkForEndpoint, type SavedEndpoint } from '@/services/push/bindings';
import { categories } from '@/services/push/categories';
import {
    usePushStore,
    setCategory,
    setGatewayPush,
    type Status,
} from '@/services/push/preferences';
import {
    confirmedLinks,
    refreshPush,
    syncPushPreferences,
    sendTest,
    togglePush,
} from '@/services/push/runtime';

function DeviceAction({
    icon: Icon,
    title,
    onPress,
    disabled,
}: {
    icon?: LucideIcon;
    title: string;
    onPress: () => void;
    disabled?: boolean;
}) {
    const { theme } = useUnistyles();
    return (
        <>
            <Box style={styles.actionDivider} />
            <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled }}
                onPress={onPress}
                disabled={disabled}
                style={({ pressed }) => [styles.deviceRow, (disabled || pressed) && styles.dimmed]}
            >
                <Box style={styles.icon}>
                    {Icon ? (
                        <Icon
                            size={theme.space(5)}
                            strokeWidth={1.6}
                            color={theme.colors.typography}
                        />
                    ) : null}
                </Box>
                <Text fontWeight="medium" style={styles.label}>
                    {title}
                </Text>
            </Pressable>
        </>
    );
}

function DeviceStatus({
    status,
    endpoint,
    name,
    available,
}: {
    status: Status;
    endpoint?: SavedEndpoint;
    name?: string;
    available: boolean;
}) {
    const { t } = useTranslation('settings');
    const { theme } = useUnistyles();
    const [test, setTest] = useState<'sending' | 'sent' | 'failed' | null>(null);
    const tryTest = async () => {
        if (!endpoint || !available) return;
        setTest('sending');
        try {
            await sendTest(endpoint);
            setTest('sent');
        } catch {
            setTest('failed');
            void refreshPush();
        }
    };
    const state = status === 'ready' && test ? test : status;
    const { colors } = theme;
    const icon = { size: theme.space(5), strokeWidth: 1.8 };
    const indicator = () => {
        switch (state) {
            case 'retry':
            case 'failed':
                return <CircleAlert {...icon} color={colors.dangerText} />;
            case 'delayed':
                return <Clock {...icon} color={colors.warningText} />;
            case 'ready':
            case 'sent':
                return <CircleCheck {...icon} color={colors.successText} />;
            default:
                return <Spinner size={icon.size} color={colors.typography} />;
        }
    };

    return (
        <VStack style={styles.section}>
            <Text fontWeight="medium" style={styles.groupTitle}>
                {t('notifications.device')}
            </Text>
            <VStack style={styles.deviceCard}>
                <HStack style={styles.deviceRow} accessible accessibilityLiveRegion="polite">
                    <Box style={styles.icon}>{indicator()}</Box>
                    <VStack style={styles.message}>
                        <Text fontWeight="medium">
                            {t(`notifications.${state === 'off' ? 'connecting' : state}`)}
                        </Text>
                        {(status === 'delayed' || status === 'retry') && (
                            <Text fontSize="sm" style={styles.description}>
                                {t('notifications.autoRetry')}
                            </Text>
                        )}
                    </VStack>
                </HStack>
                {status === 'retry' && (
                    <DeviceAction
                        icon={RotateCw}
                        title={t('notifications.retryButton')}
                        onPress={() => void refreshPush()}
                    />
                )}
                {status === 'ready' && (
                    <DeviceAction
                        title={
                            name ? t('notifications.testFor', { name }) : t('notifications.test')
                        }
                        disabled={!available || test === 'sending'}
                        onPress={tryTest}
                    />
                )}
            </VStack>
        </VStack>
    );
}

type Setting = {
    key: string;
    title: string;
    on: boolean;
    change?: (value: boolean) => void;
    notice?: string;
};

function SwitchGroup({ title, items }: { title: string; items: Setting[] }) {
    if (!items.length) return null;
    return (
        <VStack style={styles.section}>
            <Text fontWeight="medium" style={styles.groupTitle}>
                {title}
            </Text>
            <VStack style={styles.deviceCard}>
                {items.map((item, index) => (
                    <VStack key={item.key}>
                        {index > 0 && <Box style={styles.divider} />}
                        <HStack style={styles.deviceRow}>
                            <VStack style={styles.message}>
                                <Text fontWeight="medium">{item.title}</Text>
                                {item.notice && (
                                    <Text fontSize="sm" style={styles.description}>
                                        {item.notice}
                                    </Text>
                                )}
                            </VStack>
                            <Switch
                                accessibilityLabel={item.title}
                                value={item.on}
                                disabled={!item.change}
                                onValueChange={(value) => {
                                    item.change?.(value);
                                    void syncPushPreferences();
                                }}
                            />
                        </HStack>
                    </VStack>
                ))}
            </VStack>
        </VStack>
    );
}

export default function NotificationSettings() {
    const { t } = useTranslation('settings');
    const {
        permission,
        asking,
        enabled,
        status,
        choices,
        gateways,
        muted,
        notices,
        failedSubscriptions,
    } = usePushStore();
    const { registry, bootstrapped, busy } = useGatewayStore((s) => s);
    const endpoints = [...(registry.remotes ?? []), ...(registry.local ? [registry.local] : [])];
    if (!endpoints.length) {
        return bootstrapped && !busy ? <Redirect href="/(tabs)/settings" /> : null;
    }
    const active = endpoints.find((e) => e.id === registry.active_gateway_id);
    const links = confirmedLinks();
    const items: Setting[] = [];
    const seen = new Set<string>();
    for (const endpoint of active
        ? [active, ...endpoints.filter((e) => e !== active)]
        : endpoints) {
        const link = linkForEndpoint(links, endpoint);
        if (link && seen.has(link.owner)) continue;
        if (link) seen.add(link.owner);
        const problem =
            notices[endpoint.id] ??
            (link && failedSubscriptions.includes(link.id) ? 'retry' : null);
        items.push({
            key: endpoint.id,
            title: endpoint.name,
            on: !!link && (gateways[link.owner] ?? !muted.includes(link.id)),
            change: link ? (value) => setGatewayPush(link.owner, value) : undefined,
            notice: problem
                ? t(`notifications.${problem}`)
                : !link
                  ? t('notifications.notLinked')
                  : undefined,
        });
    }
    const on = permission === 'granted' && enabled;
    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
            <VStack style={styles.card}>
                <VStack style={styles.header}>
                    <Text style={styles.description}>{t('notifications.description')}</Text>
                </VStack>
                <Box style={styles.divider} />
                <HStack style={styles.row}>
                    <Text fontWeight="medium" style={styles.label}>
                        {t('notifications.title')}
                    </Text>
                    <Switch
                        accessibilityLabel={t('notifications.title')}
                        value={on}
                        disabled={asking || permission === 'unknown'}
                        onValueChange={(value) => void togglePush(value)}
                    />
                </HStack>
            </VStack>
            {permission === 'blocked' && (
                <Text style={styles.description}>{t('notifications.blocked')}</Text>
            )}
            {on && (
                <>
                    <SwitchGroup
                        title={t('notifications.events')}
                        items={categories.map((category) => ({
                            key: category,
                            title: t(`notifications.${category}`),
                            on: choices[category] !== false,
                            change: (value) => setCategory(category, value),
                        }))}
                    />
                    <SwitchGroup title={t('notifications.gateways')} items={items} />
                </>
            )}
            {(on || status === 'retry') && (
                <DeviceStatus
                    key={status + active?.id}
                    status={status}
                    endpoint={active}
                    name={active?.name}
                    available={!!active && !!items[0]?.on && !items[0].notice}
                />
            )}
        </ScrollView>
    );
}

const styles = StyleSheet.create((theme, rt) => ({
    container: {
        flex: 1,
        paddingHorizontal: rt.insets.left + theme.space(4),
        paddingRight: rt.insets.right + theme.space(4),
    },
    content: {
        ...theme.screenContentPadding('child'),
        gap: theme.space(5),
    },
    card: {
        backgroundColor: theme.colors.muted,
        padding: theme.space(5),
        borderRadius: theme.radius['4xl'],
        gap: theme.space(3),
    },
    header: { gap: theme.space(2) },
    description: { opacity: 0.65 },
    row: { alignItems: 'center', gap: theme.space(3) },
    label: { flex: 1 },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: theme.colors.border },
    groupTitle: { paddingHorizontal: theme.space(5) },
    section: { gap: theme.space(3) },
    deviceCard: {
        backgroundColor: theme.colors.muted,
        borderRadius: theme.radius['4xl'],
        paddingHorizontal: theme.space(5),
        paddingVertical: theme.space(1),
    },
    deviceRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space(3),
        paddingVertical: theme.space(3),
        minHeight: theme.space(14),
    },
    icon: { width: theme.space(6), alignItems: 'center' },
    message: { flex: 1, gap: theme.space(1) },
    actionDivider: {
        marginLeft: theme.space(9),
        height: StyleSheet.hairlineWidth,
        backgroundColor: theme.colors.border,
    },
    dimmed: { opacity: 0.5 },
}));
