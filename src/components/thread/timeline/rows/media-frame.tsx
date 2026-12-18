import { useEffect, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, {
    cancelAnimation,
    useReducedMotion,
    useSharedValue,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';
import { StyleSheet } from 'react-native-unistyles';

import { MediaControl } from '../../media-viewer';
import {
    TIMELINE_AGENT_MESSAGE_VERTICAL_PADDING_UNITS,
    TIMELINE_AVATAR_RAIL_WIDTH_UNITS,
} from '../timeline-grouping';

export const MediaFrame = ({
    children,
    speech = false,
}: {
    children: ReactNode;
    speech?: boolean;
}) => (
    <View style={styles.column}>
        <View style={speech ? styles.speech : styles.video}>{children}</View>
    </View>
);

export const VideoTile = ({ onPlay }: { onPlay: () => void }) => {
    const { t } = useTranslation('threads');
    return (
        <MediaFrame>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('openGeneratedVideo')}
                style={styles.play}
                onPress={onPlay}
            >
                <MediaControl icon="play" />
            </Pressable>
        </MediaFrame>
    );
};

export const MediaSkeleton = ({ speech = false }: { speech?: boolean }) => {
    const { t } = useTranslation('threads');
    const reducedMotion = useReducedMotion();
    const opacity = useSharedValue(1);
    useEffect(() => {
        opacity.value = reducedMotion
            ? 1
            : withRepeat(withTiming(0.5, { duration: 900 }), -1, true);
        return () => cancelAnimation(opacity);
    }, [opacity, reducedMotion]);

    return (
        <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={t('timelineRunning')}
            style={styles.pending}
        >
            <MediaFrame speech={speech}>
                <Animated.View style={[styles.surface, { opacity }]} />
            </MediaFrame>
        </View>
    );
};

const styles = StyleSheet.create((theme) => {
    const frame = {
        marginLeft: theme.space(TIMELINE_AVATAR_RAIL_WIDTH_UNITS),
        width: '75%',
        flexShrink: 1,
        borderRadius: theme.radius['2xl'],
        overflow: 'hidden',
    } as const;
    return {
        pending: { paddingVertical: theme.space(TIMELINE_AGENT_MESSAGE_VERTICAL_PADDING_UNITS) },
        // Measure 75% before the avatar rail, then shrink to the message body on narrow screens.
        column: {
            flexDirection: 'row',
            marginLeft: -theme.space(TIMELINE_AVATAR_RAIL_WIDTH_UNITS),
        },
        video: { ...frame, aspectRatio: 4 / 3 },
        speech: { ...frame, height: 72 },
        surface: { flex: 1, backgroundColor: theme.colors.muted },
        play: {
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.colors.muted,
        },
    };
});
