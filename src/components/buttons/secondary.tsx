import { StyleSheet } from 'react-native-unistyles';

import { Button, ButtonProps } from './base';

const styles = StyleSheet.create((theme, rt) => ({
    container: {
        backgroundColor: theme.colors.muted,
    },
    title: {
        color: rt.themeName === 'dark' ? theme.colors.neutral[50] : theme.colors.neutral[950],
    },
}));

const SecondaryButton = ({ containerStyle, textStyle, ...rest }: ButtonProps) => {
    return (
        <Button
            containerStyle={[styles.container, containerStyle]}
            textStyle={[styles.title, textStyle]}
            {...rest}
        />
    );
};

export { SecondaryButton };
