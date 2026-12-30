import type { NativeStackNavigationOptions } from 'expo-router';
import { useUnistyles } from 'react-native-unistyles';

// A parent screen can reach the nested screen's first ScrollView when attaching
// its controller, even when the parent navigation bar is hidden.
export const screenScrollEdgeEffects = { top: 'soft' } as const;

export const transparentHeader = {
    headerTransparent: true,
    headerStyle: { backgroundColor: 'transparent' },
    // UIKit uses the scroll-edge appearance even for a regular inline title.
    headerLargeStyle: { backgroundColor: 'transparent' },
    headerLargeTitleShadowVisible: false,
} satisfies NativeStackNavigationOptions;

export const useScreen = () => {
    const { theme } = useUnistyles();

    const options = {
        scrollEdgeEffects: screenScrollEdgeEffects,
        headerBackButtonDisplayMode: 'minimal',
        headerShadowVisible: false,
        headerTintColor: theme.colors.typography,
        headerTitleAlign: 'center',
        headerStyle: { backgroundColor: theme.colors.background },
        headerTitleStyle: {
            fontWeight: 'bold',
            fontSize: 17,
            color: theme.colors.typography,
        },
        contentStyle: { backgroundColor: theme.colors.background },
    } satisfies NativeStackNavigationOptions;

    return { options };
};
