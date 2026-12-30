import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native-unistyles';
import { decodeSpeech, speechPeaks, SpeechPlayback } from '@/services/voice/speech-playback';
import { MediaControl } from '../../media-viewer';

const BAR_WIDTH = 1;
const BAR_GAP = 1;

const clock = (seconds: number) =>
    Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');

export const SpeechPlayer = ({ uri }: { uri: string }) => {
    const [attempt, retry] = useState(0);
    return (
        <SpeechClip
            key={JSON.stringify([uri, attempt])}
            uri={uri}
            onRetry={() => retry((n) => n + 1)}
        />
    );
};

const SpeechClip = ({ uri, onRetry }: { uri: string; onRetry: () => void }) => {
    const { t } = useTranslation('threads');
    const player = useRef<SpeechPlayback | null>(null);
    const [audio, setAudio] = useState<{ duration: number; peaks: number[] }>();
    const [progress, setProgress] = useState({ seconds: 0, playing: false });
    const [failed, setFailed] = useState(false);
    const [width, setWidth] = useState(0);
    const barCount = Math.floor((width + BAR_GAP) / (BAR_WIDTH + BAR_GAP));
    const bars = useMemo(
        () => (audio ? speechPeaks(audio.peaks, barCount) : []),
        [audio, barCount],
    );

    useEffect(() => {
        let disposed = false;
        void decodeSpeech(uri)
            .then(({ buffer, peaks, createContext }) => {
                if (disposed) return;
                player.current = new SpeechPlayback(
                    buffer,
                    (seconds, playing) => setProgress({ seconds, playing }),
                    () => setFailed(true),
                    createContext,
                );
                setAudio({ duration: buffer.duration, peaks });
            })
            .catch(() => {
                if (!disposed) setFailed(true);
            });
        const subscription = AppState.addEventListener('change', (state) => {
            if (state !== 'active') player.current?.pause();
        });
        return () => {
            disposed = true;
            subscription.remove();
            player.current?.dispose();
            player.current = null;
        };
    }, [uri]);

    if (failed)
        return (
            <Pressable accessibilityRole="button" style={styles.container} onPress={onRetry}>
                <Text style={styles.label}>
                    {t('speechFailed')} · {t('common:retry')}
                </Text>
            </Pressable>
        );
    const fraction = audio ? progress.seconds / audio.duration : 0;
    return (
        <View style={styles.container}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={progress.playing ? t('pauseSpeech') : t('playSpeech')}
                disabled={!audio}
                hitSlop={6}
                onPress={() => player.current?.toggle()}
            >
                <MediaControl icon={progress.playing ? 'pause' : 'play'} />
            </Pressable>
            <Pressable
                accessibilityRole="adjustable"
                accessibilityLabel={t('generatedSpeech')}
                accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
                accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
                onAccessibilityAction={({ nativeEvent }) =>
                    player.current?.seek(
                        fraction + (nativeEvent.actionName === 'increment' ? 0.1 : -0.1),
                    )
                }
                onLayout={(event) => {
                    setWidth(event.nativeEvent.layout.width);
                }}
                onPress={(event) => {
                    if (width > 0) player.current?.seek(event.nativeEvent.locationX / width);
                }}
                style={styles.wave}
            >
                {bars.map((peak, index) => (
                    <View
                        pointerEvents="none"
                        key={index}
                        style={[
                            styles.bar,
                            { height: 3 + Math.sqrt(Math.min(1, peak)) * 24 },
                            index < bars.length * fraction ? styles.played : null,
                        ]}
                    />
                ))}
            </Pressable>
            {audio ? (
                <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[styles.time, audio.duration >= 600 && styles.longTime]}
                >
                    {clock(progress.seconds)} / {clock(audio.duration)}
                </Text>
            ) : null}
        </View>
    );
};

const styles = StyleSheet.create((theme) => ({
    container: {
        flex: 1,
        backgroundColor: theme.colors.muted,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: theme.space(3),
        gap: theme.space(3),
    },
    label: { color: theme.colors.textMuted, fontSize: 11, flexShrink: 1 },
    time: {
        width: 64,
        flexShrink: 0,
        textAlign: 'right',
        color: theme.colors.textMuted,
        fontSize: 11,
        fontVariant: ['tabular-nums'],
    },
    longTime: { width: 80 },
    wave: {
        flex: 1,
        minWidth: 0,
        height: 34,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: BAR_GAP,
    },
    bar: {
        width: BAR_WIDTH,
        borderRadius: 3,
        backgroundColor: theme.colors.textMuted,
        opacity: 0.5,
    },
    played: { backgroundColor: theme.colors.foreground, opacity: 1 },
}));
