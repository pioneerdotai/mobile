import { Stack } from 'expo-router';

import { transparentHeader, useScreen } from '@/hooks/use-screen';

export default function ThreadStackLayout({ inbox = false }: { inbox?: boolean } = {}) {
    const { options } = useScreen();

    return (
        <Stack
            screenOptions={({ route }) => ({
                ...options,
                ...(inbox && route.name === 'index' ? {} : transparentHeader),
                animation: 'slide_from_right',
                animationTypeForReplace: 'pop',
                title: '',
            })}
        >
            {inbox ? (
                <Stack.Screen name="index" />
            ) : (
                <Stack.Screen name="new" options={{ animation: 'slide_from_bottom' }} />
            )}
            <Stack.Screen name={inbox ? 'thread/[threadId]' : '[threadId]'} />
            <Stack.Screen name="child/[threadId]" />
            <Stack.Screen name="members/[threadId]" />
        </Stack>
    );
}
