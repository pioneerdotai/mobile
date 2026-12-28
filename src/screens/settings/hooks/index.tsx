import { useUnistyles } from 'react-native-unistyles';

export const useSettingsTab = () => {
    const { theme } = useUnistyles();

    return {
        name: 'settings',
        options: {
            headerTransparent: true,
            headerShadowVisible: false,
            headerStyle: { height: theme.screenHeaderHeight(), backgroundColor: 'transparent' },
        },
    };
};
