import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet as NativeStyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Pause, Play, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

export const MediaControl = ({ icon }: { icon: 'play' | 'pause' | 'close' }) => {
    const { theme } = useUnistyles();
    const Icon = icon === 'play' ? Play : icon === 'pause' ? Pause : X;
    return (
        <View style={styles.control} pointerEvents="none">
            <Icon size={theme.space(4)} color={theme.colors.background} />
        </View>
    );
};

type MediaViewerProps = {
    visible: boolean;
    onClose: () => void;
    onError?: () => void;
    imageUri?: string | null;
    children?: ReactNode;
};

export const MediaViewer = ({
    visible,
    onClose,
    onError,
    imageUri,
    children,
}: MediaViewerProps) => {
    const { t } = useTranslation('threads');
    const insets = useSafeAreaInsets();
    return (
        <Modal
            visible={visible}
            presentationStyle="fullScreen"
            animationType="fade"
            onRequestClose={onClose}
            statusBarTranslucent
            navigationBarTranslucent
        >
            <View style={styles.viewer} onAccessibilityEscape={onClose}>
                {visible &&
                    (imageUri ? (
                        <Image
                            source={{ uri: imageUri }}
                            contentFit="contain"
                            style={NativeStyleSheet.absoluteFill}
                            onError={onError}
                        />
                    ) : (
                        children
                    ))}
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('dismiss')}
                    hitSlop={10}
                    style={[styles.close, { top: insets.top + 16, right: insets.right + 16 }]}
                    onPress={onClose}
                >
                    <MediaControl icon="close" />
                </Pressable>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create((theme) => ({
    viewer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.background,
    },
    close: { position: 'absolute', zIndex: 1 },
    control: {
        width: theme.space(8),
        height: theme.space(8),
        borderRadius: theme.radius.full,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.foreground,
        boxShadow: [
            { offsetX: 0, offsetY: 4, blurRadius: 6, spreadDistance: -1, color: '#0002' },
            { offsetX: 0, offsetY: 2, blurRadius: 4, spreadDistance: -2, color: '#0002' },
        ],
    },
}));
