import { Image } from 'expo-image';
import { StyleSheet } from 'react-native-unistyles';

import type { PioneerAvatarFrame } from '@/client/generated/thread_tree_publication';
import { Box } from '@/components/primitives/box';

type PioneerAvatarImageProps = {
    uri: string;
    size: number;
    frame?: PioneerAvatarFrame | null;
};

// Keep the resting pose centered in the row. The larger WebP includes the
// full jump, so it needs the same placement even when motion is disabled.
export const PioneerAvatarImage = ({ uri, size, frame }: PioneerAvatarImageProps) => {
    const unit = size / 1000;
    const edge = frame ? frame.scale_milli * unit : size;
    return (
        <Box pointerEvents="none" style={styles.slot(size)}>
            <Image
                accessible={false}
                autoplay
                contentFit="contain"
                recyclingKey={uri}
                source={{ uri }}
                useAppleWebpCodec={false}
                style={styles.canvas(
                    edge,
                    (frame?.offset_x_milli ?? 0) * unit,
                    (frame?.offset_y_milli ?? 0) * unit,
                )}
            />
        </Box>
    );
};

const styles = StyleSheet.create({
    slot: (size: number) => ({
        width: size,
        height: size,
        flexShrink: 0,
        overflow: 'visible',
    }),
    canvas: (size: number, left: number, top: number) => ({
        width: size,
        height: size,
        flexShrink: 0,
        marginLeft: left,
        marginTop: top,
    }),
});
