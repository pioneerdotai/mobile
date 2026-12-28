import { StyleProp, TextStyle, ViewStyle } from 'react-native';
import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native-unistyles';

import { HStack } from '@/components/primitives/hstack';
import { Text } from '@/components/primitives/text';
import { VStack } from '@/components/primitives/vstack';

type HomeCardContentProps = {
    icon: ReactNode;
    title: string;
    subtitle?: string;
    titleStyle?: StyleProp<TextStyle>;
    subtitleStyle?: StyleProp<TextStyle>;
    children?: ReactNode;
};

export const HomeCard = ({
    children,
    allowOverflow,
    style,
}: {
    children: ReactNode;
    allowOverflow?: boolean;
    style?: StyleProp<ViewStyle>;
}) => (
    <VStack style={[styles.card, style, allowOverflow && styles.allowOverflow]}>{children}</VStack>
);

export const HomeCardContent = ({
    icon,
    title,
    titleStyle,
    subtitle,
    subtitleStyle,
    children,
}: HomeCardContentProps) => (
    <HStack style={styles.row}>
        {icon}
        <VStack style={styles.labels}>
            <Text numberOfLines={1} style={[styles.title, titleStyle]}>
                {title}
            </Text>
            {subtitle ? (
                <Text numberOfLines={1} style={[styles.subtitle, subtitleStyle]}>
                    {subtitle}
                </Text>
            ) : null}
        </VStack>
        {children}
    </HStack>
);

const styles = StyleSheet.create((theme) => ({
    card: {
        gap: theme.space(2),
        backgroundColor: theme.colors.foreground,
        borderRadius: theme.radius['3xl'],
        padding: theme.space(3),
        overflow: 'hidden',
    },
    allowOverflow: {
        overflow: 'visible',
    },
    row: {
        gap: theme.space(2),
        alignItems: 'center',
    },
    labels: {
        flex: 1,
        minWidth: 0,
        paddingTop: theme.space(0.5),
        gap: theme.space(1),
    },
    title: {
        fontSize: theme.fontSize.default.fontSize,
        lineHeight: theme.fontSize.default.fontSize,
        color: theme.colors.background,
        fontWeight: theme.fontWeight.semibold.fontWeight,
    },
    subtitle: {
        fontSize: theme.fontSize.xs.fontSize,
        lineHeight: theme.fontSize.xs.fontSize,
        color: theme.colors.background,
        opacity: 0.6,
    },
}));
