import { afterEach, expect, it, jest } from '@jest/globals';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Modal, Pressable, Text, View } from 'react-native';
import { pioneerClient } from '@/client';
import type { ArtifactRef } from '@/client/generated/timeline_snapshot';
import { MediaSkeleton, VideoTile } from './media-frame';
import { ArtifactMedia } from './generated-media-row';

let mockCanRead = true;
let mockActiveGeneration: number | undefined;
jest.mock('react-native-unistyles', () => {
    const theme = {
        space: (n: number) => n * 4,
        radius: { '2xl': 16, full: 9999 },
        colors: { background: '#fff', foreground: '#000', muted: '#eee' },
    };
    return {
        StyleSheet: {
            create: (styles: unknown) => (typeof styles === 'function' ? styles(theme) : styles),
        },
        useUnistyles: () => ({ theme }),
    };
});
jest.mock('react-native-reanimated', () => ({
    __esModule: true,
    default: { View: 'AnimatedView' },
    useReducedMotion: () => true,
    useSharedValue: (value: number) => ({ value }),
    cancelAnimation: jest.fn(),
}));
jest.mock('@/client', () => ({ pioneerClient: { artifactDownload: jest.fn() } }));
jest.mock('@/client/thread-capabilities', () => ({
    useThreadCapabilities: () => ({
        workspace_id: 'ws',
        request: { kind: 'ready' },
        snapshot: {
            principal_id: 'reader',
            authorization_revision: 1,
            thread: { capabilities: { can_read_artifacts: mockCanRead } },
        },
    }),
}));
jest.mock('@/client/thread-artifacts', () => ({
    useThreadArtifacts: () => ({
        actions:
            mockActiveGeneration === undefined
                ? []
                : [
                      {
                          identity: {
                              artifact_id: 'asset',
                              version_id: 'pin',
                              generation: mockActiveGeneration,
                          },
                          state: { kind: 'resolving' },
                      },
                  ],
        items: [{ artifact: { artifact_id: 'asset', version_id: 'newer', status: 'ready' } }],
    }),
}));
jest.mock('@/stores/workspace', () => ({ useWorkspaceStore: () => 'ws' }));
jest.mock('@/client/artifact-actions', () => ({
    beginArtifactAction: () => ({ generation: 1 }),
    dispatchArtifact: () => true,
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('react-native-safe-area-context', () => ({
    useSafeAreaInsets: () => ({ top: 0, right: 0 }),
}));
jest.mock('./local-video-player', () => ({ LocalVideoPlayer: () => null }));
jest.mock('expo-image', () => ({
    Image: jest.requireActual<typeof import('react-native')>('react-native').Image,
}));
jest.mock('expo-file-system', () => ({
    File: class {
        uri = 'file:///pinned.png';
    },
}));
jest.mock('nanoid', () => ({ nanoid: () => 'download' }));
jest.mock('lucide-react-native', () => ({ X: () => null, Play: () => null }));
jest.mock('@/components/feedback/spinner', () => () => null);
jest.mock('./status', () => ({
    BodyText: jest.requireActual<typeof import('react-native')>('react-native').Text,
}));

const artifact: ArtifactRef = {
    artifact_id: 'asset',
    version_id: 'pin',
    display_name: 'pinned.png',
    sha256: 'digest',
    size_bytes: 22,
    kind: 'generated_image',
    status: 'ready',
};
const file = {
    artifact_id: 'asset',
    version_id: 'pin',
    display_name: 'pinned.png',
    sha256: 'digest',
    size_bytes: 22,
    operation_id: 'image-download',
    local_file_path: '/pinned.png',
};
const row = () => <ArtifactMedia threadId="child" artifact={artifact} viewable />;
let tree: ReactTestRenderer;
afterEach(() => {
    act(() => tree?.unmount());
    mockCanRead = true;
    mockActiveGeneration = undefined;
    jest.clearAllMocks();
});

it('opens the version in the answer and drops the preview when access is revoked', async () => {
    jest.mocked(pioneerClient.artifactDownload).mockResolvedValueOnce(file);
    await act(async () => {
        tree = create(row());
    });
    expect(pioneerClient.artifactDownload).toHaveBeenCalledWith(
        expect.objectContaining({ thread_id: 'child', artifact_id: 'asset', version_id: 'pin' }),
    );
    const button = tree.root
        .findAllByType(Pressable)
        .find((node) => node.props.accessibilityLabel === 'openGeneratedImage');
    act(() => button!.props.onPress());
    expect(tree.root.findByType(Modal).props.visible).toBe(true);
    mockCanRead = false;
    act(() => tree.update(row()));
    expect(tree.root.findAllByType(Modal)).toHaveLength(0);
});

it('never presents a different version returned by the download', async () => {
    jest.mocked(pioneerClient.artifactDownload).mockResolvedValueOnce({
        ...file,
        version_id: 'newer',
    });
    await act(async () => {
        tree = create(row());
    });
    expect(pioneerClient.artifactDownload).toHaveBeenCalledTimes(1);
    expect(tree.root.findAllByType(Modal)).toHaveLength(0);
});

it('waits for another action on the same pin before downloading', async () => {
    mockActiveGeneration = 7;
    jest.mocked(pioneerClient.artifactDownload).mockResolvedValueOnce(file);
    await act(async () => {
        tree = create(row());
    });
    expect(pioneerClient.artifactDownload).not.toHaveBeenCalled();
    mockActiveGeneration = undefined;
    await act(async () => tree.update(row()));
    expect(pioneerClient.artifactDownload).toHaveBeenCalledTimes(1);
    expect(tree.root.findByType(Modal)).toBeDefined();
});

it('reserves a compact row for speech while waiting for a recording', () => {
    act(() => {
        tree = create(<MediaSkeleton speech />);
    });
    const frame = tree.root.findAllByType(View).find((node) => node.props.style?.height === 72);
    expect(frame?.props.style).toMatchObject({ width: '75%', borderRadius: 16 });
    expect(frame?.props.style.aspectRatio).toBeUndefined();
    expect(tree.root.findAllByType(Pressable)).toHaveLength(0);
});

it('uses one 4:3 frame and keeps the play label accessible without a caption', () => {
    const frame = () =>
        tree.root.findAllByType(View).find((node) => node.props.style?.aspectRatio)?.props.style;
    act(() => {
        tree = create(<MediaSkeleton />);
    });
    const pendingFrame = frame();
    expect(pendingFrame).toMatchObject({ width: '75%', aspectRatio: 4 / 3, borderRadius: 16 });
    expect(tree.root.findAllByType(Pressable)).toHaveLength(0);
    act(() => tree.update(<VideoTile onPlay={jest.fn()} />));
    expect(frame()).toEqual(pendingFrame);
    expect(tree.root.findAllByType(Text)).toHaveLength(0);
    expect(tree.root.findByType(Pressable).props.accessibilityLabel).toBe('openGeneratedVideo');
});

it('opens an uploaded image directly in the viewer at the pinned version', async () => {
    const onDismiss = jest.fn();
    jest.mocked(pioneerClient.artifactDownload).mockResolvedValueOnce(file);
    await act(async () => {
        tree = create(<ArtifactMedia artifact={artifact} threadId="child" onDismiss={onDismiss} />);
    });
    expect(tree.root.findByType(Modal).props.visible).toBe(true);
    const close = tree.root
        .findAllByType(Pressable)
        .find((node) => node.props.accessibilityLabel === 'dismiss');
    act(() => close!.props.onPress());
    expect(onDismiss).toHaveBeenCalledTimes(1);
});

it('downloads a pinned video only on play and closes it if access is revoked', async () => {
    jest.mocked(pioneerClient.artifactDownload).mockResolvedValueOnce(file);
    const video = { ...artifact, kind: 'video' as const, display_name: 'clip.mp4' };
    const clip = () => <ArtifactMedia threadId="parent" artifact={video} viewable />;
    await act(async () => {
        tree = create(clip());
    });
    expect(pioneerClient.artifactDownload).not.toHaveBeenCalled();
    const play = tree.root
        .findAllByType(Pressable)
        .find((node) => node.props.accessibilityLabel === 'openGeneratedVideo');
    await act(async () => play!.props.onPress());
    expect(pioneerClient.artifactDownload).toHaveBeenCalledWith(
        expect.objectContaining({ thread_id: 'parent', artifact_id: 'asset', version_id: 'pin' }),
    );
    expect(tree.root.findByType(Modal).props.visible).toBe(true);
    mockCanRead = false;
    act(() => tree.update(clip()));
    expect(tree.root.findAllByType(Modal)).toHaveLength(0);
});
