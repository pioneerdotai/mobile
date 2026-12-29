import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native-unistyles';
import { VStack } from '@/components/primitives/vstack';
import { HStack } from '@/components/primitives/hstack';
import { Pressable } from '@/components/primitives/pressable';
import { Text } from '@/components/primitives/text';
import { deferPush, expireDeferral, usePushStore } from '@/services/push/preferences';
import { togglePush } from '@/services/push/runtime';

export function PushBanner() {
    const { t } = useTranslation('settings');
    const permission = usePushStore((s) => s.permission);
    const laterUntil = usePushStore((s) => s.laterUntil);
    const asking = usePushStore((s) => s.asking);
    useEffect(() => {
        if (!laterUntil) return;
        const timer = setTimeout(expireDeferral, Math.max(0, laterUntil - Date.now()));
        const listener = AppState.addEventListener('change', expireDeferral);
        return () => {
            clearTimeout(timer);
            listener.remove();
        };
    }, [laterUntil]);
    if (permission === 'unknown' || permission === 'granted' || laterUntil) return null;
    return (
        <VStack style={styles.card}>
            <VStack style={styles.message}>
                <Text style={styles.title}>{t('notifications.prompt')}</Text>
                <Text fontSize="sm" style={styles.text}>
                    {t('notifications.description')}
                </Text>
            </VStack>
            <HStack style={styles.row}>
                <Pressable
                    accessibilityRole="button"
                    hitSlop={8}
                    disabled={asking}
                    onPress={() => void togglePush(true)}
                >
                    <Text fontSize="sm" fontWeight="semibold" style={styles.text}>
                        {t('notifications.turnOn')}
                    </Text>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    hitSlop={8}
                    disabled={asking}
                    onPress={deferPush}
                >
                    <Text fontSize="sm" style={styles.text}>
                        {t('notifications.delay')}
                    </Text>
                </Pressable>
            </HStack>
        </VStack>
    );
}
const styles = StyleSheet.create((theme, rt) => ({
    card: {
        marginTop: theme.space(4),
        padding: theme.space(5),
        gap: theme.space(5),
        backgroundColor: rt.themeName === 'dark' ? theme.colors.white : theme.colors.neutral[950],
        borderRadius: theme.radius['3xl'],
    },
    title: {
        fontSize: theme.fontSize.default.fontSize,
        lineHeight: theme.fontSize.default.fontSize,
        color: theme.colors.background,
        fontWeight: theme.fontWeight.semibold.fontWeight,
    },
    message: { gap: theme.space(1) },
    text: { color: rt.themeName === 'dark' ? theme.colors.neutral[950] : theme.colors.white },
    row: { gap: theme.space(5), flexWrap: 'wrap' },
}));
