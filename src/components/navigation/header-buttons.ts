import type { NativeStackHeaderItemCustom, NativeStackNavigationOptions } from 'expo-router';
import { createElement, type ReactElement } from 'react';
import { ScrollToTopGuard } from 'react-native-screens/experimental';

// Pioneer buttons draw their own backgrounds. iOS uses the item API to opt out
// of the shared Liquid Glass capsule. Android uses the regular header slots.
function customItems(element: ReactElement | null): NativeStackHeaderItemCustom[] {
    if (!element) return [];
    // A tap on a custom bar item can also trigger UIKit's scroll-to-top gesture.
    // Guard only the button so taps on the rest of the bar still work.
    return [
        {
            type: 'custom',
            element: createElement(ScrollToTopGuard, null, element),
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
