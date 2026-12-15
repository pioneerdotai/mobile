import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { File } from 'expo-file-system';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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

type Props = { threadId: string; artifact: ArtifactRef; viewable: boolean };

export const GeneratedImageRow = ({ threadId, artifact, viewable }: Props) => {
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
        if (capability?.request.kind === 'failed' || capability?.request.kind === 'ready') {
            return <BodyText>{t('artifacts:actionErrors.revoked_or_unavailable')}</BodyText>;
        }
        return <ImageLoading />;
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
        <PinnedImage
            key={JSON.stringify(identity)}
            workspace={workspace}
            threadId={threadId}
            artifact={artifact}
            viewable={viewable}
            activeGeneration={active?.identity.generation}
        />
    );
};

const ImageLoading = () => (
    <View style={styles.loading}>
        <Spinner />
    </View>
);

const PinnedImage = ({
    threadId,
    artifact,
    viewable,
    workspace,
    activeGeneration,
}: Props & { workspace: string; activeGeneration: number | undefined }) => {
    const { t } = useTranslation('threads');
    const insets = useSafeAreaInsets();
    const [uri, setUri] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);
    const [open, setOpen] = useState(false);
    const { artifact_id, version_id, sha256, size_bytes } = artifact;
    const [ownedGeneration, setOwnedGeneration] = useState<number | null>(null);
    // Wait for a competing preview or share without cancelling our own transfer
    // when its progress is published into the same artifact subscription.
    const busy = activeGeneration !== undefined && activeGeneration !== ownedGeneration;

    useEffect(() => {
        if (!viewable || !version_id || uri || failed || busy) return;
        const identity = beginArtifactAction(threadId, artifact_id, version_id, 'share');
        if (!identity) {
            setFailed(true);
            return;
        }
        setOwnedGeneration(identity.generation);
        let cancelled = false;
        const load = async () => {
            const file = await pioneerClient.artifactDownload({
                identity,
                operation_id: 'image-' + nanoid(),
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
                throw new Error('Image artifact changed');
            }
            const source = new File(file.local_file_path).uri;
            if (!dispatchArtifact({ kind: 'complete_presentation', identity, error: null })) {
                throw new Error('Image presentation expired');
            }
            setUri(source);
        };
        void load().catch(() => {
            if (!cancelled) setFailed(true);
        });
        return () => {
            cancelled = true;
            dispatchArtifact({ kind: 'cancel_action', identity });
        };
    }, [
        viewable,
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

    if (failed)
        return (
            <Pressable accessibilityRole="button" onPress={() => setFailed(false)}>
                <BodyText>{t('artifacts:loadFailed')} · {t('common:retry')}</BodyText>
            </Pressable>
        );
    if (!uri) return <ImageLoading />;
    return (
        <View>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('openGeneratedImage')}
                onPress={() => setOpen(true)}
            >
                <Image
                    source={{ uri }}
                    contentFit="contain"
                    style={styles.image}
                    transition={120}
                    onError={() => {
                        setOpen(false);
                        setUri(null);
                        setFailed(true);
                    }}
                />
            </Pressable>
            <Modal visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
                <View style={styles.preview}>
                    <Image source={{ uri }} contentFit="contain" style={StyleSheet.absoluteFill} />
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('dismiss')}
                        hitSlop={12}
                        style={[styles.close, { top: insets.top + 12, right: insets.right + 16 }]}
                        onPress={() => setOpen(false)}
                    >
                        <X size={24} color="#fff" />
                    </Pressable>
                </View>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    loading: { height: 220, alignItems: 'center', justifyContent: 'center' },
    image: { width: '100%', aspectRatio: 1, maxHeight: 520, borderRadius: 14 },
    preview: { flex: 1, backgroundColor: '#080809' },
    close: { position: 'absolute', padding: 8, backgroundColor: '#222c', borderRadius: 22 },
});
