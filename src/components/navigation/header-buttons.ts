import type { NativeStackHeaderItemCustom, NativeStackNavigationOptions } from 'expo-router';
import { createContext, createElement, type ReactElement } from 'react';
import { ScrollToTopGuard } from 'react-native-screens/experimental';

// Only the iOS native stack renders these custom items. Its navigation bar
// can treat a tap on a plain React Native view as a scroll-to-top request.
export const NativeHeaderItemContext = createContext(false);

// Pioneer buttons draw their own backgrounds. iOS uses the item API to opt out
// of the shared Liquid Glass capsule. Android uses the regular header slots.
function customItems(element: ReactElement | null): NativeStackHeaderItemCustom[] {
    if (!element) return [];
    return [
        {
            type: 'custom',
            element: createElement(
                ScrollToTopGuard,
                null,
                createElement(NativeHeaderItemContext, { value: true }, element),
            ),
            hidesSharedBackground: true,
        },
    ];
}

export const leftHeaderButton = (element: ReactElement) =>
    ({
        headerLeft: () => element,
        unstable_headerLeftItems: () => customItems(element),
    }) satisfies NativeStackNavigationOptions;

export const rightHeaderButton = (element: ReactElement | null) =>
    ({
        headerRight: () => element,
        unstable_headerRightItems: () => customItems(element),
    }) satisfies NativeStackNavigationOptions;
