import type * as LiveKitNative from '@livekit/react-native';
import type * as LiveKit from 'livekit-client';
import { Platform } from 'react-native';

import { interruptSpeech } from '@/services/voice/speech-playback';

// Load WebRTC only when joining a call. Its globals must exist before the SDK starts.
let native: typeof LiveKitNative | undefined;
let sdk: typeof LiveKit | undefined;

export const prepareCallMedia = async () => {
    if (!native) {
        const module = await import('@livekit/react-native');
        if (!native) {
            module.registerGlobals();
            native = module;
        }
    }
    sdk ??= await import('livekit-client');
};

export const getCallSdk = () => {
    if (!sdk) throw new Error('Call SDK is not ready');
    return sdk;
};
const nativeMedia = () => {
    if (!native) throw new Error('Call media is not ready');
    return native;
};
export const getCallVideoRenderer = () => nativeMedia().VideoTrack;

export const startCallAudio = () => {
    interruptSpeech();
    return nativeMedia().AudioSession.startAudioSession();
};

export const newCallRoom = () => new (getCallSdk().Room)();

export const requestCallPermission = async (device: 'microphone' | 'camera') => {
    const { PERMISSIONS, request, RESULTS } = await import('react-native-permissions');
    const permissions =
        Platform.OS === 'ios'
            ? { microphone: PERMISSIONS.IOS.MICROPHONE, camera: PERMISSIONS.IOS.CAMERA }
            : { microphone: PERMISSIONS.ANDROID.RECORD_AUDIO, camera: PERMISSIONS.ANDROID.CAMERA };
    return (await request(permissions[device])) === RESULTS.GRANTED;
};

export async function closeCallRoom(room: LiveKit.Room, audioStarting: Promise<void> | null) {
    try {
        // Release capture before disconnect can wait on signaling.
        for (const publication of room.localParticipant.trackPublications.values()) {
            publication.track?.stop();
        }
    } finally {
        try {
            await room.disconnect(true);
        } finally {
            await audioStarting?.catch(() => undefined);
            await native?.AudioSession.stopAudioSession();
        }
    }
}
