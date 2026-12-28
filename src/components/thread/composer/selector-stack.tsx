import type { ReactNode } from 'react';
import { Stack, router } from 'expo-router';

import { leftHeaderButton } from '@/components/navigation/header-buttons';
import { CollapseButton } from '@/components/buttons/collapse';
import { transparentHeader, useScreen } from '@/hooks/use-screen';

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
                ...transparentHeader,
                animation: 'slide_from_right',
                animationTypeForReplace: 'pop',
            }}
        >
            <Stack.Screen
                name="index"
                options={{
                    title,
                    ...leftHeaderButton(<CollapseButton onPressHandler={close} />),
                }}
            />
            {children}
        </Stack>
    );
}
