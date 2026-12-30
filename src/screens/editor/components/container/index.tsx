import { FC, ReactNode, useMemo } from 'react';
import { Platform } from 'react-native';
import { ScrollViewMarker } from 'react-native-screens/experimental';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useTranslation } from 'react-i18next';

import { VStack } from '@/components/primitives/vstack';
import { ScrollView } from '@/components/primitives/scrollview';
import { Box } from '@/components/primitives/box';
import { KeyboardAvoidingView } from '@/components/primitives/keyboard';

import { screenScrollEdgeEffects } from '@/hooks/use-screen';
import { Header } from '../header';
import Button from '../button';

interface ContainerProps {
    title?: string | null;
    description?: string | null;
    loading?: boolean;
    submitDisabled?: boolean;
    buttonHidden?: boolean;
    handleSubmit: () => void;
    handleClose?: (() => void) | null;
    buttonLabel?: string;
    children: ReactNode;
}

const styles = StyleSheet.create((theme) => ({
    keyboard: {
        flex: 1,
    },
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    scroll: { flex: 1 },
    contentWrapper: {
        flexGrow: 1,
        ...theme.screenContentPadding('editor'),
    },
    content: {
        flexGrow: 1,
        gap: theme.space(3),
    },
}));

const Container: FC<ContainerProps> = ({
    title,
    description,
    loading,
    submitDisabled,
    buttonHidden,
    handleSubmit,
    handleClose,
    buttonLabel,
    children,
}) => {
    const { t } = useTranslation(['common']);
    const { rt } = useUnistyles();

    const button = useMemo(() => {
        if (buttonLabel) {
            return buttonLabel;
        }
        return t('save', { ns: 'common' });
    }, [buttonLabel, t]);

    const form = (
        <ScrollView contentContainerStyle={styles.contentWrapper}>
            <VStack style={styles.content}>{children}</VStack>
        </ScrollView>
    );

    return (
        <KeyboardAvoidingView
            behavior="padding"
            keyboardVerticalOffset={0 - rt.insets.bottom}
            style={styles.keyboard}
        >
            <Box style={styles.container}>
                <Header title={title} description={description} handleClose={handleClose} />
                {Platform.OS === 'ios' ? (
                    <ScrollViewMarker
                        style={styles.scroll}
                        scrollEdgeEffects={screenScrollEdgeEffects}
                    >
                        {form}
                    </ScrollViewMarker>
                ) : (
                    form
                )}
                {!buttonHidden && (
                    <Button
                        title={button}
                        loading={loading}
                        submitDisabled={submitDisabled}
                        handleSubmit={handleSubmit}
                    />
                )}
            </Box>
        </KeyboardAvoidingView>
    );
};

export { Container };
