import { Stack, router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { leftHeaderButton } from '@/components/navigation/header-buttons';
import { BackButton } from '@/components/buttons/back';
import { transparentHeader, useScreen } from '@/hooks/use-screen';

export default function SettingsStackLayout() {
    const { t } = useTranslation('settings');
    const { options } = useScreen();

    const handleBack = () => {
        router.back();
    };

    return (
        <Stack
            screenOptions={{
                ...options,
                ...transparentHeader,
                ...leftHeaderButton(<BackButton onPressHandler={handleBack} />),
            }}
        >
            <Stack.Screen
                name="notifications"
                options={{ headerTitle: t('notifications.title') }}
            />
            <Stack.Screen name="linked-gateways" options={{ headerTitle: t('links.title') }} />
            <Stack.Screen
                name="language"
                options={{
                    headerTitle: t('language.eyebrow'),
                }}
            />
            <Stack.Screen
                name="theme"
                options={{
                    headerTitle: t('theme.eyebrow'),
                }}
            />
            <Stack.Screen
                name="devices"
                options={{
                    headerTitle: t('devices.eyebrow'),
                }}
            />
            <Stack.Screen
                name="invitations"
                options={{
                    headerTitle: t('invitations.eyebrow'),
                }}
            />
            <Stack.Screen
                name="members"
                options={{
                    headerTitle: t('members.eyebrow'),
                }}
            />
            <Stack.Screen
                name="profile"
                options={{
                    headerTitle: t('profile.editTitle'),
                }}
            />
            <Stack.Screen
                name="username"
                options={{
                    headerTitle: t('profile.username'),
                }}
            />
        </Stack>
    );
}
