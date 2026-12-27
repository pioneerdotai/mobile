import { useCallback, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { router } from 'expo-router';
import { BottomSheetModal, BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { File, Image, Zap, Box as PluginIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useShallow } from 'zustand/react/shallow';

import { composerResourcesAvailable } from '@/client/composer-resources';
import type { ComposerAttachment } from '@/client';
import {
    useComposerPublication,
    beginComposerOperation,
    completeComposerOperation,
    type ComposerOperationIdentity,
} from '@/client/composer';
import { McpIcon } from '@/components/icons/mcp-icon';
import { Backdrop } from '@/components/overlays/components/backdrop';
import { Handle } from '@/components/overlays/components/handle';
import { Box } from '@/components/primitives/box';
import { HStack } from '@/components/primitives/hstack';
import { Pressable } from '@/components/primitives/pressable';
import { Text } from '@/components/primitives/text';
import { VStack } from '@/components/primitives/vstack';
import {
    pickComposerFileAttachments,
    pickComposerMediaAttachments,
} from '@/services/threads/composer-attachments';
import { useActiveThreadStore } from '@/stores/active-thread';
import { useAdministrationCapabilities } from '@/hooks/use-administration-capabilities';

const ComposerAttachmentMenuSheet = () => {
    const bottomSheetRef = useRef<BottomSheetModal>(null);
    const { t } = useTranslation('threads');
    const { theme, rt } = useUnistyles();
    const capabilities = useAdministrationCapabilities();
    const thread = useActiveThreadStore((state) => state.activeComposerThreadId);
    const available = composerResourcesAvailable(useComposerPublication(thread)?.targets);
    const canUseSkills = available && capabilities.data?.can_use_skills === true;
    const canUseMcp = available && capabilities.data?.can_use_mcp === true;
    const {
        showComposerAttachmentMenu,
        setComposerAttachmentMenuOpen,
        setComposerError,
        selectedMode,
    } = useActiveThreadStore(
        useShallow((state) => ({
            showComposerAttachmentMenu: state.showComposerAttachmentMenu,
            setComposerAttachmentMenuOpen: state.setComposerAttachmentMenuOpen,
            setComposerError: state.setComposerError,
            selectedMode: state.composerSelectedMode,
        })),
    );

    useEffect(() => {
        if (bottomSheetRef.current) {
            if (showComposerAttachmentMenu) {
                bottomSheetRef.current.present();
            } else {
                bottomSheetRef.current.close();
            }
        }
    }, [showComposerAttachmentMenu]);

    const close = useCallback(() => {
        setComposerAttachmentMenuOpen(false);
    }, [setComposerAttachmentMenuOpen]);

    const handleSheetChanges = useCallback(
        (index: number) => {
            if (index === -1 && showComposerAttachmentMenu) {
                setComposerAttachmentMenuOpen(false);
            }
        },
        [setComposerAttachmentMenuOpen, showComposerAttachmentMenu],
    );

    const nativeRequest = useRef<ComposerOperationIdentity | null>(null);
    useEffect(
        () => () => {
            const identity = nativeRequest.current;
            nativeRequest.current = null;
            if (identity) completeComposerOperation(identity, { kind: 'cancelled' });
        },
        [],
    );

    const errorMessage = useCallback(
        (error: unknown, fallback: string) => {
            if (error instanceof Error && error.message === 'media-library-permission-required') {
                return t('composerMediaPermissionRequired');
            }
            return fallback;
        },
        [t],
    );

    const pick = useCallback(
        (media: boolean) => {
            const targetThreadId = useActiveThreadStore.getState().activeComposerThreadId;
            const plan = beginComposerOperation(
                targetThreadId,
                media ? 'pick_media' : 'pick_files',
            );
            if (!plan) return;
            nativeRequest.current = plan.identity;
            close();
            const picker = media ? pickComposerMediaAttachments : pickComposerFileAttachments;
            void picker(selectedMode === 'Image' || selectedMode === 'Video')
                .then((attachments: ComposerAttachment[]) => {
                    const matched = completeComposerOperation(
                        plan.identity,
                        attachments.length
                            ? { kind: 'files_selected', attachments }
                            : { kind: 'cancelled' },
                    );
                    if (
                        matched &&
                        attachments.length &&
                        useActiveThreadStore.getState().activeComposerThreadId ===
                            plan.identity.thread_id
                    )
                        setComposerError(null);
                })
                .catch((error) => {
                    const message = errorMessage(
                        error,
                        t(media ? 'composerPickMediaFailed' : 'composerPickFileFailed'),
                    );
                    const matched = completeComposerOperation(plan.identity, {
                        kind: 'failed',
                        message,
                    });
                    if (
                        matched &&
                        useActiveThreadStore.getState().activeComposerThreadId ===
                            plan.identity.thread_id
                    ) {
                        setComposerError(message);
                    }
                })
                .finally(() => {
                    if (nativeRequest.current === plan.identity) nativeRequest.current = null;
                });
        },
        [close, errorMessage, selectedMode, setComposerError, t],
    );
    const pickMedia = useCallback(() => pick(true), [pick]);
    const pickFiles = useCallback(() => pick(false), [pick]);

    const openSkills = useCallback(() => {
        close();
        router.push({ pathname: '/composer-capabilities/skills' });
    }, [close]);

    const openMcp = useCallback(() => {
        close();
        router.push({ pathname: '/composer-capabilities/mcp' });
    }, [close]);

    const openApps = useCallback(() => {
        close();
        router.push({ pathname: '/composer-capabilities/apps' });
    }, [close]);
    const openPlugins = useCallback(() => {
        close();
        router.push({ pathname: '/composer-capabilities/plugins' });
    }, [close]);

    return (
        <BottomSheetModal
            ref={bottomSheetRef}
            backdropComponent={(props) => <Backdrop {...props} pressBehavior="close" />}
            handleComponent={(props) => (
                <Handle handleClose={close} compact closeButton {...props} />
            )}
            onChange={handleSheetChanges}
            stackBehavior="push"
            topInset={rt.insets.top + theme.space(5)}
            backgroundStyle={styles.backgroundStyle}
            handleStyle={styles.sheetHandle}
            handleIndicatorStyle={styles.sheetHandleIndicator}
        >
            <BottomSheetScrollView
                style={styles.sheetContainer}
                contentContainerStyle={styles.sheetContent}
            >
                <VStack style={styles.menuGrid}>
                    <HStack style={styles.menuRow}>
                        <MenuItem
                            icon={<Image size={theme.space(5)} color={theme.colors.typography} />}
                            label={t('composerMedia')}
                            onPress={pickMedia}
                        />
                        <MenuItem
                            icon={<File size={theme.space(5)} color={theme.colors.typography} />}
                            label={t('composerFiles')}
                            onPress={pickFiles}
                        />
                    </HStack>
                    {selectedMode === 'Agent' && (canUseSkills || canUseMcp) ? (
                        <HStack style={styles.menuRow}>
                            {canUseSkills ? (
                                <MenuItem
                                    icon={
                                        <Zap
                                            size={theme.space(5)}
                                            color={theme.colors.typography}
                                        />
                                    }
                                    label={t('composerAddSkill')}
                                    onPress={openSkills}
                                />
                            ) : null}
                            {canUseSkills ? (
                                <MenuItem
                                    icon={
                                        <PluginIcon
                                            size={theme.space(5)}
                                            color={theme.colors.typography}
                                        />
                                    }
                                    label={t('composerAddApps')}
                                    onPress={openApps}
                                />
                            ) : null}
                            {canUseSkills && canUseMcp ? (
                                <MenuItem
                                    icon={
                                        <PluginIcon
                                            size={theme.space(5)}
                                            color={theme.colors.typography}
                                        />
                                    }
                                    label={t('composerAddPlugins')}
                                    onPress={openPlugins}
                                />
                            ) : null}
                            {canUseMcp ? (
                                <MenuItem
                                    icon={
                                        <McpIcon
                                            size={theme.space(5)}
                                            color={theme.colors.typography}
                                        />
                                    }
                                    label={t('composerAddMcp')}
                                    onPress={openMcp}
                                />
                            ) : null}
                        </HStack>
                    ) : null}
                </VStack>
            </BottomSheetScrollView>
        </BottomSheetModal>
    );
};

const MenuItem = ({
    icon,
    label,
    onPress,
}: {
    icon: ReactNode;
    label: string;
    onPress: () => void;
}) => {
    return (
        <Pressable accessibilityRole="button" onPress={onPress} style={styles.menuItem}>
            {({ pressed }) => (
                <VStack style={[styles.menuContent, pressed ? styles.menuContentPressed : null]}>
                    <Box style={styles.menuIcon}>{icon}</Box>
                    <Text numberOfLines={2} style={styles.menuLabel}>
                        {label}
                    </Text>
                </VStack>
            )}
        </Pressable>
    );
};

const styles = StyleSheet.create((theme, rt) => ({
    backgroundStyle: {
        backgroundColor:
            rt.themeName === 'dark' ? theme.colors.neutral[925] : theme.colors.background,
        borderTopRightRadius: theme.radius['4xl'],
        borderTopLeftRadius: theme.radius['4xl'],
    },
    sheetHandle: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        borderTopRightRadius: theme.radius['4xl'],
        borderTopLeftRadius: theme.radius['4xl'],
    },
    sheetHandleIndicator: {
        backgroundColor: theme.colors.typography,
        opacity: 0.2,
    },
    sheetContainer: {
        borderTopRightRadius: theme.radius['4xl'],
        borderTopLeftRadius: theme.radius['4xl'],
        overflow: 'hidden',
    },
    sheetContent: {
        paddingHorizontal: theme.space(5),
        paddingTop: theme.space(10),
        paddingBottom: rt.insets.bottom + theme.space(5),
    },
    menuGrid: {
        gap: theme.space(4),
    },
    menuRow: {
        gap: theme.space(4),
    },
    menuItem: {
        flex: 1,
    },
    menuContent: {
        minHeight: theme.space(10),
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.space(2),
        paddingHorizontal: theme.space(4),
        paddingVertical: theme.space(4),
        borderRadius: theme.radius['3xl'],
        backgroundColor: theme.colors.muted,
    },
    menuContentPressed: {
        opacity: 0.72,
    },
    menuIcon: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    menuLabel: {
        color: theme.colors.typography,
        textAlign: 'center',
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
        fontWeight: theme.fontWeight.medium.fontWeight,
    },
}));

export default ComposerAttachmentMenuSheet;
