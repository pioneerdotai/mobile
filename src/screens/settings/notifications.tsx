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
import { usePushStore, type Status } from '@/services/push/preferences';
import { refreshPush, sendTest, togglePush } from '@/services/push/runtime';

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

function DeviceStatus({ status }: { status: Status }) {
    const { t } = useTranslation('settings');
    const { theme } = useUnistyles();
    const gatewayNotice = usePushStore((state) => state.gatewayNotice);
    const [test, setTest] = useState<'sending' | 'sent' | 'failed' | null>(null);
    const tryTest = async () => {
        setTest('sending');
        try {
            await sendTest();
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
            <VStack style={styles.deviceCard}>
                <HStack style={styles.deviceRow} accessible accessibilityLiveRegion="polite">
                    <Box style={styles.icon}>{indicator()}</Box>
                    <VStack style={styles.message}>
                        <Text fontWeight="medium">
                            {t(`notifications.${state === 'off' ? 'connecting' : state}`)}
                        </Text>
                        {status === 'ready' && gatewayNotice && (
                            <Text fontSize="sm" style={styles.description}>
                                {t(`notifications.${gatewayNotice}`)}
                            </Text>
                        )}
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
                        title={t('notifications.test')}
                        disabled={test === 'sending'}
                        onPress={tryTest}
                    />
                )}
            </VStack>
        </VStack>
    );
}

export default function NotificationSettings() {
    const { t } = useTranslation('settings');
    const { permission, asking, enabled, status } = usePushStore();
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
            {(on || status === 'retry') && <DeviceStatus key={status} status={status} />}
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
