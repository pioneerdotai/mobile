import React from 'react';
import { Tabs } from 'expo-router/js-tabs';
import { useUnistyles } from 'react-native-unistyles';

import { Menu } from '@/components/overlays/menu';
import { useSettingsTab } from '@/screens/settings/hooks';

export const unstable_settings = {
    initialRouteName: '(home)',
};

export default function TabLayout() {
    const { theme } = useUnistyles();

    const settings = useSettingsTab();

    return (
        <Tabs
            tabBar={(props) => <Menu {...props} />}
            screenOptions={{
                sceneStyle: { backgroundColor: theme.colors.background },
                headerTitle: () => null,
                headerLeft: () => null,
            }}
        >
            <Tabs.Screen
                name="(home)"
                options={{
                    headerShown: false,
                }}
            />
            <Tabs.Screen {...settings} />
        </Tabs>
    );
}
