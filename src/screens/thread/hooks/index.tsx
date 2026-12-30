import { beginThreadOpening, threadOpening } from '@/services/telemetry/thread-opening';
import { leftHeaderButton, rightHeaderButton } from '@/components/navigation/header-buttons';
import { dispatchNavigation, navigationSnapshot } from '@/client/navigation';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles, StyleSheet } from 'react-native-unistyles';

import { ActionsButton } from '@/components/buttons/actions';
import { CollapseButton } from '@/components/buttons/collapse';
import { BackButton } from '@/components/buttons/back';
import { View } from 'react-native';
import { CallBanner, ThreadCallButton, useCallBanner } from '@/components/calls';
import type { CallTarget } from '@/services/calls/gateway';

type UseThreadScreenOptions = {
    threadId?: string | null;
    backToInbox?: boolean;
    onActionsPress?: () => void;
    callTarget?: CallTarget | null;
};

const useThreadScreen = ({
    backToInbox = false,
    threadId: explicitThreadId,
    onActionsPress,
    callTarget,
}: UseThreadScreenOptions = {}) => {
    const { theme, rt } = useUnistyles();
    const { t } = useTranslation('threads');
    const params = useLocalSearchParams<{
        parentThreadId?: string | string[];
        threadId?: string | string[];
    }>();
    const parentThreadId = normalizeRouteParam(params.parentThreadId);
    const threadId = explicitThreadId ?? normalizeRouteParam(params.threadId);
    const isTaskChildThread = Boolean(parentThreadId);
    const showCallBanner = useCallBanner();
    const top = rt?.insets.top ?? 0;

    const handleBack = () => {
        if (router.canGoBack()) router.back();
        else router.navigate('/');
    };

    const handleTaskBack = () => {
        const parent = navigationSnapshot()?.lineage.at(-1)?.parent_thread_id ?? parentThreadId;
        if (parent) beginThreadOpening(parent);
        dispatchNavigation(
            { kind: 'pop_task_thread' },
            null,
            parent ? threadOpening.navigationKey(parent) : undefined,
        );
        if (parent) {
            if (router.canGoBack()) {
                router.back();
            } else {
                router.replace({
                    pathname: '/thread/[threadId]',
                    params: { threadId: parent },
                });
            }
            return;
        }

        handleBack();
    };

    const headerLeft = isTaskChildThread ? (
        <BackButton onPressHandler={handleTaskBack} />
    ) : backToInbox ? (
        <BackButton onPressHandler={handleBack} />
    ) : (
        <CollapseButton onPressHandler={handleBack} />
    );

    const actions = !isTaskChildThread && threadId ? onActionsPress : undefined;

    const headerRight =
        callTarget || actions ? (
            <View style={styles.headerRightContainer}>
                {callTarget && <ThreadCallButton target={callTarget} />}
                {actions && (
                    <ActionsButton
                        accessibilityLabel={t('threadActions')}
                        onPressHandler={actions}
                    />
                )}
            </View>
        ) : null;

    return {
        name: 'index',
        options: {
            ...leftHeaderButton(headerLeft),
            ...rightHeaderButton(headerRight),
            header: showCallBanner
                ? () => (
                      <View style={{ paddingTop: top, backgroundColor: theme.colors.background }}>
                          <CallBanner />
                          <View
                              style={{
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  paddingHorizontal: 16,
                                  height: Math.max(44, theme.screenHeaderHeight() - top),
                              }}
                          >
                              {headerLeft}
                              {headerRight}
                          </View>
                      </View>
                  )
                : undefined,
        },
    };
};

const normalizeRouteParam = (value: string | string[] | undefined): string | null => {
    const raw = Array.isArray(value) ? value[0] : value;
    const normalized = raw?.trim();
    return normalized ? normalized : null;
};

const styles = StyleSheet.create((theme, rt) => ({
    headerRightContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space(1),
    },
}));

export { useThreadScreen };
