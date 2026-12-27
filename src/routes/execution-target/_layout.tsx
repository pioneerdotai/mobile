import { useTranslation } from 'react-i18next';
import { ComposerSelectorStack } from '@/components/thread/composer/selector-stack';

export default function TargetLayout() {
    const { t } = useTranslation('threads');
    return <ComposerSelectorStack title={t('targetTitle')}>{null}</ComposerSelectorStack>;
}
