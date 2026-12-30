import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native-unistyles';

import { CloseButton } from '@/components/buttons/close';
import { rightHeaderButton } from '@/components/navigation/header-buttons';
import { HStack } from '@/components/primitives/hstack';
import { Text } from '@/components/primitives/text';
import { VStack } from '@/components/primitives/vstack';
import { useScreen } from '@/hooks/use-screen';

interface HeaderProps {
    title?: string | null;
    description?: string | null;
    handleClose?: (() => void) | null;
    closeDisabled?: boolean;
    actions?: ReactNode;
}

export const Header = ({
    title,
    description,
    handleClose,
    actions,
    closeDisabled,
}: HeaderProps) => {
    const { t } = useTranslation('threads');
    const { options } = useScreen();

    const right =
        actions || handleClose ? (
            <HStack style={styles.actions}>
                {actions}
                {handleClose && (
                    <CloseButton
                        accessibilityLabel={t('dismiss')}
                        disabled={closeDisabled}
                        onPressHandler={handleClose}
                    />
                )}
            </HStack>
        ) : null;

    return (
        <Stack.Screen
            options={{
                headerTitle: description
                    ? () => (
                          <VStack style={styles.title}>
                              {title && (
                                  <Text style={options.headerTitleStyle} numberOfLines={1}>
                                      {title}
                                  </Text>
                              )}
                              <Text fontSize="xs" numberOfLines={1} style={styles.description}>
                                  {description}
                              </Text>
                          </VStack>
                      )
                    : (title ?? ''),
                ...rightHeaderButton(right),
            }}
        />
    );
};

const styles = StyleSheet.create((theme) => ({
    title: {
        alignItems: 'center',
        maxWidth: '100%',
    },
    description: {
        color: theme.colors.textMuted,
    },
    actions: {
        alignItems: 'center',
        gap: theme.space(2),
    },
}));
