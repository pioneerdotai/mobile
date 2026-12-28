import { Image } from 'expo-image';
import { StyleSheet } from 'react-native-unistyles';

import type { PioneerAvatarFrame } from '@/client/generated/thread_tree_publication';
import { Box } from '@/components/primitives/box';

type PioneerAvatarImageProps = {
    uri: string;
    size?: number;
    frame?: PioneerAvatarFrame | null;
};

// The gateway measures the WebP canvas in thousandths of the resting silhouette.
// Only the canvas moves outside the slot, so jumping never changes row layout.
const percent = (milli: number) => `${milli / 10}%` as const;

export const PioneerAvatarImage = ({ uri, size, frame }: PioneerAvatarImageProps) => {
    const edge = percent(frame?.scale_milli ?? 1000);
    return (
        <Box
            pointerEvents="none"
            style={[styles.slot, size != null && { width: size, height: size }]}
        >
            <Image
                accessible={false}
                autoplay
                contentFit="contain"
                recyclingKey={uri}
                source={{ uri }}
                useAppleWebpCodec={false}
                style={{
                    position: 'absolute',
                    width: edge,
                    height: edge,
                    left: percent(frame?.offset_x_milli ?? 0),
                    top: percent(frame?.offset_y_milli ?? 0),
                }}
            />
        </Box>
    );
};

const styles = StyleSheet.create({
    slot: {
        width: '100%',
        height: '100%',
        flexShrink: 0,
        overflow: 'visible',
    },
});
