import { Stack } from 'expo-router';

import { transparentHeader, useScreen } from '@/hooks/use-screen';

// The outer stack slides the whole editor vertically, including its navigation bar.
export default function EditorLayout() {
    const { options } = useScreen();
    return (
        <Stack
            screenOptions={{
                ...options,
                ...transparentHeader,
                headerBackVisible: false,
                title: '',
            }}
        >
            <Stack.Screen name="index" />
        </Stack>
    );
}
