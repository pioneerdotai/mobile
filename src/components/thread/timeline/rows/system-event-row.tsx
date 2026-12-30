import { useState } from 'react';
import { ChevronDown, ChevronUp, Info, TriangleAlert } from 'lucide-react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';

import type { TimelineRow } from '@/services/threads/conversation/timeline';
import Spinner from '@/components/feedback/spinner';
import { HStack } from '@/components/primitives/hstack';
import { Pressable } from '@/components/primitives/pressable';
import { ScrollView } from '@/components/primitives/scrollview';
import { Text } from '@/components/primitives/text';
import { VStack } from '@/components/primitives/vstack';
import { TIMELINE_TECHNICAL_ROW_VERTICAL_PADDING_UNITS } from '../timeline-grouping';

type SystemEventRowProps = {
    row: Extract<TimelineRow, { type: 'system-event' }>;
    expanded: boolean;
    onToggle: () => void;
    onOpenSource?: (itemId: string) => boolean;
};

const MAX_DETAILS_TEXT_LENGTH = 3_000;

export const SystemEventRow = ({ row, expanded, onToggle, onOpenSource }: SystemEventRowProps) => {
    const { theme } = useUnistyles();
    const { t } = useTranslation('threads');

    const [shownSource, setShownSource] = useState<string | null>(null);
    const run = asRecord(row.code === 'workflow_run' ? row.details : null);
    const definition = asRecord(row.code === 'workflow_created' ? row.details : null);
    const schedules = asRecord(definition.schedules).items;
    const wake = workflowTime(run.wakeAtMs);
    const fork = asRecord(run.fork);
    const calls = Array.isArray(run.calls) ? run.calls.map(asRecord) : [];
    const repetitions = Array.isArray(run.repetitions) ? run.repetitions.map(asRecord) : [];
    const source = asRecord(fork.sourceCard);
    const sourceId = detailString(fork, 'sourceItemId');
    const step = detailString(fork, 'targetPath');
    const iconColor = colorFromLevel(row.level, theme.colors);
    const Icon = row.level === 'info' ? Info : TriangleAlert;
    const detailsText = prettyDetails(row.details);
    const hasCapabilityRejections = row.capabilityRejections.length > 0;
    const hasDetails = !!row.workDetail || !!row.code || !!detailsText || hasCapabilityRejections;
    const iconSize = theme.space(4);

    return (
        <VStack style={styles.container}>
            {hasDetails ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ busy: row.workDetail === 'loading' }}
                    disabled={row.workDetail === 'loading'}
                    onPress={onToggle}
                    style={({ pressed }) => [styles.header, pressed && styles.pressed]}
                >
                    <HStack style={styles.messageWrap}>
                        <Icon size={iconSize} color={iconColor} />
                        <Text numberOfLines={1} style={styles.message}>
                            {presentationMessage(row, t)}
                        </Text>
                    </HStack>
                    <HStack style={styles.trailing}>
                        <Text numberOfLines={1} style={styles.label}>
                            {row.label}
                        </Text>
                        {row.workDetail === 'loading' ? (
                            <Spinner size={iconSize} color={iconColor} />
                        ) : expanded ? (
                            <ChevronUp size={iconSize} color={theme.colors.textMuted} />
                        ) : (
                            <ChevronDown size={iconSize} color={theme.colors.textMuted} />
                        )}
                    </HStack>
                </Pressable>
            ) : (
                <HStack style={styles.headerStatic}>
                    <Icon size={iconSize} color={iconColor} />
                    <Text numberOfLines={1} style={styles.message}>
                        {presentationMessage(row, t)}
                    </Text>
                </HStack>
            )}
            {run.stopReason === 'quota_exhausted' && (
                <Text style={styles.codeLabel}>{t('timelineWorkflowQuota')}</Text>
            )}
            {wake && (
                <Text style={styles.codeLabel}>
                    {t('timelineWorkflowTriggerWake', { time: wake })}
                </Text>
            )}
            {Array.isArray(schedules) &&
                schedules.map((entry) => {
                    const item = asRecord(entry);
                    const trigger =
                        item.kind === 'external'
                            ? t('timelineWorkflowTriggerWebhook')
                            : item.kind === 'dependency'
                              ? t('timelineWorkflowTriggerTaskEvent')
                              : item.kind === 'workflow_events'
                                ? t('timelineWorkflowTriggerWorkflowEvent')
                                : t('timelineWorkflowTriggerSchedule');
                    const parts = [
                        trigger,
                        'v' + String(item.revision),
                        t('timelineWorkflowTriggerRuns', { n: Number(item.runCount) }),
                    ];
                    if (item.state === 'paused') parts.push(t('timelineWorkflowTriggerPaused'));
                    if (item.state === 'finished') parts.push(t('timelineWorkflowTriggerFinished'));
                    const outcome = asRecord(item.lastOccurrence).outcome;
                    if (outcome === 'skipped') parts.push(t('timelineWorkflowTriggerSkipped'));
                    else if (outcome === 'published') {
                        switch (item.lastStatus) {
                            case 'succeeded':
                                parts.push(t('timelineWorkflowTriggerSucceeded'));
                                break;
                            case 'queued':
                            case 'running':
                                parts.push(t('timelineWorkflowTriggerRunning'));
                                break;
                            case 'cancelled':
                            case 'declined':
                                parts.push(t('timelineWorkflowTriggerCancelled'));
                                break;
                            case 'suspended':
                                parts.push(t('timelineWorkflowTriggerWaiting'));
                                break;
                            case 'paused':
                            case 'pausing':
                                parts.push(t('timelineWorkflowTriggerPaused'));
                                break;
                            case 'blocked':
                            case 'failed':
                            case 'timed_out':
                                parts.push(t('timelineWorkflowTriggerFailed'));
                                break;
                        }
                    } else if (outcome) parts.push(t('timelineWorkflowTriggerRejected'));
                    const next = workflowTime(item.nextFireAt, 1000);
                    const resume = workflowTime(item.wakeAtMs);
                    const lines = [parts.join(' · ')];
                    if (resume) lines.push(t('timelineWorkflowTriggerWake', { time: resume }));
                    if (next) lines.push(t('timelineWorkflowTriggerNext', { time: next }));
                    return (
                        <Text key={String(item.scheduleId)} style={styles.codeLabel}>
                            {lines.join('\n')}
                        </Text>
                    );
                })}
            {calls.map((call) => {
                const stepId = detailString(call, 'stepId');
                if (!stepId) return null;
                const parts = [stepId];
                if (call.type === 'foreach') {
                    const done = Number(call.completed);
                    const total = Number(call.total);
                    const n = Number(call.concurrency);
                    parts.push(t('timelineWorkflowItems', { done, total }));
                    parts.push(t('timelineWorkflowConcurrency', { n }));
                    if (Array.isArray(call.failedIndices) && call.failedIndices.length) {
                        const items = call.failedIndices
                            .map((i) => '#' + (Number(i) + 1))
                            .join(', ');
                        parts.push(t('timelineWorkflowFailedItems', { items }));
                    }
                }
                if (typeof call.revision === 'number') parts.push('v' + call.revision);
                if (parts.length === 1) return null;
                return (
                    <Text key={'call-' + stepId} style={styles.codeLabel}>
                        {parts.join(' · ')}
                    </Text>
                );
            })}
            {repetitions.map((item) => {
                const stepId = detailString(item, 'stepId');
                if (!stepId) return null;
                const parts = [stepId];
                if (typeof item.iteration === 'number') {
                    parts.push(t('timelineWorkflowIteration', { n: item.iteration }));
                }
                const waiting = typeof item.retryAt === 'number';
                if (typeof item.attemptNo === 'number' && (item.attemptNo > 1 || waiting)) {
                    parts.push(t('timelineWorkflowAttempt', { n: item.attemptNo }));
                }
                if (waiting) {
                    parts.push(t('timelineWorkflowRetryScheduled'));
                } else if (item.exitReason === 'author_condition') {
                    if (item.checkPassed !== true) parts.push(t('timelineWorkflowExitCondition'));
                    if (item.checkPassed === true) parts.push(t('timelineWorkflowCheckPassed'));
                    if (item.checkPassed === false) parts.push(t('timelineWorkflowCheckFailed'));
                }
                if (parts.length === 1) return null;
                return (
                    <Text key={stepId} style={styles.codeLabel}>
                        {parts.join(' · ')}
                    </Text>
                );
            })}
            {sourceId && step && (
                <VStack style={styles.details}>
                    <Pressable
                        accessibilityRole="link"
                        onPress={() => {
                            if (!onOpenSource?.(sourceId))
                                setShownSource((current) => (current === row.key ? null : row.key));
                        }}
                    >
                        <Text style={styles.sourceLink}>
                            {t('timelineWorkflowContinued', { step })} ·{' '}
                            {t('timelineWorkflowSource')}
                        </Text>
                    </Pressable>
                    {shownSource === row.key && (
                        <Text selectable style={styles.codeLabel}>
                            {[
                                source.title,
                                'v' + String(fork.sourceRevision),
                                source.status,
                                String(source.completed) + '/' + String(source.total),
                            ].join(' · ')}
                            {'\n'}
                            {detailString(fork, 'sourceRunId')}
                        </Text>
                    )}
                </VStack>
            )}
            {hasDetails && expanded && (
                <VStack style={styles.details}>
                    {!!row.code && (
                        <HStack style={styles.codeRow}>
                            <Text style={styles.codeLabel}>{t('timelineCode')}</Text>
                            <Text selectable style={styles.codeValue}>
                                {row.code}
                            </Text>
                        </HStack>
                    )}
                    {hasCapabilityRejections && (
                        <VStack style={styles.capabilityRejections}>
                            {row.capabilityRejections.map((rejection) => (
                                <VStack key={rejection.id} style={styles.capabilityRejectionRow}>
                                    <HStack style={styles.capabilityRejectionHeader}>
                                        <Text numberOfLines={1} style={styles.capabilityLabel}>
                                            {rejection.label}
                                        </Text>
                                        <Text style={styles.capabilityKind}>{rejection.kind}</Text>
                                    </HStack>
                                    <Text style={styles.capabilityMessage}>
                                        {rejection.message}
                                    </Text>
                                </VStack>
                            ))}
                        </VStack>
                    )}
                    {!!detailsText && !hasCapabilityRejections && (
                        <ScrollView horizontal contentContainerStyle={styles.detailsBlock}>
                            <Text selectable style={styles.detailsText}>
                                {detailsText}
                            </Text>
                        </ScrollView>
                    )}
                </VStack>
            )}
        </VStack>
    );
};

const presentationMessage = (
    row: Extract<TimelineRow, { type: 'system-event' }>,
    t: TFunction<'threads'>,
): string => {
    switch (row.code) {
        case 'item_timeout_detected':
            return hasDetailString(row.details, 'recovery_job_id')
                ? t('timelineStepTimedOutRecoveryStarted')
                : t('timelineStepTimedOutRecoveryUnavailable');
        case 'item_recovery_opened':
            return t('timelineStartingStepRecovery');
        case 'item_recovery_attached':
            return t('timelineRecoveryAttached');
        case 'item_retry_scheduled':
            return t('timelineRecoveryRetryScheduled');
        case 'item_retry_attempt_started':
            return t('timelineRecoveryRetryStarted');
        case 'item_recovery_succeeded':
            return t('timelineRecoveryCompleted');
        case 'item_recovery_exhausted':
            return t('timelineRecoveryFailed');
        case 'item_tool_retry_scheduled':
            return t('timelineRetryingTool', {
                tool: detailString(row.details, 'tool_name') ?? t('timelineToolFallback'),
            });
        case 'item_tool_retry_resolved':
            return t('timelineToolCompletedAfterRetry', {
                tool: detailString(row.details, 'tool_name') ?? t('timelineToolFallback'),
            });
        case 'item_tool_retry_exhausted':
            return t('timelineToolFailedAfterRetries', {
                tool: detailString(row.details, 'tool_name') ?? t('timelineToolFallback'),
            });
        case 'turn_tool_loop_budget_exceeded':
            return t('timelineToolCallLimitReached');
        case 'turn_permission_audit':
            return permissionAuditMessage(row, t);
        case 'workflow_run': {
            const details = asRecord(row.details);
            if (details.status !== 'declined') return row.message;
            const progress =
                typeof details.completed === 'number' && typeof details.total === 'number'
                    ? `${details.completed}/${details.total}`
                    : null;
            return [t('timelineWorkflowDeclined'), detailString(row.details, 'title'), progress]
                .filter(Boolean)
                .join(' · ');
        }
        case 'turn_blocked_resumable':
            return row.message;
        case 'turn_cancelled':
            return row.message === 'Turn cancelled' ? t('timelineTurnCancelled') : row.message;
        case 'turn_failed':
            if (row.message === 'Turn failed') {
                return t('timelineTurnFailed');
            }
            return isRecoveryFailureMessage(row.message)
                ? t('timelineRecoveryFailed')
                : row.message;
        case 'turn_blocked':
            return row.message === 'Turn blocked' ? t('timelineTurnBlocked') : row.message;
        default:
            return row.message;
    }
};

const permissionAuditMessage = (
    row: Extract<TimelineRow, { type: 'system-event' }>,
    t: TFunction<'threads'>,
): string => {
    const decision = detailString(row.details, 'decision');
    const eventKind = detailString(row.details, 'event_kind');

    if (eventKind === 'approval_requested') {
        return t('timelinePermissionApprovalRequested');
    }

    switch (decision) {
        case 'deny':
            return t('timelinePermissionDenied');
        case 'cancelled':
            return t('timelinePermissionCancelled');
        case 'expired':
            return t('timelinePermissionExpired');
        case 'allow':
        case 'allow_once':
        case 'allow_for_turn':
            return t('timelinePermissionApproved');
        default:
            return row.message;
    }
};

const colorFromLevel = (
    level: Extract<TimelineRow, { type: 'system-event' }>['level'],
    colors: {
        textMuted: string;
        warningText: string;
        dangerText: string;
    },
): string => {
    switch (level) {
        case 'warning':
            return colors.warningText;
        case 'error':
            return colors.dangerText;
        case 'info':
        default:
            return colors.textMuted;
    }
};

const styles = StyleSheet.create((theme) => ({
    container: {
        width: '100%',
        maxWidth: '100%',
        paddingVertical: theme.space(TIMELINE_TECHNICAL_ROW_VERTICAL_PADDING_UNITS),
        gap: theme.space(2),
    },
    header: {
        minHeight: theme.space(9),
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: theme.space(3),
        opacity: 0.75,
    },
    headerStatic: {
        minHeight: theme.space(9),
        alignItems: 'center',
        gap: theme.space(2),
        opacity: 0.75,
    },
    pressed: {
        opacity: 0.95,
    },
    messageWrap: {
        flex: 1,
        minWidth: 0,
        alignItems: 'center',
        gap: theme.space(2),
    },
    message: {
        flex: 1,
        minWidth: 0,
        color: theme.colors.text,
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
    },
    trailing: {
        maxWidth: '46%',
        alignItems: 'center',
        gap: theme.space(2),
        opacity: 0.8,
    },
    label: {
        flexShrink: 1,
        color: theme.colors.textMuted,
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
    },
    details: {
        gap: theme.space(2),
        paddingTop: theme.space(0.5),
    },
    sourceLink: {
        color: theme.colors.text,
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
        textDecorationLine: 'underline',
    },
    codeRow: {
        alignItems: 'center',
        gap: theme.space(2),
    },
    codeLabel: {
        color: theme.colors.textMuted,
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
    },
    codeValue: {
        color: theme.colors.text,
        fontFamily: 'Menlo',
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
    },
    detailsBlock: {
        borderRadius: theme.radius.lg,
        backgroundColor: theme.colors.surfaceMuted,
        paddingHorizontal: theme.space(2.5),
        paddingVertical: theme.space(2),
    },
    detailsText: {
        color: theme.colors.text,
        fontFamily: 'Menlo',
        fontSize: theme.fontSize.xs.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
    },
    capabilityRejections: {
        gap: theme.space(2),
    },
    capabilityRejectionRow: {
        gap: theme.space(1.25),
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: theme.radius.lg,
        paddingHorizontal: theme.space(2.5),
        paddingVertical: theme.space(2),
    },
    capabilityRejectionHeader: {
        alignItems: 'center',
        gap: theme.space(2),
    },
    capabilityLabel: {
        flex: 1,
        minWidth: 0,
        color: theme.colors.text,
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
        fontWeight: theme.fontWeight.extrabold.fontWeight,
    },
    capabilityKind: {
        color: theme.colors.warningText,
        borderRadius: theme.radius.lg,
        backgroundColor: theme.colors.warningSurface,
        paddingHorizontal: theme.space(1.5),
        paddingVertical: theme.space(0.5),
        fontSize: theme.fontSize['2xs'].fontSize,
        lineHeight: theme.fontSize['2xs'].lineHeight,
        fontWeight: theme.fontWeight.extrabold.fontWeight,
    },
    capabilityMessage: {
        color: theme.colors.textMuted,
        fontSize: theme.fontSize.xs.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
    },
}));

const prettyDetails = (value: unknown): string | null => {
    if (value === null || value === undefined) {
        return null;
    }

    const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2);

    const trimmed = text.trim();
    if (!trimmed || trimmed === 'null') {
        return null;
    }

    if (trimmed.length <= MAX_DETAILS_TEXT_LENGTH) {
        return trimmed;
    }

    return `${trimmed.slice(0, MAX_DETAILS_TEXT_LENGTH)}\n... [truncated]`;
};

const hasDetailString = (value: unknown, key: string): boolean => {
    return !!detailString(value, key);
};

const isRecoveryFailureMessage = (message: string): boolean => {
    return message.startsWith('recovery failed for item `');
};

const detailString = (value: unknown, key: string): string | null => {
    const field = asRecord(value)[key];
    return typeof field === 'string' && field.trim() ? field : null;
};

const workflowTime = (value: unknown, scale = 1): string | undefined => {
    if (typeof value !== 'number') return undefined;
    const date = new Date(value * scale);
    if (!Number.isFinite(date.getTime())) return undefined;
    return date.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        timeZoneName: 'short',
    });
};

const asRecord = (value: unknown): Record<string, unknown> => {
    return value && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {};
};
