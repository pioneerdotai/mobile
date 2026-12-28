import { Image } from 'expo-image';
import { ChevronRight, FileText, Folder } from 'lucide-react-native';
import { Platform } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useTranslation } from 'react-i18next';

import type { Thread, ThreadFolder } from '@/client';
import type { PioneerAvatarFrame } from '@/client/generated/thread_tree_publication';
import Spinner from '@/components/feedback/spinner';
import { PioneerAvatarImage } from '@/components/pioneer-avatar';
import { Box } from '@/components/primitives/box';
import { HStack } from '@/components/primitives/hstack';
import { Pressable } from '@/components/primitives/pressable';
import { Text } from '@/components/primitives/text';
import { VStack } from '@/components/primitives/vstack';
import { threadTitle } from '@/services/threads/tree';

import { HomeCard, HomeCardContent } from './home-card';

type ThreadTreeFolderRowProps = {
    folder: ThreadFolder;
    unreadCount?: number;
    hasRunningTasks?: boolean;
    onPress?: () => void;
};

type ThreadTreeAgentsDocRowProps = {
    label: string;
    onPress?: () => void;
};

type PioneerThreadIconProps = {
    icon?: string | null;
    frame?: PioneerAvatarFrame | null;
};

type ThreadTreeThreadRowProps = {
    thread: Thread;
    shortcut?: PioneerThreadIconProps;
    untitledLabel: string;
    unreadCount?: number;
    hasRunningTasks?: boolean;
    onPress?: () => void;
};

const ThreadTreeFolderRow = ({
    folder,
    unreadCount = 0,
    hasRunningTasks = false,
    onPress,
}: ThreadTreeFolderRowProps) => {
    const { theme } = useUnistyles();
    const { t } = useTranslation('threads');
    const visibleUnreadCount = Math.max(0, Math.trunc(unreadCount));

    const content = (
        <>
            <Box style={styles.leadingIconContainer}>
                <Folder size={theme.space(4)} color={theme.colors.typography} />
            </Box>
            <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                style={[styles.itemTitle, styles.folderTitle]}
            >
                {folder.name}
            </Text>
            {onPress ? (
                <ChevronRight size={theme.space(5.5)} color={theme.colors.typography} />
            ) : null}
            {visibleUnreadCount > 0 ? (
                <Box
                    accessible
                    accessibilityLabel={t('threadUnreadCount', { count: visibleUnreadCount })}
                    style={styles.unreadBadge}
                >
                    <Text style={styles.unreadBadgeText}>{visibleUnreadCount}</Text>
                </Box>
            ) : null}
            {hasRunningTasks ? <ThreadTaskActivity /> : null}
        </>
    );

    if (onPress) {
        return (
            <Pressable accessibilityRole="button" onPress={onPress} style={styles.row}>
                {content}
            </Pressable>
        );
    }

    return <HStack style={styles.row}>{content}</HStack>;
};

const ThreadTreeAgentsDocRow = ({ label, onPress }: ThreadTreeAgentsDocRowProps) => {
    const { theme } = useUnistyles();

    const content = (
        <>
            <Box style={styles.leadingIconContainer}>
                <FileText size={theme.space(4)} color={theme.colors.typography} />
            </Box>
            <VStack style={styles.textContainer}>
                <HStack style={styles.titleLine}>
                    <Text numberOfLines={1} ellipsizeMode="tail" style={styles.itemTitle}>
                        {label}
                    </Text>
                </HStack>
            </VStack>
        </>
    );

    if (onPress) {
        return (
            <Pressable accessibilityRole="button" onPress={onPress} style={styles.row}>
                {content}
            </Pressable>
        );
    }

    return <HStack style={styles.row}>{content}</HStack>;
};

const PioneerThreadIcon = ({ icon, frame }: PioneerThreadIconProps) => {
    return icon ? (
        <PioneerAvatarImage uri={icon} frame={frame} />
    ) : (
        <Image
            accessible={false}
            contentFit="contain"
            source={require('../../../assets/images/icon.png')}
            style={styles.pioneerFallback}
        />
    );
};

const ThreadTreeThreadRow = ({
    thread,
    shortcut,
    untitledLabel,
    unreadCount = 0,
    hasRunningTasks = false,
    onPress,
}: ThreadTreeThreadRowProps) => {
    const { t } = useTranslation('threads');
    const visibleUnreadCount = Math.max(0, Math.trunc(unreadCount));
    const title = threadTitle(thread, untitledLabel);
    const indicators = (
        <>
            {visibleUnreadCount > 0 ? (
                <Box
                    accessible
                    accessibilityLabel={t('threadUnreadCount', { count: visibleUnreadCount })}
                    style={styles.unreadBadge}
                >
                    <Text style={styles.unreadBadgeText}>{visibleUnreadCount}</Text>
                </Box>
            ) : null}
            {hasRunningTasks ? <ThreadTaskActivity inverted={!!shortcut} /> : null}
        </>
    );

    const content = shortcut ? (
        <HomeCard allowOverflow>
            <HomeCardContent
                icon={
                    <Box style={styles.icon}>
                        <PioneerThreadIcon icon={shortcut.icon} frame={shortcut.frame} />
                    </Box>
                }
                title={title}
            >
                {indicators}
            </HomeCardContent>
        </HomeCard>
    ) : (
        <HStack style={styles.row}>
            {thread.origin_kind === 'pioneer' ? <PioneerThreadIcon /> : null}
            <VStack style={styles.textContainer}>
                <HStack style={styles.titleLine}>
                    <Text numberOfLines={1} ellipsizeMode="tail" style={styles.itemTitle}>
                        {title}
                    </Text>
                    {indicators}
                </HStack>
            </VStack>
        </HStack>
    );

    if (!onPress) return content;

    const ripple = Platform.OS === 'android' && !shortcut;
    return (
        <Pressable
            accessibilityRole="button"
            onPress={onPress}
            android_ripple={ripple ? { borderless: false } : undefined}
            style={
                ripple
                    ? styles.threadButton
                    : ({ pressed }) => [
                          !shortcut && styles.threadButton,
                          pressed && (shortcut ? styles.shortcutPressed : styles.threadPressed),
                      ]
            }
        >
            {content}
        </Pressable>
    );
};

const ThreadTaskActivity = ({ inverted = false }: { inverted?: boolean }) => {
    const { theme } = useUnistyles();
    const { t } = useTranslation('threads');
    return (
        <Box
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={t('tasksRunning')}
            style={styles.taskActivity}
        >
            <Spinner
                size={theme.space(3.5)}
                color={inverted ? theme.colors.background : theme.colors.typography}
            />
        </Box>
    );
};

const styles = StyleSheet.create((theme, rt) => ({
    icon: {
        height: theme.space(10),
        width: theme.space(10),
        borderRadius: theme.radius['2xl'],
        justifyContent: 'center',
        alignItems: 'center',
    },
    pioneerFallback: {
        width: '100%',
        height: '100%',
        borderRadius: theme.radius['2xl'],
    },
    threadButton: {
        marginHorizontal: -theme.space(2),
        paddingHorizontal: theme.space(2),
        borderRadius: theme.radius.xl,
    },
    threadPressed: {
        backgroundColor: theme.colors.muted,
    },
    shortcutPressed: {
        opacity: 0.75,
    },
    row: {
        height: theme.space(12),
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space(2),
    },
    leadingIconContainer: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    activeLeadingIconContainer: {
        backgroundColor: rt.themeName === 'dark' ? theme.colors.lime[950] : theme.colors.lime[100],
    },
    textContainer: {
        flex: 1,
        minWidth: 0,
        gap: theme.space(1),
    },
    titleLine: {
        flex: 1,
        minWidth: 0,
        alignItems: 'center',
        gap: theme.space(2),
    },
    itemTitle: {
        flex: 1,
        minWidth: 0,
        fontSize: theme.fontSize.default.fontSize,
        color: theme.colors.typography,
        fontWeight: theme.fontWeight.default.fontWeight,
    },
    folderTitle: {
        fontWeight: theme.fontWeight.bold.fontWeight,
    },
    taskActivity: {
        flexShrink: 0,
    },
    unreadBadge: {
        minWidth: theme.space(6),
        height: theme.space(6),
        paddingHorizontal: theme.space(1.25),
        borderRadius: theme.radius.full,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.muted,
    },
    unreadBadgeText: {
        color: theme.colors.typography,
        fontSize: theme.fontSize.xs.fontSize,
        lineHeight: theme.fontSize.xs.lineHeight,
        fontWeight: theme.fontWeight.medium.fontWeight,
        opacity: 0.8,
    },
    meta: {
        flexShrink: 0,
        maxWidth: theme.space(28),
        fontSize: theme.fontSize.xs.fontSize,
        lineHeight: theme.fontSize.xs.fontSize,
        color: theme.colors.typography,
        opacity: 0.6,
        fontWeight: theme.fontWeight.medium.fontWeight,
    },
    preview: {
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.fontSize,
        color: theme.colors.typography,
        opacity: 0.6,
    },
}));

export { ThreadTreeAgentsDocRow, ThreadTreeFolderRow, ThreadTreeThreadRow };
