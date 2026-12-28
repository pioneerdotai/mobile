import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native-unistyles';
import * as Clipboard from 'expo-clipboard';
import { Copy, Quote, Reply } from 'lucide-react-native';
import { dispatchApprovalAction, useApprovalAction } from '@/client/approval-actions';
import type { ComposerReplyTarget } from '@/client/generated/composer_reply_target';
import { ActionsSheet } from '@/components/overlays/actions';
import { MenuItem } from '@/components/overlays/actions/menu-item';
import { Box } from '@/components/primitives/box';
import { Pressable } from '@/components/primitives/pressable';
import { Text } from '@/components/primitives/text';
import type { OpenTimelineArtifact } from '@/services/threads/conversation/timeline';
import {
    matchesWorkflowTarget,
    workflowTarget,
    type WorkflowMessage,
} from '@/services/threads/conversation/workflow-message';
import { MarkdownContent } from './markdown-content';

type Props = {
    message: WorkflowMessage;
    threadId: string;
    currentPrincipalId?: string | null;
    canRespond: boolean;
    onCompose?: (target: ComposerReplyTarget) => void;
    onOpenArtifact?: OpenTimelineArtifact;
};

export function WorkflowMessageRow(props: Props) {
    return props.message.closed ? <MessageBody {...props} /> : <OpenMessage {...props} />;
}

function OpenMessage(props: Props) {
    const action = useApprovalAction(props.threadId, props.message.requestId);
    return <MessageBody {...props} action={action} />;
}

function MessageBody({
    message,
    action,
    threadId,
    currentPrincipalId,
    canRespond,
    onCompose,
    onOpenArtifact,
}: Props & {
    action?: ReturnType<typeof useApprovalAction>;
}) {
    const { t } = useTranslation('threads');
    const [menu, setMenu] = useState(false);
    const [failed, setFailed] = useState(false);
    const { question, requestId, body, owner, closed, answered } = message;
    const { answer, title, updatedAtMs } = question;
    const mine = !!currentPrincipalId && currentPrincipalId === owner;
    const heading = t('workflowMessage.from', { title });
    const target = workflowTarget(message, 'answer', heading);
    const generation = action?.request_generation;
    const editable =
        !closed &&
        mine &&
        canRespond &&
        action?.can_respond &&
        generation != null &&
        matchesWorkflowTarget(target, action.request);
    const busy = action?.state.kind !== 'idle' && action?.state.kind !== 'failed';
    const respond = (id: string) => {
        if (!editable || busy || generation == null) return;
        try {
            const result = dispatchApprovalAction({
                kind: 'respond',
                thread_id: threadId,
                request_id: requestId,
                request_generation: generation,
                resolution: {
                    resolution: 'answered',
                    response: {
                        decision: 'message',
                        suspensionId: question.id,
                        messageVersion: question.messageVersion ?? null,
                        action: id,
                        text: '',
                        attachments: [],
                    },
                },
            });
            setFailed(result.outcome === 'stale' || result.outcome === 'rejected');
        } catch {
            setFailed(true);
        }
    };
    const compose = (kind: 'answer' | 'quote') => {
        setMenu(false);
        if (kind === 'answer' && (!editable || busy)) return;
        onCompose?.(kind === 'answer' ? target : workflowTarget(message, 'quote', heading));
    };
    const label = updatedAtMs
        ? heading +
          ' · ' +
          t('workflowMessage.updated', {
              time: new Date(updatedAtMs).toLocaleTimeString(undefined, {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false,
              }),
          })
        : heading;
    return (
        <Box style={styles.container}>
            <Pressable
                accessible={false}
                delayLongPress={300}
                style={[styles.content, !!answer && mine && styles.mine]}
                onLongPress={() => setMenu(true)}
            >
                <Text style={styles.caption} numberOfLines={answer ? 2 : undefined}>
                    {answer ? title + ' · ' + question.question : label}
                </Text>
                {answer?.attachments?.map((file) => (
                    <Pressable
                        key={JSON.stringify([file.artifactId, file.versionId])}
                        accessibilityRole="button"
                        disabled={!onOpenArtifact}
                        onPress={() => onOpenArtifact?.(file.artifactId, file.versionId)}
                        style={styles.file}
                    >
                        <Text numberOfLines={1} style={styles.buttonText}>
                            {file.displayName}
                        </Text>
                    </Pressable>
                ))}
                {!!body && (
                    <Box style={answer && mine ? styles.bubble : styles.markdown}>
                        <MarkdownContent
                            text={body}
                            selectable={!menu}
                            tone={answer && mine ? 'inverted' : 'default'}
                        />
                    </Box>
                )}
                {closed && !answered && !answer && (
                    <Text style={styles.caption}>{t('workflowMessage.closed')}</Text>
                )}
            </Pressable>
            {!!editable && (
                <Box style={styles.actions}>
                    {(question.actions ?? []).map(({ id, label }) => (
                        <Pressable
                            key={id}
                            accessibilityRole="button"
                            disabled={busy}
                            style={({ pressed }) => [
                                styles.button,
                                pressed && styles.pressed,
                                busy && styles.disabled,
                            ]}
                            onPress={() => respond(id)}
                        >
                            <Text style={styles.buttonText}>{label}</Text>
                        </Pressable>
                    ))}
                    {onCompose && (
                        <Pressable
                            accessibilityRole="button"
                            disabled={busy}
                            style={({ pressed }) => [
                                styles.button,
                                pressed && styles.pressed,
                                busy && styles.disabled,
                            ]}
                            onPress={() => compose('answer')}
                        >
                            <Text style={styles.buttonText}>{t('workflowMessage.answer')}…</Text>
                        </Pressable>
                    )}
                    {(failed || action?.state.kind === 'failed') && (
                        <Text style={styles.error}>{t('questionnaire.send_error')}</Text>
                    )}
                </Box>
            )}
            {menu && (
                <ActionsSheet open onClose={() => setMenu(false)}>
                    <Box>
                        {!!editable && onCompose && (
                            <MenuItem
                                Icon={Reply}
                                title={t('workflowMessage.answer')}
                                disabled={busy}
                                onPress={() => compose('answer')}
                            />
                        )}
                        {onCompose && !!body && (
                            <MenuItem
                                Icon={Quote}
                                title={t('workflowMessage.quote')}
                                onPress={() => compose('quote')}
                            />
                        )}
                        <MenuItem
                            Icon={Copy}
                            last
                            title={t('timelineCopy')}
                            disabled={!body}
                            onPress={() => {
                                setMenu(false);
                                void Clipboard.setStringAsync(body).catch(() => undefined);
                            }}
                        />
                    </Box>
                </ActionsSheet>
            )}
        </Box>
    );
}

const styles = StyleSheet.create((theme) => ({
    container: { width: '100%', minWidth: 0, gap: theme.space(4), paddingVertical: theme.space(2) },
    content: { gap: theme.space(2), alignItems: 'flex-start' },
    mine: { alignItems: 'flex-end' },
    caption: { color: theme.colors.textMuted, ...theme.fontSize.xs },
    markdown: { width: '100%', minWidth: 0 },
    bubble: {
        maxWidth: '82%',
        borderRadius: theme.radius['2xl'],
        backgroundColor: theme.colors.foreground,
        paddingHorizontal: theme.space(3.5),
        paddingVertical: theme.space(3),
    },
    actions: {
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        paddingTop: theme.space(2),
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: theme.space(2),
    },
    button: {
        minHeight: theme.space(10),
        justifyContent: 'center',
        maxWidth: '100%',
        paddingHorizontal: theme.space(3),
        paddingVertical: theme.space(1),
        borderRadius: theme.radius.full,
    },
    buttonText: { color: theme.colors.typography, ...theme.fontSize.sm, fontWeight: '500' },
    pressed: { backgroundColor: theme.colors.muted },
    disabled: { opacity: 0.5 },
    error: { color: theme.colors.dangerText, ...theme.fontSize.sm },
    file: {
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingVertical: theme.space(2),
        paddingHorizontal: theme.space(3),
        borderRadius: theme.radius.full,
        maxWidth: '82%',
    },
}));
