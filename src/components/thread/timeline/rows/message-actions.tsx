import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native-unistyles';
import { Box } from '@/components/primitives/box';
import { Pressable } from '@/components/primitives/pressable';
import { Text } from '@/components/primitives/text';

export function MessageActions({ children }: { children: ReactNode }) {
    return <Box style={styles.actions}>{children}</Box>;
}

export function MessageAction({ children, disabled, onPress }: {
    children: ReactNode;
    disabled?: boolean;
    onPress: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            disabled={disabled}
            onPress={onPress}
            style={({ pressed }) => [
                styles.button,
                pressed && styles.pressed,
                disabled && styles.disabled,
            ]}
        >
            <Text style={styles.buttonText}>{children}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create((theme) => ({
    actions: {
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        paddingTop: theme.space(2),
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: theme.space(2),
    },
    button: {
        minHeight: theme.space(10),
        justifyContent: 'center',
        maxWidth: '100%',
        paddingHorizontal: theme.space(3),
        paddingVertical: theme.space(1),
        borderRadius: theme.radius.full,
    },
    buttonText: { color: theme.colors.typography, ...theme.fontSize.sm, fontWeight: '500' },
    pressed: { backgroundColor: theme.colors.muted },
    disabled: { opacity: 0.5 },
}));
