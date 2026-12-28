import { useCallback, useMemo, useRef } from 'react';
import { FlashList, type FlashListRef, type ListRenderItem } from '@shopify/flash-list';
import type { ReactElement } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Title } from '@/components/typography/title';
import type { Thread, ThreadFolder } from '@/client';
import type { PioneerAvatarFrame } from '@/client/generated/thread_tree_publication';
import Spinner from '@/components/feedback/spinner';
import { Text } from '@/components/primitives/text';
import { VStack } from '@/components/primitives/vstack';
import {
    ThreadTreeAgentsDocRow,
    ThreadTreeFolderRow,
    ThreadTreeThreadRow,
} from '@/components/thread-tree/thread-tree-row';

type FlatThreadSection = {
    key: string;
    label: string;
    rows: readonly { thread: Thread; unread_count: number; has_running_tasks: boolean }[];
};

type PioneerShortcut = {
    thread: Thread;
    icon: string | null;
    frame?: PioneerAvatarFrame | null;
};

type ThreadTreeListRow =
    | {
          id: 'list-header';
          type: 'listHeader';
      }
    | {
          id: string;
          type: 'agentsDoc';
      }
    | {
          id: string;
          type: 'empty';
      }
    | {
          id: string;
          type: 'sectionHeader';
          label: string;
      }
    | {
          id: string;
          type: 'folder';
          folder: ThreadFolder;
      }
    | {
          id: string;
          type: 'thread';
          thread: Thread;
          shortcut?: PioneerShortcut;
          indicator?: { unread_count: number; has_running_tasks: boolean };
      };

type ThreadTreeListProps = {
    agentsDocLabel: string;
    contentContainerStyle?: StyleProp<ViewStyle>;
    emptyLabel: string;
    error?: unknown;
    errorLabel: string;
    folders: ThreadFolder[];
    header?: ReactElement | null;
    pioneer?: PioneerShortcut;
    sections?: readonly FlatThreadSection[];
    threadsLabel?: string;
    hideEmptyState?: boolean;
    loading: boolean;
    preserveScrollPosition?: boolean;
    onAgentsDocPress?: () => void;
    onFolderPress: (folderId: string) => void;
    onThreadPress?: (thread: Thread) => void;
    showAgentsDoc: boolean;
    style?: ViewStyle;
    threads: Thread[];
    runningTaskThreadIds?: readonly string[];
    runningTaskFolderIds?: readonly string[];
    unreadByFolderId?: Readonly<Record<string, number>>;
    unreadByThreadId?: Readonly<Record<string, number>>;
    untitledLabel: string;
};

const keyExtractor = (item: ThreadTreeListRow) => item.id;

const getItemType = (item: ThreadTreeListRow) => item.type;

const disabledScrollAnchor = { disabled: true };

const ThreadTreeListState = ({
    emptyLabel,
    error,
    errorLabel,
    loading,
}: Pick<ThreadTreeListProps, 'emptyLabel' | 'error' | 'errorLabel' | 'loading'>) => {
    const { theme } = useUnistyles();

    return (
        <VStack style={styles.stateContainer}>
            {loading ? <Spinner size={theme.space(5)} color={theme.colors.typography} /> : null}
            {!loading && error ? <Text style={styles.error}>{errorLabel}</Text> : null}
            {!loading && !error ? <Text style={styles.emptyTitle}>{emptyLabel}</Text> : null}
        </VStack>
    );
};

const ThreadTreeList = ({
    agentsDocLabel,
    contentContainerStyle,
    emptyLabel,
    error,
    errorLabel,
    folders,
    header,
    pioneer,
    sections,
    threadsLabel,
    hideEmptyState = false,
    loading,
    preserveScrollPosition = false,
    onAgentsDocPress,
    onFolderPress,
    onThreadPress,
    showAgentsDoc,
    style,
    threads,
    runningTaskThreadIds = [],
    runningTaskFolderIds = [],
    unreadByFolderId = {},
    unreadByThreadId = {},
    untitledLabel,
}: ThreadTreeListProps) => {
    const { theme, rt } = useUnistyles();
    const listRef = useRef<FlashListRef<ThreadTreeListRow>>(null);
    const visiblePosition = useRef<{
        rows: ThreadTreeListRow[];
        firstId: string;
        positions: { id: string; top: number }[];
    } | null>(null);
    const runningThreads = useMemo(() => new Set(runningTaskThreadIds), [runningTaskThreadIds]);
    const runningFolders = useMemo(() => new Set(runningTaskFolderIds), [runningTaskFolderIds]);
    // FlashList anchors data rows only. Keep the visible workspace first so
    // inserting shortcuts or sections below it cannot scroll Home on startup.
    const headerAsRow = preserveScrollPosition && header != null;
    const rows = useMemo<ThreadTreeListRow[]>(() => {
        const nextRows: ThreadTreeListRow[] = [];

        if (headerAsRow) {
            nextRows.push({ id: 'list-header', type: 'listHeader' });
        }

        if (pioneer) {
            nextRows.push({
                id: `thread:${pioneer.thread.id}`,
                type: 'thread',
                thread: pioneer.thread,
                shortcut: pioneer,
            });
        }

        for (const section of sections ?? []) {
            if (section.rows.length === 0) continue;
            nextRows.push({
                id: `header:${section.key}`,
                type: 'sectionHeader',
                label: section.label,
            });
            for (const row of section.rows) {
                nextRows.push({
                    id: `section:${section.key}:${row.thread.id}`,
                    type: 'thread',
                    thread: row.thread,
                    indicator: row,
                });
            }
        }
        if (threadsLabel && threads.length > 0) {
            nextRows.push({ id: 'header:threads', type: 'sectionHeader', label: threadsLabel });
        }

        if (showAgentsDoc) {
            nextRows.push({
                id: 'agents-doc',
                type: 'agentsDoc',
            });
        }

        if (nextRows.length > 0 && !showAgentsDoc && folders.length === 0 && threads.length === 0) {
            nextRows.push({ id: 'threads:empty', type: 'empty' });
        }
        nextRows.push(
            ...folders.map((folder) => ({
                id: `folder:${folder.id}`,
                type: 'folder' as const,
                folder,
            })),
            ...threads.map((thread) => ({
                id: `thread:${thread.id}`,
                type: 'thread' as const,
                thread,
            })),
        );

        return nextRows;
    }, [folders, headerAsRow, pioneer, sections, showAgentsDoc, threads, threadsLabel]);

    const rememberVisibleRows = useCallback(() => {
        const list = listRef.current;
        if (!list) return;

        const offset = list.getAbsoluteLastScrollOffset();
        const firstItemOffset = list.getFirstItemOffset();
        if (offset <= 0 || offset < firstItemOffset || !list.getLayout(0)) {
            visiblePosition.current = null;
            return;
        }

        const { startIndex, endIndex } = list.computeVisibleIndices();
        const firstId = rows[startIndex]?.id;
        if (firstId === undefined) {
            visiblePosition.current = null;
            return;
        }

        const positions = rows.slice(startIndex, endIndex + 1).flatMap((row, index) => {
            const layout = list.getLayout(startIndex + index);
            return layout ? [{ id: row.id, top: layout.y + firstItemOffset - offset }] : [];
        });
        visiblePosition.current = { rows, firstId, positions };
    }, [rows]);

    const restoreVisibleRows = useCallback(() => {
        const list = listRef.current;
        const previous = visiblePosition.current;
        // FlashList handles a surviving first row. If it disappeared, anchor
        // the next surviving row from the old viewport at its previous position.
        if (
            list &&
            previous &&
            previous.rows !== rows &&
            !rows.some(({ id }) => id === previous.firstId)
        ) {
            for (const { id, top } of previous.positions) {
                const index = rows.findIndex((row) => row.id === id);
                const layout = index >= 0 ? list.getLayout(index) : undefined;
                if (!layout) continue;

                visiblePosition.current = null;
                list.scrollToOffset({
                    offset: Math.max(0, layout.y + list.getFirstItemOffset() - top),
                    animated: false,
                });
                return;
            }
        }
        rememberVisibleRows();
    }, [rememberVisibleRows, rows]);

    const renderItem = useCallback<ListRenderItem<ThreadTreeListRow>>(
        ({ item }) => {
            if (item.type === 'listHeader') {
                return header ?? null;
            }
            if (item.type === 'sectionHeader') {
                return (
                    <VStack style={[styles.sectionStart, styles.sectionHeader]}>
                        <Title type="h7">{item.label}</Title>
                    </VStack>
                );
            }
            if (item.type === 'empty') {
                return hideEmptyState ? null : (
                    <ThreadTreeListState
                        emptyLabel={emptyLabel}
                        error={error}
                        errorLabel={errorLabel}
                        loading={loading}
                    />
                );
            }
            if (item.type === 'agentsDoc') {
                return <ThreadTreeAgentsDocRow label={agentsDocLabel} onPress={onAgentsDocPress} />;
            }

            if (item.type === 'folder') {
                return (
                    <ThreadTreeFolderRow
                        folder={item.folder}
                        hasRunningTasks={runningFolders.has(item.folder.id)}
                        unreadCount={unreadByFolderId[item.folder.id] ?? 0}
                        onPress={() => onFolderPress(item.folder.id)}
                    />
                );
            }

            const row = (
                <ThreadTreeThreadRow
                    thread={item.thread}
                    shortcut={item.shortcut}
                    hasRunningTasks={
                        item.indicator?.has_running_tasks ?? runningThreads.has(item.thread.id)
                    }
                    unreadCount={
                        item.indicator?.unread_count ?? unreadByThreadId[item.thread.id] ?? 0
                    }
                    untitledLabel={item.shortcut ? 'Pioneer' : untitledLabel}
                    onPress={onThreadPress ? () => onThreadPress(item.thread) : undefined}
                />
            );
            return item.shortcut ? <VStack style={styles.sectionStart}>{row}</VStack> : row;
        },
        [
            agentsDocLabel,
            emptyLabel,
            error,
            errorLabel,
            header,
            hideEmptyState,
            loading,
            onAgentsDocPress,
            onFolderPress,
            onThreadPress,
            runningFolders,
            runningThreads,
            unreadByFolderId,
            unreadByThreadId,
            untitledLabel,
        ],
    );

    return (
        <FlashList
            ref={listRef}
            alwaysBounceVertical={false}
            contentContainerStyle={contentContainerStyle}
            data={rows}
            getItemType={getItemType}
            keyExtractor={keyExtractor}
            extraData={{
                themeName: rt.themeName,
                unreadByThreadId,
                unreadByFolderId,
                runningThreads,
                runningFolders,
            }}
            ListEmptyComponent={
                hideEmptyState ? null : (
                    <ThreadTreeListState
                        emptyLabel={emptyLabel}
                        error={error}
                        errorLabel={errorLabel}
                        loading={loading}
                    />
                )
            }
            ListHeaderComponent={headerAsRow ? null : header}
            maintainVisibleContentPosition={
                preserveScrollPosition ? undefined : disabledScrollAnchor
            }
            onCommitLayoutEffect={preserveScrollPosition ? restoreVisibleRows : undefined}
            onScroll={preserveScrollPosition ? rememberVisibleRows : undefined}
            renderItem={renderItem}
            showsVerticalScrollIndicator={false}
            style={{ ...style, backgroundColor: theme.colors.background }}
        />
    );
};

const styles = StyleSheet.create((theme) => ({
    sectionStart: {
        paddingTop: theme.space(5),
    },
    sectionHeader: {
        paddingBottom: theme.space(1),
    },
    stateContainer: {
        alignItems: 'center',
        flex: 1,
        gap: theme.space(1),
        justifyContent: 'center',
        minHeight: theme.space(40),
        paddingHorizontal: theme.space(4),
    },
    emptyTitle: {
        fontSize: theme.fontSize.default.fontSize,
        lineHeight: theme.fontSize.default.fontSize,
        color: theme.colors.typography,
        fontWeight: theme.fontWeight.semibold.fontWeight,
        textAlign: 'center',
    },
    error: {
        ...theme.fontSize.sm,
        color: theme.colors.dangerText,
        fontWeight: theme.fontWeight.medium.fontWeight,
        textAlign: 'center',
    },
}));

export { ThreadTreeList };
export type { FlatThreadSection };
