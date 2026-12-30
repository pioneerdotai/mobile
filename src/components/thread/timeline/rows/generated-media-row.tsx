import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Image } from 'expo-image';
import { File } from 'expo-file-system';
import { MediaViewer } from '../../media-viewer';
import { SpeechPlayer } from './speech-player';
import { VideoTile, MediaFrame } from './media-frame';
import { LocalVideoPlayer } from './local-video-player';
import { nanoid } from 'nanoid';
import { useTranslation } from 'react-i18next';
import { pioneerClient } from '@/client';
import { beginArtifactAction, dispatchArtifact } from '@/client/artifact-actions';
import { useThreadArtifacts } from '@/client/thread-artifacts';
import { useThreadCapabilities } from '@/client/thread-capabilities';
import type { ArtifactRef } from '@/client/generated/timeline_snapshot';
import { useWorkspaceStore } from '@/stores/workspace';
import Spinner from '@/components/feedback/spinner';
import { BodyText } from './status';

type Props = { threadId: string; artifact: ArtifactRef } & (
    { viewable: boolean; onDismiss?: never } | { onDismiss: () => void; viewable?: never }
);

export const ArtifactMedia = (props: Props) => {
    const { threadId, artifact, onDismiss } = props;
    const { t } = useTranslation('threads');
    const workspace = useWorkspaceStore((state) => state.activeWorkspaceId);
    const capability = useThreadCapabilities(threadId, !!workspace, workspace);
    const artifacts = useThreadArtifacts(threadId, !!workspace, workspace);
    const current = artifacts?.items.find((s) => s.artifact.artifact_id === artifact.artifact_id);
    const permitted =
        !!workspace &&
        capability?.workspace_id === workspace &&
        capability.snapshot?.thread?.capabilities.can_read_artifacts === true &&
        capability.request.kind === 'ready' &&
        artifact.status === 'ready' &&
        (!current || current.artifact.status === 'ready');

    // A newer version in the sidebar must not replace or hide a pinned answer.
    // Remount on authority changes so the old URI and modal cannot be reused.
    if (!workspace || !capability?.snapshot || !permitted || !artifact.version_id) {
        const pending =
            capability?.request.kind !== 'failed' && capability?.request.kind !== 'ready';
        const status = pending ? (
            artifact.kind === 'audio' ? (
                <MediaFrame speech>
                    <View style={styles.audioLoading}>
                        <Spinner />
                    </View>
                </MediaFrame>
            ) : (
                <MediaLoading />
            )
        ) : (
            <BodyText>{t('artifacts:actionErrors.revoked_or_unavailable')}</BodyText>
        );
        if (onDismiss)
            return (
                <MediaViewer visible onClose={onDismiss}>
                    {status}
                </MediaViewer>
            );
        return status;
    }
    const active = artifacts?.actions.find(
        (action) =>
            action.identity.artifact_id === artifact.artifact_id &&
            action.identity.version_id === artifact.version_id &&
            !['completed', 'cancelled', 'failed'].includes(action.state.kind),
    );
    const identity = [
        workspace,
        capability.snapshot.principal_id,
        capability.snapshot.authorization_revision,
        threadId,
        artifact.artifact_id,
        artifact.version_id,
        artifact.sha256,
    ];
    return (
        <PinnedMedia
            key={JSON.stringify(identity)}
            workspace={workspace}
            {...props}
            activeGeneration={active?.identity.generation}
        />
    );
};

const MediaLoading = () => (
    <View style={styles.loading}>
        <Spinner />
    </View>
);

const PinnedMedia = ({
    threadId,
    artifact,
    viewable,
    onDismiss,
    workspace,
    activeGeneration,
}: Props & { workspace: string; activeGeneration: number | undefined }) => {
    const { t } = useTranslation('threads');
    const [uri, setUri] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);
    const [open, setOpen] = useState(false);
    const [aspectRatio, setAspectRatio] = useState(1);
    const video = artifact.kind === 'video';
    const audio = artifact.kind === 'audio';
    const shouldDownload = !!onDismiss || (video ? open : viewable);
    const { artifact_id, version_id, sha256, size_bytes } = artifact;
    const [ownedGeneration, setOwnedGeneration] = useState<number | null>(null);
    // Wait for a competing preview or share without cancelling our own transfer
    // when its progress is published into the same artifact subscription.
    const busy = activeGeneration !== undefined && activeGeneration !== ownedGeneration;

    useEffect(() => {
        if (!shouldDownload || !version_id || uri || failed || busy) return;
        let cancelled = false;
        let identity: ReturnType<typeof beginArtifactAction> = null;
        const load = async () => {
            if (audio && (!size_bytes || size_bytes > 32 * 1024 * 1024)) {
                throw new Error('Unsupported speech clip size');
            }
            identity = beginArtifactAction(threadId, artifact_id, version_id, 'share');
            if (!identity) throw new Error('Media artifact action unavailable');
            setOwnedGeneration(identity.generation);
            const file = await pioneerClient.artifactDownload({
                identity,
                operation_id: (video ? 'video-' : audio ? 'speech-' : 'image-') + nanoid(),
                thread_id: threadId,
                workspace_id: workspace,
                artifact_id,
                version_id,
            });
            if (cancelled) return;
            if (
                file.artifact_id !== artifact_id ||
                file.version_id !== version_id ||
                file.sha256 !== sha256 ||
                file.size_bytes !== size_bytes ||
                !dispatchArtifact({ kind: 'claim_presentation', identity })
            ) {
                throw new Error('Media artifact changed');
            }
            const source = new File(file.local_file_path).uri;
            if (!dispatchArtifact({ kind: 'complete_presentation', identity, error: null })) {
                throw new Error('Media presentation expired');
            }
            setUri(source);
        };
        void load().catch(() => {
            if (!cancelled) {
                setOpen(false);
                setFailed(true);
            }
        });
        return () => {
            cancelled = true;
            if (identity) dispatchArtifact({ kind: 'cancel_action', identity });
        };
    }, [
        shouldDownload,
        video,
        audio,
        busy,
        workspace,
        threadId,
        artifact_id,
        version_id,
        sha256,
        size_bytes,
        uri,
        failed,
    ]);

    const retry = failed ? (
        <Pressable
            accessibilityRole="button"
            onPress={() => {
                setFailed(false);
                if (video) setOpen(true);
            }}
        >
            <BodyText>
                {t('artifacts:loadFailed')} · {t('common:retry')}
            </BodyText>
        </Pressable>
    ) : null;
    const onError = () => {
        setOpen(false);
        setUri(null);
        setFailed(true);
    };
    const viewer = (
        <MediaViewer
            visible={!!onDismiss || open}
            imageUri={video ? null : uri}
            onClose={onDismiss ?? (() => setOpen(false))}
            onError={onError}
        >
            {retry ??
                (video && uri ? (
                    <LocalVideoPlayer uri={uri} onError={onError} />
                ) : (
                    <MediaLoading />
                ))}
        </MediaViewer>
    );
    if (onDismiss) return viewer;
    if (retry) return retry;
    if (audio)
        return (
            <MediaFrame speech>
                {uri && viewable ? (
                    <SpeechPlayer uri={uri} />
                ) : (
                    <View style={styles.audioLoading}>
                        <Spinner />
                    </View>
                )}
            </MediaFrame>
        );
    if (!video && !uri) return <MediaLoading />;
    return (
        <>
            {video ? (
                <VideoTile onPlay={() => setOpen(true)} />
            ) : uri ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('openGeneratedImage')}
                    onPress={() => setOpen(true)}
                    style={[
                        styles.thumbnail,
                        { maxWidth: Math.min(560, 360 * aspectRatio), aspectRatio },
                    ]}
                >
                    <Image
                        source={{ uri }}
                        contentFit="contain"
                        style={styles.image}
                        transition={120}
                        onLoad={({ source }) => {
                            if (source.width > 0 && source.height > 0) {
                                setAspectRatio(source.width / source.height);
                            }
                        }}
                        onError={onError}
                    />
                </Pressable>
            ) : null}
            {viewer}
        </>
    );
};

const styles = StyleSheet.create((theme) => ({
    audioLoading: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.muted,
    },
    loading: { height: 220, alignItems: 'center', justifyContent: 'center' },
    thumbnail: {
        width: '100%',
        maxHeight: 360,
        alignSelf: 'flex-start',
        borderRadius: theme.radius['2xl'],
        overflow: 'hidden',
    },
    image: { width: '100%', height: '100%' },
}));
