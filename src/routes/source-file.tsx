import { useCallback, useEffect, useMemo, useState } from 'react';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { leftHeaderButton } from '@/components/navigation/header-buttons';
import { CollapseButton } from '@/components/buttons/collapse';
import SourceFileScreen from '@/screens/source-file';
import { releaseThreadFileIntent, resolveThreadFileIntent } from '@/services/thread-files/intent';

const normalizeRouteParam = (value: string | string[] | undefined): string | null => {
    const raw = Array.isArray(value) ? value[0] : value;
    const normalized = raw?.trim();
    return normalized ? normalized : null;
};

const SourceFileRoute = () => {
    const { t } = useTranslation('editor');
    const params = useLocalSearchParams<{ intent?: string | string[] }>();
    const intentId = normalizeRouteParam(params.intent);
    const intent = useMemo(() => (intentId ? resolveThreadFileIntent(intentId) : null), [intentId]);
    const [fileName, setFileName] = useState<string | null>(null);
    const handleFileNameChange = useCallback((nextFileName: string) => {
        setFileName(nextFileName);
    }, []);

    const close = () => {
        if (router.canGoBack()) router.back();
        else router.navigate('/');
    };

    useEffect(() => {
        return () => {
            if (intentId) releaseThreadFileIntent(intentId);
        };
    }, [intentId]);

    return (
        <>
            <Stack.Screen
                options={{
                    title: fileName ?? t('fileViewerTitle'),
                    ...leftHeaderButton(<CollapseButton onPressHandler={close} />),
                }}
            />
            <SourceFileScreen
                intentId={intentId ?? 'missing'}
                intent={intent}
                onFileNameChange={handleFileNameChange}
            />
        </>
    );
};

export default SourceFileRoute;
