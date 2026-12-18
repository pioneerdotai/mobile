import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { interruptSpeech } from '@/services/voice/speech-playback';

// The parent unmounts this view on dismissal or when artifact access changes.
export function LocalVideoPlayer({ uri, onError }: { uri: string; onError: () => void }) {
    const player = useVideoPlayer(uri, (instance) => {
        instance.play();
    });
    useEffect(() => {
        interruptSpeech();
    }, []);
    const { width, height } = useWindowDimensions();
    const status = useEvent(player, 'statusChange')?.status ?? player.status;
    const track = useEvent(player, 'videoTrackChange')?.videoTrack ?? player.videoTrack;
    const size = track?.size;
    useEffect(() => {
        if (status === 'error') onError();
    }, [status, onError]);

    // Leave the letterboxing to the themed viewer, outside the native player.
    const scale =
        size && size.width > 0 && size.height > 0
            ? Math.min(width / size.width, height / size.height)
            : null;
    return (
        <VideoView
            style={
                size && scale
                    ? { width: size.width * scale, height: size.height * scale }
                    : StyleSheet.absoluteFill
            }
            player={player}
            nativeControls
            contentFit="contain"
        />
    );
}
