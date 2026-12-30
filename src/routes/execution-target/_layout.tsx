import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ComposerTargetPickerProvider } from '@/client/composer-target-picker';
import { ComposerSelectorStack } from '@/components/thread/composer/selector-stack';

export default function TargetLayout() {
    const { t } = useTranslation('threads');
    return (
        <ComposerTargetPickerProvider>
            <ComposerSelectorStack title={t('targetTitle')}>
                <Stack.Screen name="gateway" options={{ title: t('targetGateway') }} />
                <Stack.Screen name="workspace" options={{ title: t('targetWorkspace') }} />
            </ComposerSelectorStack>
        </ComposerTargetPickerProvider>
    );
}
