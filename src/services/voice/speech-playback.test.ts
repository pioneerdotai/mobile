import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { AudioContext, type AudioBuffer } from 'react-native-audio-api';
import { interruptSpeech, speechPeaks, SpeechPlayback } from './speech-playback';

const mockStart = jest.fn();
const mockStop = jest.fn();
let mockTime = 0;
let mockSource: { onended: (() => void) | null };

jest.mock('react-native-audio-api', () => ({
    AudioContext: class {
        get currentTime() {
            return mockTime;
        }
        async resume() {}
        async close() {}
        createBufferSource() {
            const source = {
                onended: null,
                connect() {},
                disconnect() {},
                start: mockStart,
                stop: mockStop,
            };
            mockSource = source;
            return source;
        }
    },
}));

const createContext = () => new AudioContext();
const clip = { duration: 10 } as AudioBuffer;

afterEach(() => {
    interruptSpeech();
    mockTime = 0;
    jest.clearAllMocks();
});

describe('inline speech playback', () => {
    it('uses peak amplitude across each interval, including negative samples', () => {
        const samples = new Float32Array(80);
        samples[0] = -0.75;
        samples[1] = 0.25;
        samples[79] = 1;
        const peaks = speechPeaks(samples, 40);
        expect(peaks[0]).toBe(0.75);
        expect(peaks[1]).toBe(0);
        expect(peaks[39]).toBe(1);
        expect(speechPeaks(peaks, 3)).toEqual([0.75, 0, 1]);
    });

    it('handles an unmeasured wave and very short clips', () => {
        expect(speechPeaks([1], 0)).toEqual([]);
        expect(speechPeaks([0.25], 3)).toEqual([0.25, 0.25, 0.25]);
    });

    it('finishes playback when the native source ends and clears its callback', async () => {
        const progress = jest.fn();
        const playback = new SpeechPlayback(clip, progress, jest.fn(), createContext);
        playback.toggle();
        await Promise.resolve();
        mockSource.onended?.();
        expect(progress).toHaveBeenLastCalledWith(clip.duration, false);
        expect(mockSource.onended).toBeNull();
    });

    it('pauses a previous clip and keeps the playhead on call interruption', async () => {
        const one = jest.fn();
        const two = jest.fn();
        const failed = jest.fn();
        const first = new SpeechPlayback(clip, one, failed, createContext);
        const second = new SpeechPlayback(clip, two, failed, createContext);
        first.toggle();
        await Promise.resolve();
        mockTime = 2;
        second.seek(0.5);
        second.toggle();
        await Promise.resolve();
        expect(one).toHaveBeenLastCalledWith(2, false);
        expect(mockStart).toHaveBeenLastCalledWith(0, 5);
        mockTime = 3;
        interruptSpeech();
        expect(two).toHaveBeenLastCalledWith(6, false);
        expect(mockStop).toHaveBeenCalledTimes(2);
        first.toggle();
        await Promise.resolve();
        expect(mockStart).toHaveBeenLastCalledWith(0, 2);
        expect(failed).not.toHaveBeenCalled();
    });

    it('does not start a source if interrupted while resuming the device', async () => {
        const player = new SpeechPlayback(clip, jest.fn(), jest.fn(), createContext);
        player.toggle();
        interruptSpeech();
        await Promise.resolve();
        expect(mockStart).not.toHaveBeenCalled();
    });
});
