import React from 'react';
import { ChevronDown, GalleryVerticalEnd } from 'lucide-react-native';
import renderer, { act, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, jest } from '@jest/globals';

import type { ComposerSkillChip } from '@/client';
import { ThreadComposer } from './thread-composer';

const mountedTrees: ReactTestRenderer[] = [];

afterEach(() => {
    act(() => {
        for (const tree of mountedTrees.splice(0)) {
            tree.unmount();
        }
    });
});

const theme = {
    colors: {
        background: '#fff',
        border: '#ddd',
        dangerText: '#b00',
        foreground: '#111',
        neutral: { 950: '#000' },
        surfaceMuted: '#eee',
        textMuted: '#777',
        typography: '#111',
        white: '#fff',
    },
    space: (value: number) => value * 4,
};

jest.mock('expo-image', () => ({ Image: 'Thumbnail' }));
jest.mock('../media-viewer', () => ({ MediaViewer: 'MediaViewer' }));
jest.mock('expo-haptics', () => ({
    ImpactFeedbackStyle: { Medium: 'medium' },
    impactAsync: jest.fn(),
}));
jest.mock('react-native-keyboard-controller', () => ({
    KeyboardController: { dismiss: jest.fn(), isVisible: () => false },
}));
jest.mock('react-native-unistyles', () => ({
    StyleSheet: { create: (styles: unknown) => styles },
    useUnistyles: () => ({
        theme,
        rt: { themeName: 'light' },
    }),
}));
jest.mock('lucide-react-native', () => ({
    ArrowUp: () => null,
    AtSign: () => null,
    Check: () => null,
    ChevronDown: () => null,
    File: () => null,
    FileAudio: () => null,
    FileVideo: () => null,
    GalleryVerticalEnd: () => null,
    Video: () => null,
    Image: () => null,
    Infinity: () => null,
    Keyboard: () => null,
    Loader: () => null,
    MessageCircle: () => null,
    MessageSquarePlus: () => null,
    Mic: () => null,
    Plus: () => null,
    ShieldAlert: () => null,
    ShieldCheck: () => null,
    ShieldX: () => null,
    Square: () => null,
    TriangleAlert: () => null,
    Users: () => null,
    X: () => null,
    Zap: () => null,
}));
jest.mock('@/components/icons/mcp-icon', () => ({ McpIcon: () => null }));
jest.mock('@/components/overlays/composer-mentions', () => ({
    ComposerMentionSheet: 'ComposerMentionSheet',
}));
jest.mock('@/components/feedback/spinner', () => () => null);
jest.mock('@/components/primitives/box', () => ({ Box: 'Box' }));
jest.mock('@/components/primitives/hstack', () => ({ HStack: 'HStack' }));
jest.mock('@/components/primitives/input', () => ({ Input: 'Input' }));
jest.mock('@/components/primitives/pressable', () => ({ Pressable: 'Pressable' }));
jest.mock('@/components/primitives/scrollview', () => ({ ScrollView: 'ScrollView' }));
jest.mock('@/components/primitives/text', () => ({ Text: 'Text' }));
jest.mock('@/components/primitives/vstack', () => ({ VStack: 'VStack' }));

const skillChips: ComposerSkillChip[] = [
    {
        key: 'skill_pack:PPPPPPPPPPPPPPPPPPPPP',
        kind: 'skill_pack',
        label: 'Research Pack',
        pack_id: 'PPPPPPPPPPPPPPPPPPPPP',
        skill_id: null,
    },
    {
        key: 'skill:SSSSSSSSSSSSSSSSSSSSS',
        kind: 'packed_skill',
        label: 'Research Pack / Search',
        pack_id: 'PPPPPPPPPPPPPPPPPPPPP',
        skill_id: 'SSSSSSSSSSSSSSSSSSSSS',
    },
    {
        key: 'skill:DDDDDDDDDDDDDDDDDDDDD',
        kind: 'standalone_skill',
        label: 'Docs',
        pack_id: null,
        skill_id: 'DDDDDDDDDDDDDDDDDDDDD',
    },
];

const chipForLabel = (root: ReactTestInstance, label: string): ReactTestInstance => {
    const text = root.find(
        (node) => (node.type as unknown) === 'Text' && node.props.children === label,
    );
    return text.parent!;
};

const composerProps = (
    overrides: Partial<React.ComponentProps<typeof ThreadComposer>> = {},
): React.ComponentProps<typeof ThreadComposer> => ({
    value: '',
    preparingSend: null,
    preparingSendLabel: 'Preparing message',
    placeholder: 'Message',
    sendLabel: 'Send',
    stopLabel: 'Stop',
    steerLabel: 'Steer',
    disabled: false,
    sending: false,
    canSend: true,
    canSteerTurn: false,
    steering: false,
    hasInFlightTurn: false,
    canStopTurn: false,
    turnCancelling: false,
    composerMode: 'Agent',
    modeLabel: 'Chat',
    modeAccessibilityLabel: 'Chat',
    modeSwitcherDisabled: false,
    messageMode: false,
    error: null,
    modeNotice: null,
    replyTarget: null,
    editTarget: null,
    selectedMentions: [],
    mentionCandidates: [],
    mentionPickerOpen: false,
    attachments: [],
    capabilities: [],
    skillChips: [],
    attachmentsEnabled: true,
    attachmentMenuAccessibilityLabel: 'Attachments',
    dismissLabel: 'Dismiss',
    replyCancelLabel: 'Cancel reply',
    editLabel: 'Edit message',
    editCancelLabel: 'Cancel edit',
    mentionAddLabel: 'Mention',
    mentionEmptyLabel: 'No participants',
    mentionSearchPlaceholder: 'Search participants',
    mentionSearchDismissLabel: 'Done',
    mentionRemoveLabel: 'Remove mention',
    modelSelectionLabel: 'Model',
    modelSelectionLoading: false,
    modelSelectionAccessibilityLabel: 'Select model',
    modelSelectionDisabled: false,
    modelSelectionComplete: true,
    permissionModeOptions: [
        {
            mode: 'full_access',
            label: 'Full access',
            description: 'Allow all actions',
        },
    ],
    selectedPermissionMode: 'full_access',
    onChangeText: jest.fn(),
    onSend: jest.fn(),
    onSteerTurn: jest.fn(),
    onStopTurn: jest.fn(),
    onOpenAttachmentMenu: jest.fn(),
    onOpenModeSelector: jest.fn(),
    onDismissModeNotice: jest.fn(),
    onClearReplyTarget: jest.fn(),
    onCancelEdit: jest.fn(),
    onSelectMention: jest.fn(),
    onRemoveMention: jest.fn(),
    onOpenModelSelector: jest.fn(),
    onOpenPermissionModeSelector: jest.fn(),
    onRemoveAttachment: jest.fn(),
    onRemoveCapability: jest.fn(),
    onRemoveSkillChip: jest.fn(),
    voiceVisible: false,
    voiceEnabled: false,
    voiceBusy: false,
    voiceProcessing: false,
    voiceLevel: 0,
    voiceMicrophoneLabel: 'Microphone',
    voiceKeyboardLabel: 'Keyboard',
    voiceHoldLabel: 'Hold',
    voiceReleaseToSendLabel: 'Release to send',
    voiceReleaseToCancelLabel: 'Release to cancel',
    onVoiceStart: jest.fn(),
    onVoiceCommit: jest.fn(),
    onVoiceCancel: jest.fn(),
    ...overrides,
});

describe('mobile Composer interactions', () => {
    it('renders the captured Send separately from current input and removes it on handoff', () => {
        const preparingSend = {
            identity: { thread_id: 'a', draft_id: 12, generation: 41 },
            text: 'Captured message',
            attachments: [
                {
                    path: '/local/captured.txt',
                    file_name: 'captured.txt',
                    kind: 'File' as const,
                    upload_state: 'Local' as const,
                },
            ],
        };
        let tree!: ReactTestRenderer;
        act(() => {
            tree = renderer.create(
                <ThreadComposer
                    {...composerProps({ value: 'Current input', preparingSend, sending: true })}
                />,
            );
            mountedTrees.push(tree);
        });
        const texts = () =>
            tree.root
                .findAll((node) => (node.type as unknown) === 'Text')
                .map((node) => node.props.children);
        expect(texts()).toEqual(
            expect.arrayContaining(['Preparing message', 'Captured message', 'captured.txt']),
        );
        const input = () => tree.root.find((node) => (node.type as unknown) === 'Input');
        expect(input().props.value).toBe('Current input');
        act(() => {
            tree.update(
                <ThreadComposer
                    {...composerProps({
                        value: 'Current input',
                        preparingSend: null,
                        sending: true,
                    })}
                />,
            );
        });
        expect(texts()).not.toContain('Captured message');
        expect(texts()).not.toContain('Preparing message');
        expect(input().props.value).toBe('Current input');
    });

    it('passes a capability identity from a retained callback after filtering', async () => {
        const onRemoveCapability = jest.fn();
        const target = {
            id: 'mcp-server:workspace:mail',
            label: 'Mail',
            kind: { McpServer: { name: 'mail', scope_kind: 'workspace' as const } },
        };
        let tree: ReactTestRenderer;
        await act(async () => {
            tree = renderer.create(
                <ThreadComposer
                    {...composerProps({ capabilities: [target], onRemoveCapability })}
                />,
            );
            mountedTrees.push(tree);
        });
        const remove = chipForLabel(tree!.root, target.label).find(
            (node) => (node.type as unknown) === 'Pressable',
        ).props.onPress;
        await act(async () => {
            tree!.update(
                <ThreadComposer {...composerProps({ capabilities: [], onRemoveCapability })} />,
            );
        });
        await act(async () => remove());
        expect(onRemoveCapability).toHaveBeenCalledWith(target.id);
    });

    it('retains attachment identity through insertion and reordering and removes by path', async () => {
        const onRemoveAttachment = jest.fn();
        const attachment = (name: string) => ({
            path: `/synthetic/${name}.txt`,
            file_name: `${name}.txt`,
            kind: 'File' as const,
            upload_state: 'Local' as const,
        });
        const first = attachment('first');
        const target = attachment('target');
        const inserted = attachment('inserted');
        let tree: ReactTestRenderer;
        const render = (attachments: (typeof first)[]) => (
            <ThreadComposer {...composerProps({ attachments, onRemoveAttachment })} />
        );
        await act(async () => {
            tree = renderer.create(render([first, target]));
            mountedTrees.push(tree);
        });
        const original = chipForLabel(tree!.root, target.file_name);
        const retainedRemove = original.find((node) => (node.type as unknown) === 'Pressable').props
            .onPress;
        await act(async () => {
            tree!.update(render([inserted, first, target]));
        });
        expect(chipForLabel(tree!.root, target.file_name)).toBe(original);
        await act(async () => retainedRemove());
        expect(onRemoveAttachment).toHaveBeenCalledWith(target.path);
        expect(onRemoveAttachment).toHaveBeenCalledTimes(1);
    });

    it('hides the mention action when mentions are unavailable', async () => {
        let tree: ReactTestRenderer;
        await act(async () => {
            tree = renderer.create(
                <ThreadComposer
                    {...composerProps({
                        composerMode: 'Message',
                        messageMode: true,
                        mentionCandidates: [],
                    })}
                />,
            );
            mountedTrees.push(tree);
        });

        const buttons = tree!.root.findAll((node) => (node.type as unknown) === 'Pressable');
        expect(buttons.some((button) => button.props.accessibilityLabel === 'Mention')).toBe(false);
    });

    it('renders full, partial, and standalone labels and removes the exact chip', async () => {
        const onRemoveSkillChip = jest.fn();
        let tree: ReactTestRenderer;
        await act(async () => {
            tree = renderer.create(
                <ThreadComposer
                    {...composerProps()}
                    skillChips={skillChips}
                    onRemoveSkillChip={onRemoveSkillChip}
                />,
            );
            mountedTrees.push(tree);
        });

        expect(chipForLabel(tree!.root, 'Research Pack')).toBeDefined();
        const partial = chipForLabel(tree!.root, 'Research Pack / Search');
        expect(chipForLabel(tree!.root, 'Docs')).toBeDefined();

        await act(async () => {
            partial.find((node) => (node.type as unknown) === 'Pressable').props.onPress();
        });
        expect(onRemoveSkillChip).toHaveBeenCalledTimes(1);
        expect(onRemoveSkillChip).toHaveBeenCalledWith(skillChips[1]);
    });

    it('previews a local photo separately from its remove action in Video mode', async () => {
        const onRemoveAttachment = jest.fn();
        const photo = {
            file_name: 'frame.png',
            path: 'file:///local/frame.png',
            kind: 'Image' as const,
            upload_state: 'Local' as const,
        };
        let tree!: ReactTestRenderer;
        await act(async () => {
            tree = renderer.create(
                <ThreadComposer
                    {...composerProps({
                        composerMode: 'Video',
                        attachments: [photo],
                        onRemoveAttachment,
                    })}
                />,
            );
            mountedTrees.push(tree);
        });
        const thumbnail = tree.root.find((node) => (node.type as unknown) === 'Thumbnail');
        expect(thumbnail.props.source.uri).toBe(photo.path);
        const open = tree.root.find((node) => node.props.accessibilityLabel === photo.file_name);
        act(() => open.props.onPress());
        const viewer = tree.root.find((node) => (node.type as unknown) === 'MediaViewer');
        expect(viewer.props.imageUri).toBe(photo.path);
        act(() => viewer.props.onClose());
        expect(tree.root.findAll((node) => (node.type as unknown) === 'MediaViewer')).toHaveLength(
            0,
        );
        expect(onRemoveAttachment).not.toHaveBeenCalled();
    });

    it('allows a file-only workflow answer and keeps a stale draft unsent', async () => {
        const onSend = jest.fn();
        const render = (canSend: boolean) => (
            <ThreadComposer
                {...composerProps({
                    composerMode: 'Message',
                    messageMode: true,
                    canSend,
                    onSend,
                    replyTarget: {
                        turn_id: 'req',
                        workflow_request_id: 'req',
                        workflow_message_version: 2,
                    },
                    attachments: [
                        {
                            file_name: 'report.png',
                            path: '/local/report.png',
                            kind: 'Image',
                            upload_state: 'Local',
                        },
                    ],
                })}
            />
        );
        let tree!: ReactTestRenderer;
        await act(async () => {
            tree = renderer.create(render(false));
            mountedTrees.push(tree);
        });
        const send = () => tree.root.find((n) => n.props.accessibilityLabel === 'Send');
        expect(send().props.disabled).toBe(true);
        await act(async () => tree.update(render(true)));
        expect(send().props.disabled).toBe(false);
        act(() => send().props.onPress());
        expect(onSend).toHaveBeenCalledTimes(1);
    });

    it('keeps ordered source images and Send available in Image mode without agent controls', async () => {
        let tree: ReactTestRenderer;
        await act(async () => {
            tree = renderer.create(
                <ThreadComposer
                    {...composerProps({
                        composerMode: 'Image',
                        skillChips,
                        voiceVisible: true,
                        voiceEnabled: true,
                        attachments: ['first.png', 'second.jpg'].map((file_name) => ({
                            file_name,
                            path: '/local/' + file_name,
                            kind: 'Image' as const,
                            upload_state: 'Local' as const,
                        })),
                    })}
                />,
            );
            mountedTrees.push(tree);
        });
        const labels = tree!.root
            .findAll((node) => (node.type as unknown) === 'Pressable')
            .map((button) => button.props.accessibilityLabel);
        expect(labels).toContain('Select model');
        expect(labels).toContain('Attachments');
        expect(labels).toContain('Send');
        const files = tree!.root
            .findAll((node) => (node.type as unknown) === 'Text')
            .map((node) => node.props.children)
            .filter((name) => name === 'first.png' || name === 'second.jpg');
        expect(files).toEqual(['first.png', 'second.jpg']);
        expect(labels).not.toContain('Allow all actions');
        expect(JSON.stringify(tree!.toJSON())).not.toContain('Research Pack');
    });

    it('places the execution target between attachments and permissions', async () => {
        const open = jest.fn();
        const props = composerProps({
            executionTarget: { accessibilityLabel: 'Run on, Gateway B', open },
        });
        let tree!: ReactTestRenderer;
        await act(async () => {
            tree = renderer.create(<ThreadComposer {...props} />);
            mountedTrees.push(tree);
        });
        const buttons = tree.root.findAll((node) => (node.type as unknown) === 'Pressable');
        const labels = buttons.map((button) => button.props.accessibilityLabel);
        const start = labels.indexOf('Attachments');
        expect(start).toBeGreaterThanOrEqual(0);
        expect(labels.slice(start, start + 4)).toEqual([
            'Attachments',
            'Run on, Gateway B',
            'Allow all actions',
            'Select model',
        ]);
        const target = buttons[start + 1];
        expect(target.findAllByType(GalleryVerticalEnd)).toHaveLength(1);
        expect(target.findAllByType(ChevronDown)).toHaveLength(1);
        expect(target.findAll((node) => (node.type as unknown) === 'Text')).toHaveLength(0);
        act(() => target.props.onPress());
        expect(open).toHaveBeenCalledTimes(1);
    });

    it('keeps model selection and Stop but hides agent actions in Ask', async () => {
        let tree: ReactTestRenderer;
        await act(async () => {
            tree = renderer.create(
                <ThreadComposer
                    {...composerProps({
                        composerMode: 'Chat',
                        hasInFlightTurn: true,
                        canStopTurn: true,
                        canSteerTurn: true,
                        skillChips,
                    })}
                />,
            );
            mountedTrees.push(tree);
        });

        const labels = tree!.root
            .findAll((node) => (node.type as unknown) === 'Pressable')
            .map((button) => button.props.accessibilityLabel);
        expect(labels).toContain('Stop');
        expect(labels).toContain('Select model');
        expect(labels).not.toContain('Steer');
        expect(labels).not.toContain('Allow all actions');
        expect(JSON.stringify(tree!.toJSON())).not.toContain('Research Pack');
    });

    it('keeps Message send and Stop separate while hiding execution-only controls', async () => {
        let tree: ReactTestRenderer;
        await act(async () => {
            tree = renderer.create(
                <ThreadComposer
                    {...composerProps({
                        value: 'ordinary message',
                        composerMode: 'Message',
                        messageMode: true,
                        hasInFlightTurn: true,
                        canStopTurn: true,
                    })}
                />,
            );
            mountedTrees.push(tree);
        });

        const buttons = tree!.root.findAll((node) => (node.type as unknown) === 'Pressable');
        expect(buttons.some((button) => button.props.accessibilityLabel === 'Send')).toBe(true);
        expect(buttons.some((button) => button.props.accessibilityLabel === 'Stop')).toBe(true);
        expect(buttons.some((button) => button.props.accessibilityLabel === 'Select model')).toBe(
            false,
        );
        expect(JSON.stringify(tree!.toJSON())).not.toContain('Research Pack');
    });

    it('replaces the mode panel with a single-line reply and keeps mention interactions', async () => {
        const onClearReplyTarget = jest.fn();
        const onSelectMention = jest.fn();
        const candidate = {
            principal_id: 'principal-b',
            display_name: 'Teammate',
            nickname: 'teammate',
            avatar_revision: null,
        };
        const ReplyComposer = () => {
            const [open, setOpen] = React.useState(false);
            return (
                <ThreadComposer
                    {...composerProps({
                        composerMode: 'Message',
                        messageMode: true,
                        replyTarget: {
                            turn_id: 'turn-parent',
                            author_display_name: 'Teammate',
                            preview: 'Earlier message',
                        },
                        mentionCandidates: open ? [candidate] : [],
                        mentionPickerOpen: open,
                        onMentionOpen: setOpen,
                        onClearReplyTarget,
                        onSelectMention,
                    })}
                />
            );
        };
        let tree: ReactTestRenderer;
        await act(async () => {
            tree = renderer.create(<ReplyComposer />);
            mountedTrees.push(tree);
        });

        expect(tree!.root.findAll((node) => node.props.accessibilityLabel === 'Chat')).toHaveLength(
            0,
        );
        const replyPreview = tree!.root.find(
            (node) =>
                (node.type as unknown) === 'Text' &&
                node.props.numberOfLines === 1 &&
                JSON.stringify(node.props.children).includes('Earlier message'),
        );
        expect(replyPreview.props.ellipsizeMode).toBe('tail');

        await act(async () => {
            tree!.root
                .find((node) => node.props.accessibilityLabel === 'Cancel reply')
                .props.onPress();
            tree!.root.find((node) => node.props.accessibilityLabel === 'Mention').props.onPress();
        });
        const mentionSheet = tree!.root.find(
            (node) => (node.type as unknown) === 'ComposerMentionSheet',
        );
        expect(mentionSheet.props.open).toBe(true);
        expect(mentionSheet.props.candidates).toEqual([candidate]);
        await act(async () => {
            mentionSheet.props.onSelect(candidate);
        });

        expect(onClearReplyTarget).toHaveBeenCalledTimes(1);
        expect(onSelectMention).toHaveBeenCalledWith(candidate);
    });
});
