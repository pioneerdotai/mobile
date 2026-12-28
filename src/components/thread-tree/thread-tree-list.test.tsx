import React from 'react';
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import renderer, { act, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { FlashList } from '@shopify/flash-list';
import type { Thread, ThreadFolder } from '@/client';
import { HomeCard, HomeCardContent } from './home-card';
import { ThreadTreeList } from './thread-tree-list';

jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('react-native-unistyles', () => ({
    StyleSheet: { create: () => ({}) },
    useUnistyles: () => ({
        rt: { themeName: 'dark' },
        theme: {
            space: (n: number) => n * 4,
            colors: { typography: 'white', background: 'black' },
        },
    }),
}));
jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, options?: { count: number }) =>
            options ? `${options.count} unread` : key,
    }),
}));
jest.mock('lucide-react-native', () => ({
    ChevronRight: () => {
        const React = jest.requireActual<typeof import('react')>('react');
        return React.createElement('ChevronRight');
    },
    Folder: () => null,
    FileText: () => null,
}));
jest.mock('@/services/threads/tree', () => ({ threadTitle: (thread: Thread) => thread.name }));
jest.mock('@/components/feedback/spinner', () => ({
    __esModule: true,
    default: () => {
        const React = jest.requireActual<typeof import('react')>('react');
        return React.createElement('Spinner');
    },
}));
jest.mock('@/components/primitives/box', () => ({
    Box: (props: { children?: React.ReactNode }) => {
        const React = jest.requireActual<typeof import('react')>('react');
        return React.createElement('Box', props, props.children);
    },
}));
jest.mock('@/components/primitives/hstack', () => ({
    HStack: (props: { children?: React.ReactNode }) => {
        const React = jest.requireActual<typeof import('react')>('react');
        return React.createElement('HStack', props, props.children);
    },
}));
jest.mock('@/components/primitives/vstack', () => ({
    VStack: (props: { children?: React.ReactNode }) => {
        const React = jest.requireActual<typeof import('react')>('react');
        return React.createElement('VStack', props, props.children);
    },
}));
jest.mock('@/components/primitives/text', () => ({
    Text: (props: { children?: React.ReactNode }) => {
        const React = jest.requireActual<typeof import('react')>('react');
        return React.createElement('Text', props, props.children);
    },
}));
jest.mock('@/components/typography/title', () => ({
    Title: ({ children }: { children?: React.ReactNode }) => {
        const React = jest.requireActual<typeof import('react')>('react');
        return React.createElement('Text', null, children);
    },
}));
jest.mock('@/components/primitives/pressable', () => ({
    Pressable: (props: { children?: React.ReactNode }) => {
        const React = jest.requireActual<typeof import('react')>('react');
        return React.createElement('Pressable', props, props.children);
    },
}));
const mockListPosition = {
    getAbsoluteLastScrollOffset: jest.fn(() => 165),
    getFirstItemOffset: jest.fn(() => 100),
    computeVisibleIndices: jest.fn(() => ({ startIndex: 1, endIndex: 3 })),
    getLayout: jest.fn((index: number) => ({ y: index * 40 })),
    scrollToOffset: jest.fn(),
};

jest.mock('@shopify/flash-list', () => {
    const React = jest.requireActual<typeof import('react')>('react');
    type MockListProps = {
        ref?: React.Ref<typeof mockListPosition>;
        data: { id: string }[];
        renderItem: (args: object) => React.ReactNode;
    };
    return {
        FlashList: (props: MockListProps) => {
            React.useImperativeHandle(props.ref, () => mockListPosition);
            return React.createElement(
                React.Fragment,
                null,
                ...props.data.map((item, index) =>
                    React.createElement(
                        React.Fragment,
                        { key: item.id },
                        props.renderItem({ item, index, target: 'Cell' }),
                    ),
                ),
            );
        },
    };
});

describe('ThreadTreeList', () => {
    let tree: ReactTestRenderer | null = null;
    afterEach(() => {
        mockListPosition.getAbsoluteLastScrollOffset.mockReturnValue(165);
        act(() => tree?.unmount());
        tree = null;
    });
    const folders = [{ id: 'work', name: 'Long folder name' }] as ThreadFolder[];
    const threads = [{ id: 'thread', name: 'Thread' }] as Thread[];
    const props = {
        agentsDocLabel: 'AGENTS.md',
        emptyLabel: 'Empty',
        errorLabel: 'Error',
        loading: false,
        onFolderPress: jest.fn<(id: string) => void>(),
        showAgentsDoc: false,
        untitledLabel: 'Untitled',
        folders,
        threads,
        unreadByThreadId: { thread: 2 },
    };
    const labels = () =>
        tree!.root
            .findAll(
                (node) =>
                    typeof node.type === 'string' &&
                    typeof node.props.accessibilityLabel === 'string',
            )
            .map((node) => node.props.accessibilityLabel);

    it('updates Pioneer and ordinary thread indicators independently in the same list', () => {
        const pioneer = {
            thread: { id: 'mine', name: 'Renamed', origin_kind: 'pioneer' } as Thread,
            icon: null,
        };
        const onThreadPress = jest.fn<(thread: Thread) => void>();
        const home = { ...props, pioneer, threadsLabel: 'Threads', onThreadPress };
        act(() => {
            tree = renderer.create(
                <ThreadTreeList
                    {...home}
                    unreadByThreadId={{ mine: 4, thread: 2 }}
                    runningTaskThreadIds={['mine', 'thread']}
                />,
            );
        });
        const rows = tree!.root.findByType(FlashList).props.data;
        expect(rows.map(({ id }: { id: string }) => id)).toEqual([
            'thread:mine',
            'header:threads',
            'folder:work',
            'thread:thread',
        ]);
        expect(labels()).toEqual(['4 unread', 'tasksRunning', '2 unread', 'tasksRunning']);
        const buttons = tree!.root.findAll(
            (node) => typeof node.type === 'string' && node.props.accessibilityRole === 'button',
        );
        const card = tree!.root.findByType(HomeCard);
        expect(buttons[0].findByType(HomeCard)).toBe(card);
        const content = card.findByType(HomeCardContent);
        expect(content.props.title).toBe('Renamed');
        expect(content.props.subtitle).toBeUndefined();
        act(() => buttons[0].props.onPress());
        expect(onThreadPress).toHaveBeenCalledTimes(1);
        expect(onThreadPress).toHaveBeenCalledWith(pioneer.thread);

        act(() => tree!.update(<ThreadTreeList {...home} runningTaskThreadIds={['mine']} />));
        expect(labels()).toEqual(['tasksRunning', '2 unread']);
        act(() => tree!.update(<ThreadTreeList {...home} />));
        expect(labels()).toEqual(['2 unread']);
        expect(tree!.root.findByType(FlashList).props.data).toBe(rows);
    });

    it('lets the animated Pioneer canvas extend past its resting slot without resizing the row', () => {
        const pioneer = {
            thread: { id: 'mine', name: 'Pioneer', origin_kind: 'pioneer' } as Thread,
            icon: 'file:///animated.webp',
            frame: { scale_milli: 1500, offset_x_milli: -250, offset_y_milli: -400 },
        };
        act(() => {
            tree = renderer.create(<ThreadTreeList {...props} pioneer={pioneer} />);
        });
        const card = tree!.root.findByType(HomeCard);
        expect(card.props.allowOverflow).toBe(true);
        const image = card.findByProps({ recyclingKey: pioneer.icon });
        expect(image.props).toMatchObject({
            source: { uri: pioneer.icon },
            autoplay: true,
            style: {
                position: 'absolute',
                width: '150%',
                height: '150%',
                left: '-25%',
                top: '-40%',
            },
        });
    });

    it('shows the Threads heading only while Home has regular threads', () => {
        const home = {
            ...props,
            header: React.createElement('Workspace'),
            preserveScrollPosition: true,
            pioneer: { thread: { id: 'mine', origin_kind: 'pioneer' } as Thread, icon: null },
            folders: [],
            threads: [],
            threadsLabel: 'Threads',
        };
        const keys = () => {
            const list = tree!.root.findByType(FlashList).props;
            return list.data.map(list.keyExtractor);
        };
        act(() => {
            tree = renderer.create(<ThreadTreeList {...home} />);
        });
        expect(keys()).toEqual(['list-header', 'thread:mine', 'threads:empty']);
        act(() => tree!.update(<ThreadTreeList {...home} threads={threads} />));
        expect(keys()).toEqual(['list-header', 'thread:mine', 'header:threads', 'thread:thread']);
        act(() => tree!.update(<ThreadTreeList {...home} />));
        expect(keys()).toEqual(['list-header', 'thread:mine', 'threads:empty']);
    });

    it('keeps the workspace at the top while Pioneer and sections arrive after bootstrap', () => {
        mockListPosition.scrollToOffset.mockClear();
        mockListPosition.getAbsoluteLastScrollOffset.mockReturnValue(0);
        const home = {
            ...props,
            header: React.createElement('Workspace'),
            preserveScrollPosition: true,
            threadsLabel: 'Threads',
        };
        const pioneer = { thread: { id: 'mine', origin_kind: 'pioneer' } as Thread, icon: null };
        const list = () => tree!.root.findByType(FlashList).props;
        const keys = () => list().data.map(list().keyExtractor);
        act(() => {
            tree = renderer.create(<ThreadTreeList {...home} />);
        });
        act(() => list().onCommitLayoutEffect());
        const firstKey = keys()[0];
        act(() => tree!.update(<ThreadTreeList {...home} pioneer={pioneer} />));
        act(() => list().onCommitLayoutEffect());
        expect(keys()[0]).toBe(firstKey);
        for (const key of ['recent', 'working', 'need_attention']) {
            const sections = [
                {
                    key,
                    label: key,
                    rows: [{ thread: threads[0], unread_count: 0, has_running_tasks: false }],
                },
            ];
            act(() =>
                tree!.update(<ThreadTreeList {...home} pioneer={pioneer} sections={sections} />),
            );
            act(() => list().onCommitLayoutEffect());
            expect(keys().slice(0, 3)).toEqual([firstKey, 'thread:mine', `header:${key}`]);
            expect(tree!.root.findAll((node) => String(node.type) === 'Workspace')).toHaveLength(1);
        }
        expect(list().ListHeaderComponent).toBeFalsy();
        expect(mockListPosition.scrollToOffset).not.toHaveBeenCalled();
    });

    it('keeps the Threads heading at its visible position when the first row disappears', () => {
        mockListPosition.scrollToOffset.mockClear();
        const homeProps = {
            ...props,
            header: React.createElement('Workspace'),
            threadsLabel: 'Threads',
            preserveScrollPosition: true,
        };
        const sections = [
            {
                key: 'need_attention',
                label: 'Need attention',
                rows: [{ thread: threads[0], unread_count: 2, has_running_tasks: false }],
            },
        ];
        act(() => {
            tree = renderer.create(<ThreadTreeList {...homeProps} sections={sections} />);
        });
        const list = () => tree!.root.findByType(FlashList).props;
        expect(list().maintainVisibleContentPosition).toBeUndefined();
        expect(list().data.map(({ id }: { id: string }) => id)).toEqual([
            'list-header',
            'header:need_attention',
            'section:need_attention:thread',
            'header:threads',
            'folder:work',
            'thread:thread',
        ]);
        act(() => list().onScroll());
        act(() => tree!.update(<ThreadTreeList {...homeProps} />));
        act(() => list().onCommitLayoutEffect());
        expect(list().data.map(({ id }: { id: string }) => id)).toEqual([
            'list-header',
            'header:threads',
            'folder:work',
            'thread:thread',
        ]);
        expect(mockListPosition.scrollToOffset).toHaveBeenCalledTimes(1);
        expect(mockListPosition.scrollToOffset).toHaveBeenCalledWith({
            offset: 85,
            animated: false,
        });
    });

    it('updates badges and list extraData when only folder sums change, then removes zero badges', () => {
        act(() => {
            tree = renderer.create(<ThreadTreeList {...props} unreadByFolderId={{ work: 9 }} />);
        });
        expect(labels()).toEqual(['9 unread', '2 unread']);
        const rows = tree!.root.findByType(FlashList).props.data;
        const next = { work: 12 };
        act(() => {
            tree!.update(<ThreadTreeList {...props} unreadByFolderId={next} />);
        });
        expect(labels()).toEqual(['12 unread', '2 unread']);
        expect(tree!.root.findByType(FlashList).props.data).toBe(rows);
        expect(tree!.root.findByType(FlashList).props.extraData.unreadByFolderId).toBe(next);
        act(() => {
            tree!.update(<ThreadTreeList {...props} unreadByFolderId={{ work: 0 }} />);
        });
        expect(labels()).toEqual(['2 unread']);
    });

    it('uses the supplied total for nested folder rows and keeps folder navigation', () => {
        act(() => {
            tree = renderer.create(
                <ThreadTreeList
                    {...props}
                    threads={[]}
                    folders={[{ id: 'archive', name: 'Archive' }] as ThreadFolder[]}
                    unreadByFolderId={{ work: 9, projects: 7, archive: 4 }}
                />,
            );
        });
        expect(labels()).toEqual(['4 unread']);
        const row = tree!.root.find(
            (node) => typeof node.type === 'string' && node.props.accessibilityRole === 'button',
        );
        act(() => row.props.onPress());
        expect(props.onFolderPress).toHaveBeenCalledWith('archive');
    });
    it('keeps navigation, then unread, then one spinner at the right edge of each active row', () => {
        act(() => {
            tree = renderer.create(
                <ThreadTreeList
                    {...props}
                    unreadByFolderId={{ work: 9 }}
                    runningTaskThreadIds={['thread']}
                    runningTaskFolderIds={['work']}
                />,
            );
        });
        expect(labels()).toEqual(['9 unread', 'tasksRunning', '2 unread', 'tasksRunning']);
        expect(tree!.root.findAll((node) => (node.type as unknown) === 'Spinner')).toHaveLength(2);
        const folderRow = tree!.root.find(
            (node) => typeof node.type === 'string' && node.props.accessibilityRole === 'button',
        );
        const children = folderRow.children.filter((node) => typeof node !== 'string');
        const last = children[children.length - 1] as ReactTestInstance;
        expect(last.findAll((node) => (node.type as unknown) === 'Spinner')).toHaveLength(1);
        const navigationIndex = children.findIndex(
            (node) =>
                (node as ReactTestInstance).findAll(
                    (child) => (child.type as unknown) === 'ChevronRight',
                ).length > 0,
        );
        const unreadIndex = children.findIndex(
            (node) => (node as ReactTestInstance).props.accessibilityLabel === '9 unread',
        );
        expect(navigationIndex).toBeGreaterThanOrEqual(0);
        expect(unreadIndex).toBeGreaterThanOrEqual(0);
        expect(navigationIndex).toBeLessThan(unreadIndex);
        act(() => folderRow.props.onPress());
        expect(props.onFolderPress).toHaveBeenCalledWith('work');
        const rows = tree!.root.findByType(FlashList).props.data;
        act(() =>
            tree!.update(
                <ThreadTreeList
                    {...props}
                    unreadByThreadId={{}}
                    runningTaskThreadIds={['thread']}
                    runningTaskFolderIds={['work']}
                />,
            ),
        );
        expect(labels()).toEqual(['tasksRunning', 'tasksRunning']);
        expect(tree!.root.findByType(FlashList).props.data).toBe(rows);
        expect(tree!.root.findByType(FlashList).props.extraData.runningThreads.has('thread')).toBe(
            true,
        );
        act(() => tree!.update(<ThreadTreeList {...props} unreadByFolderId={{ work: 9 }} />));
        expect(labels()).toEqual(['9 unread', '2 unread']);
        expect(tree!.root.findAll((node) => (node.type as unknown) === 'Spinner')).toHaveLength(0);
    });
});
