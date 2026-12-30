import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ComposerSelectorStack } from '@/components/thread/composer/selector-stack';
import { ComposerModelPickerProvider } from '@/client/composer-model-picker';

export default function ModelSelectorStackLayout() {
    const { t } = useTranslation('threads');
    return (
        <ComposerModelPickerProvider>
            <ComposerSelectorStack title={t('modelSelectorTitle')}>
                <Stack.Screen
                    name="provider"
                    options={{ title: t('modelSelectorProviderTitle') }}
                />
                <Stack.Screen name="model" options={{ title: t('modelSelectorModelTitle') }} />
                <Stack.Screen
                    name="service-tier"
                    options={{ title: t('modelSelectorServiceLabel') }}
                />
                <Stack.Screen
                    name="context-window"
                    options={{ title: t('modelSelectorContextLabel') }}
                />
                <Stack.Screen
                    name="reasoning-effort"
                    options={{ title: t('modelSelectorReasoningTitle') }}
                />
            </ComposerSelectorStack>
        </ComposerModelPickerProvider>
    );
}
