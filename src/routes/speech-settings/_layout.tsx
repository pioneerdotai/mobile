import { Stack } from 'expo-router/js-stack';
import { useTranslation } from 'react-i18next';

import { ComposerSelectorStack } from '@/components/thread/composer/selector-stack';

export default function SpeechSettingsLayout() {
    const { t } = useTranslation('threads');
    return (
        <ComposerSelectorStack title={t('speechSettings')}>
            <Stack.Screen name="voice" options={{ title: t('speechVoice') }} />
        </ComposerSelectorStack>
    );
}
