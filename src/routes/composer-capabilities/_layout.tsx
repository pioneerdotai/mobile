import { Stack, router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { leftHeaderButton } from '@/components/navigation/header-buttons';
import { CollapseButton } from '@/components/buttons/collapse';
import { transparentHeader, useScreen } from '@/hooks/use-screen';

export default function ComposerCapabilitiesStackLayout() {
    const { t } = useTranslation('threads');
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
                ...leftHeaderButton(<CollapseButton onPressHandler={close} />),
                animation: 'slide_from_right',
                animationTypeForReplace: 'pop',
            }}
        >
            <Stack.Screen name="skills" options={{ title: t('composerAddSkill') }} />
            <Stack.Screen name="apps" options={{ title: t('composerAddApps') }} />
            <Stack.Screen name="plugins" options={{ title: t('composerAddPlugins') }} />
            <Stack.Screen name="mcp" options={{ title: t('composerAddMcp') }} />
        </Stack>
    );
}
