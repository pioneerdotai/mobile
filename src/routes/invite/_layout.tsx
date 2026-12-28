import { Stack, router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { leftHeaderButton } from '@/components/navigation/header-buttons';
import { BackButton } from '@/components/buttons/back';
import { transparentHeader, useScreen } from '@/hooks/use-screen';

const InvitationStackLayout = () => {
    const { t } = useTranslation('gateway');
    const { t: settingsT } = useTranslation('settings');
    const { options } = useScreen();

    return (
        <Stack
            screenOptions={{
                ...options,
                ...transparentHeader,
                animation: 'slide_from_right',
                ...leftHeaderButton(<BackButton onPressHandler={() => router.back()} />),
            }}
        >
            <Stack.Screen
                name="index"
                options={{
                    headerTitle: t('invitation.join.title'),
                }}
            />
            <Stack.Screen
                name="username"
                options={{
                    headerTitle: settingsT('profile.username'),
                }}
            />
        </Stack>
    );
};

export default InvitationStackLayout;
