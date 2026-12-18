import type { ReactNode } from 'react';
import { router } from 'expo-router';
import { Stack } from 'expo-router/js-stack';

import { CollapseButton } from '@/components/buttons/collapse';
import { useScreen } from '@/hooks/use-screen';

export function ComposerSelectorStack({ title, children }: { title: string; children: ReactNode }) {
    const { options } = useScreen();

    const close = () => {
        if (router.canGoBack()) {
            router.back();
        } else {
            router.navigate('/');
        }
    };

    return (
        <Stack
            screenOptions={{
                ...options,
                headerShown: true,
                headerMode: 'screen',
                headerTransparent: true,
                headerStyle: {
                    ...options.headerStyle,
                    backgroundColor: 'transparent',
                },
                animation: 'slide_from_right',
                animationTypeForReplace: 'pop',
            }}
        >
            <Stack.Screen
                name="index"
                options={{
                    title,
                    headerLeft: () => <CollapseButton onPressHandler={close} />,
                }}
            />
            {children}
        </Stack>
    );
}
