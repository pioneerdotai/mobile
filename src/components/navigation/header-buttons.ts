import type { NativeStackHeaderItemCustom, NativeStackNavigationOptions } from 'expo-router';
import type { ReactElement } from 'react';

// Pioneer buttons draw their own backgrounds. iOS uses the item API to opt out
// of the shared Liquid Glass capsule. Android uses the regular header slots.
function customItems(element: ReactElement | null): NativeStackHeaderItemCustom[] {
    return element ? [{ type: 'custom', element, hidesSharedBackground: true }] : [];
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
