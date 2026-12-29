import { Stack, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';

import ThreadScreen from '@/screens/thread';
import { useThreadOpeningRoute } from '@/services/telemetry/thread-opening';
import { useThreadScreen } from '@/screens/thread/hooks';

const normalizeRouteParam = (value: string | string[] | undefined): string | null => {
    const raw = Array.isArray(value) ? value[0] : value;
    const normalized = raw?.trim();
    return normalized ? normalized : null;
};

const InvalidThreadRoute = () => {
    return (
        <View style={{ alignItems: 'center', flex: 1, justifyContent: 'center' }}>
            <Text>Invalid thread</Text>
        </View>
    );
};

const ChildThreadRoute = () => {
    const { options } = useThreadScreen();
    const params = useLocalSearchParams<{
        threadId?: string | string[];
        parentThreadId?: string | string[];
        taskTitle?: string | string[];
    }>();
    const threadId = normalizeRouteParam(params.threadId);
    const openingAttempt = useThreadOpeningRoute(threadId);

    return (
        <>
            <Stack.Screen options={options} />
            {threadId ? (
                <ThreadScreen threadId={threadId} taskChildThread openingAttempt={openingAttempt} />
            ) : (
                <InvalidThreadRoute />
            )}
        </>
    );
};

export default ChildThreadRoute;
