import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useEffect, useRef, useState } from 'react';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { StyleSheet } from 'react-native-unistyles';
import { renameThread, useWorkspaceDirectory } from '@/client/workspaces';
import { dispatchThreadMember } from '@/client/thread-members';
import type { ThreadMemberPublication } from '@/client/generated/thread_member_publication';
import { Eye, EyeOff, UserCheck } from 'lucide-react-native';

import type { Thread } from '@/client';
import { ActionsSheet } from '@/components/overlays/actions';
import { MenuItem } from '@/components/overlays/actions/menu-item';
import { VStack } from '@/components/primitives/vstack';
import { nextThreadVisibility } from '@/services/threads/scope';
import { useGatewayStore } from '@/stores/gateway';

type ThreadActionsSheetProps = {
    open: boolean;
    publication: ThreadMemberPublication | null;
    thread: Thread | null;
    onClose: () => void;
    onOpenMembers?: () => void;
};

const ThreadActionsSheet = ({
    open,
    thread,
    publication,
    onClose,
    onOpenMembers,
}: ThreadActionsSheetProps) => {
    const { t } = useTranslation('threads');
    const connectionState = useGatewayStore((state) => state.connectionState);
    const requestedGeneration = useRef<number | null>(null);
    const input = publication?.thread_id === thread?.id ? publication : null;
    const canManageThread = input?.presentation?.capabilities.can_manage_thread ?? false;
    const targetVisibility = nextThreadVisibility(thread?.visibility);
    const pending = input?.request.kind === 'loading';
    useEffect(() => {
        if (input?.generation !== requestedGeneration.current || input?.request.kind !== 'failed')
            return;
        requestedGeneration.current = null;
        Alert.alert(t('scope.actionFailed'));
    }, [input, t]);

    const actionDisabled =
        !thread ||
        !targetVisibility ||
        thread.status === 'Closed' ||
        connectionState !== 'Connected' ||
        pending;
    const makePublic = targetVisibility === 'workspace';
    const Icon = makePublic ? Eye : EyeOff;
    const title = targetVisibility
        ? t(makePublic ? 'scope.makePublic' : 'scope.makePrivate')
        : t('scope.loading');

    const handleVisibilityChange = () => {
        if (!thread || !targetVisibility || actionDisabled) return;
        requestedGeneration.current = dispatchThreadMember({
            kind: 'perform',
            thread_id: thread.id,
            action: { kind: 'update_visibility', visibility: targetVisibility },
        });
        onClose();
    };

    const handleOpenMembers = () => {
        if (!onOpenMembers) return;
        onClose();
        onOpenMembers();
    };

    if (thread?.origin_kind === 'pioneer') {
        return (
            <PersonalThreadActions
                key={thread.id}
                thread={thread}
                open={open}
                connected={connectionState === 'Connected'}
                onClose={onClose}
            />
        );
    }

    return (
        <ActionsSheet open={open} onClose={onClose}>
            <VStack>
                {onOpenMembers ? (
                    <MenuItem
                        Icon={UserCheck}
                        title={t('members.title')}
                        last={!canManageThread}
                        onPress={handleOpenMembers}
                    />
                ) : null}
                {canManageThread ? (
                    <MenuItem
                        Icon={Icon}
                        disabled={actionDisabled}
                        last
                        title={title}
                        onPress={handleVisibilityChange}
                    />
                ) : null}
            </VStack>
        </ActionsSheet>
    );
};

const PersonalThreadActions = ({
    thread,
    open,
    connected,
    onClose,
}: Pick<ThreadActionsSheetProps, 'open' | 'onClose'> & { thread: Thread; connected: boolean }) => {
    const { t } = useTranslation('threads');
    const [name, setName] = useState('');
    const directory = useWorkspaceDirectory(thread.workspace_id);
    const action = directory?.actions?.[`thread:${thread.id}`];
    const requestedAfter = useRef<number | null>(null);
    useEffect(() => {
        if (open) setName(thread.name ?? 'Pioneer');
    }, [open, thread.name]);
    useEffect(() => {
        if (!action || action.pending || requestedAfter.current === null) return;
        if (action.generation <= requestedAfter.current) return;
        requestedAfter.current = null;
        if (action.error) Alert.alert(t('scope.actionFailed'));
    }, [action, t]);

    const disabled = !connected || !name.trim() || action?.pending === true;
    const save = () => {
        if (disabled) return;
        if (name.trim() !== thread.name) {
            requestedAfter.current = action?.generation ?? 0;
            if (!renameThread(thread.workspace_id, thread.id, name.trim())) {
                requestedAfter.current = null;
                Alert.alert(t('scope.actionFailed'));
                return;
            }
        }
        onClose();
    };
    return (
        <ActionsSheet open={open} title={t('renameThread')} onClose={onClose}>
            <VStack>
                <BottomSheetTextInput
                    accessibilityLabel={t('renameThread')}
                    style={styles.name}
                    value={name}
                    selectTextOnFocus
                    onChangeText={setName}
                    returnKeyType="done"
                    onSubmitEditing={save}
                />
                <MenuItem title={t('save')} disabled={disabled} onPress={save} />
                <MenuItem title={t('cancel')} last onPress={onClose} />
            </VStack>
        </ActionsSheet>
    );
};

const styles = StyleSheet.create((theme) => ({
    name: {
        marginHorizontal: theme.space(5),
        marginVertical: theme.space(3),
        padding: theme.space(3),
        borderRadius: theme.radius.lg,
        backgroundColor: theme.colors.neutral[100],
        color: theme.colors.neutral[950],
        fontSize: theme.fontSize.default.fontSize,
    },
}));

export { ThreadActionsSheet };
