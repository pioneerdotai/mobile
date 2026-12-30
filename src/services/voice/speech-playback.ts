import type { AudioBuffer, AudioBufferSourceNode, AudioContext } from 'react-native-audio-api';

let active: SpeechPlayback | undefined;
export const interruptSpeech = () => active?.pause();

export const decodeSpeech = async (uri: string) => {
    const { decodeAudioData, AudioContext } = await import('react-native-audio-api');
    const buffer = await decodeAudioData(uri, 24000);
    if (!buffer.length || buffer.length > 16_000_000 || buffer.numberOfChannels > 2) {
        throw new Error('Unsupported speech clip');
    }
    // Reduce once at decode time. Layout changes only need this small envelope.
    const peaks = speechPeaks(buffer.getChannelData(0), Math.min(buffer.length, 1024));
    // Waveform decoding must not activate the device audio session.
    return { buffer, peaks, createContext: () => new AudioContext() };
};

export function speechPeaks(samples: ArrayLike<number>, count: number) {
    if (!samples.length || count <= 0) return [];
    const peaks = Array<number>(count);
    for (let i = 0; i < count; i++) {
        const start = Math.floor((i * samples.length) / count);
        const end = Math.floor(((i + 1) * samples.length) / count);
        let peak = Math.abs(samples[start]);
        for (let j = start + 1; j < end; j++) peak = Math.max(peak, Math.abs(samples[j]));
        peaks[i] = peak;
    }
    return peaks;
}

export class SpeechPlayback {
    private context?: AudioContext;
    private source?: AudioBufferSourceNode;
    private timer?: ReturnType<typeof setInterval>;
    private startTime = 0;
    private offset = 0;
    constructor(
        private readonly buffer: AudioBuffer,
        private readonly progress: (seconds: number, playing: boolean) => void,
        private readonly failed: () => void,
        private readonly createContext: () => AudioContext,
    ) {}

    private position() {
        if (!this.source || !this.context) return this.offset;
        return Math.min(
            this.buffer.duration,
            this.offset + Math.max(0, this.context.currentTime - this.startTime),
        );
    }

    pause = () => {
        this.offset = this.position();
        this.dispose();
        this.progress(this.offset, false);
    };

    dispose() {
        if (active === this) active = undefined;
        if (this.timer) clearInterval(this.timer);
        this.timer = undefined;
        const source = this.source;
        const context = this.context;
        this.source = undefined;
        this.context = undefined;
        if (source) {
            source.onended = null;
            try {
                source.stop();
            } catch {
                /* Already ended. */
            }
            try {
                source.disconnect();
            } catch {
                /* The device may have already torn down this context. */
            }
        }
        if (context) void context.close().catch(() => undefined);
    }

    toggle() {
        if (active === this) this.pause();
        else void this.play();
    }

    seek(fraction: number) {
        const resume = active === this;
        this.dispose();
        this.offset = this.buffer.duration * Math.max(0, Math.min(1, fraction));
        this.progress(this.offset, false);
        if (resume && this.offset < this.buffer.duration) void this.play();
    }

    private async play() {
        interruptSpeech();
        active = this;
        if (this.offset >= this.buffer.duration) this.offset = 0;
        let context: AudioContext | undefined;
        try {
            context = this.createContext();
            this.context = context;
            await context.resume();
            if (this.context !== context || active !== this) return;
            const source = context.createBufferSource();
            source.buffer = this.buffer;
            source.connect(context.destination);
            this.source = source;
            this.startTime = context.currentTime;
            source.onended = () => {
                if (this.source !== source) return;
                this.dispose();
                this.offset = this.buffer.duration;
                this.progress(this.offset, false);
            };
            source.start(0, this.offset);
            this.progress(this.offset, true);
            this.timer = setInterval(() => this.progress(this.position(), true), 100);
        } catch {
            if (active !== this || context !== this.context) return;
            this.dispose();
            this.failed();
        }
    }
}
