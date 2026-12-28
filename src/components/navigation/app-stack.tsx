import { useMemo } from 'react';
import { useUnistyles } from 'react-native-unistyles';
import {
    DarkTheme,
    DefaultTheme,
    Stack,
    ThemeProvider,
    type NativeStackNavigationOptions,
} from 'expo-router';
import { transparentHeader, useScreen } from '@/hooks/use-screen';

const fromBottom = {
    animation: 'slide_from_bottom',
    animationTypeForReplace: 'pop',
} satisfies NativeStackNavigationOptions;

const fromBottomWithHeader = {
    ...fromBottom,
    ...transparentHeader,
    headerShown: true,
    title: '',
} satisfies NativeStackNavigationOptions;

export const AppStack = () => {
    const { options } = useScreen();
    const { theme } = useUnistyles();
    const base = theme.appearance === 'dark' ? DarkTheme : DefaultTheme;
    const { background, typography } = theme.colors;
    // Native Stack takes its transition container color from the navigation theme.
    const navigationTheme = useMemo(
        () => ({
            ...base,
            colors: { ...base.colors, background, card: background, text: typography },
        }),
        [base, background, typography],
    );

    return (
        <ThemeProvider value={navigationTheme}>
            <Stack screenOptions={{ ...options, headerShown: false }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="thread" options={fromBottom} />
                <Stack.Screen name="inbox" options={fromBottom} />
                <Stack.Screen name="message-revisions" options={fromBottomWithHeader} />
                <Stack.Screen name="agents-doc" options={fromBottomWithHeader} />
                <Stack.Screen name="source-file" options={fromBottomWithHeader} />
                <Stack.Screen name="editor" options={fromBottom} />
                <Stack.Screen name="model-selector" options={fromBottom} />
                <Stack.Screen name="speech-settings" options={fromBottom} />
                <Stack.Screen name="execution-target" options={fromBottom} />
                <Stack.Screen name="settings" />
                <Stack.Screen name="activate" options={fromBottom} />
                <Stack.Screen
                    name="invite"
                    options={{ animation: 'slide_from_right', animationTypeForReplace: 'pop' }}
                />
                <Stack.Screen name="composer-capabilities" options={fromBottom} />
            </Stack>
        </ThemeProvider>
    );
};
