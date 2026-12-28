import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { WorkflowDraftScope, workflowFormDraft } from './workflow-form-drafts';
import { useTranslation } from 'react-i18next';
import { Questionnaire, type Question } from '@/components/questionnaire';
import { StyleSheet } from 'react-native-unistyles';
import { dispatchApprovalAction, useApprovalAction } from '@/client/approval-actions';

import {
    pioneerClient,
    type PendingRequestAvailableAction,
    type PendingRequestDetailRow,
    type PendingRequestResolution,
    type PendingRequestUserInputQuestion,
} from '@/client';
import { Box } from '@/components/primitives/box';
import { HStack } from '@/components/primitives/hstack';
import { Input } from '@/components/primitives/input';
import { Pressable } from '@/components/primitives/pressable';
import { Text } from '@/components/primitives/text';
import { VStack } from '@/components/primitives/vstack';
import type { TimelinePendingRequest } from '@/services/threads/conversation/timeline';
import {
    pendingRequestActionLabel,
    pendingRequestActionVariant,
    pendingRequestQuestionInputSecurity,
} from '@/components/thread/pending-request-actions';

const isWorkflow = (request: TimelinePendingRequest['request']) =>
    request.origin.origin === 'cli_runtime' && request.origin.runtime_id === '__workflow__';

type WorkflowQuestion = Question & {
    actionHash?: string;
    action?: { toolId: string; arguments: unknown };
    resumeSchema?: { minLength?: number };
};
const actionText = (action: NonNullable<WorkflowQuestion['action']>) => {
    const args = action.arguments;
    if (
        action.toolId === 'apply_patch' &&
        args &&
        typeof args === 'object' &&
        'patch' in args &&
        typeof args.patch === 'string'
    ) {
        return args.patch;
    }
    return JSON.stringify(args, null, 2);
};
const workflowQuestions = (request: TimelinePendingRequest['request']): WorkflowQuestion[] => {
    if (request.payload.source !== 'cli_runtime') return [];
    const data = request.payload.request.payload as { questions?: WorkflowQuestion[] } | null;
    if (!Array.isArray(data?.questions)) return [];
    return data.questions.filter(
        (q) => q && typeof q.id === 'string' && typeof q.question === 'string',
    );
};

type PendingRequestCardProps = {
    threadId: string;
    entry: TimelinePendingRequest;
    canRespond: boolean;
};

export const PendingRequestCard = ({ entry, canRespond, threadId }: PendingRequestCardProps) => {
    const action = useApprovalAction(threadId, entry.request.request_id);
    const requestGeneration = action?.request_generation ?? null;
    const scope = useContext(WorkflowDraftScope);
    const request = action?.request ?? entry.request;
    useEffect(() => {
        if (action?.request && (!canRespond || !action.can_respond)) {
            workflowFormDraft(scope, threadId, request, [])?.clear();
        }
    }, [action, canRespond, scope, threadId, request]);
    const permitted = canRespond && action?.can_respond === true && requestGeneration != null;
    // Sibling arrivals update the generation of the same workflow card.
    // Request replacement and loss of access still discard all drafts.
    const formKey = JSON.stringify([
        threadId,
        request.request_id,
        isWorkflow(request) ? scope : requestGeneration,
        permitted,
    ]);
    return (
        <PendingRequestContent
            key={formKey}
            threadId={threadId}
            request={request}
            action={action}
            permitted={permitted}
        />
    );
};

type PendingRequestContentProps = {
    threadId: string;
    request: TimelinePendingRequest['request'];
    action: ReturnType<typeof useApprovalAction>;
    permitted: boolean;
};

const PendingRequestContent = ({
    threadId,
    request,
    action,
    permitted,
}: PendingRequestContentProps) => {
    const requestGeneration = action?.request_generation ?? null;
    const { t } = useTranslation('threads', { keyPrefix: 'questionnaire' });
    const scope = useContext(WorkflowDraftScope);
    const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
    const [fallbackAnswer, setFallbackAnswer] = useState('');
    const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({});
    const [dispatchError, setDispatchError] = useState(0);
    const submitting = action?.state.kind === 'pending';
    const error = action?.state.kind === 'failed' ? action.state.message : null;

    const presentation = useMemo(
        () => pioneerClient.pendingRequestPresentation({ request }).presentation,
        [request],
    );
    const title = presentation.title.trim() || 'Approval request';
    const message = presentation.message?.trim() || null;
    const details = presentation.details;
    const questions = presentation.user_input_questions;
    const userInput = presentation.actions.some((action) => action.kind === 'answer');
    const canSubmitAnswer =
        !submitting && (questions.length > 0 || fallbackAnswer.trim().length > 0);

    const respond = useCallback(
        (resolution: PendingRequestResolution) => {
            if (!permitted || submitting || requestGeneration == null) return;
            try {
                const result = dispatchApprovalAction({
                    kind: 'respond',
                    thread_id: threadId,
                    request_id: request.request_id,
                    request_generation: requestGeneration,
                    resolution,
                });
                if (result.outcome === 'rejected' || result.outcome === 'stale') {
                    setDispatchError((id) => id - 1);
                } else {
                    setDispatchError(0);
                }
            } catch {
                // A transport exception may include request data. Never render or log it.
                setDispatchError((id) => id - 1);
            }
        },
        [permitted, submitting, threadId, request.request_id, requestGeneration],
    );

    const answerQuestion = useCallback((id: string, value: string | string[]) => {
        setAnswers((current) => ({ ...current, [id]: value }));
    }, []);

    const submitAnswer = useCallback(() => {
        if (questions.length > 0) {
            const responseAnswers = questions.reduce<Record<string, string | string[]>>(
                (acc, question) => {
                    const selected = answers[question.id];
                    const custom = customAnswers[question.id]?.trim();
                    acc[question.id] = question.multiple
                        ? [
                              ...(Array.isArray(selected) ? selected : []),
                              ...(question.allow_custom !== false && custom ? [custom] : []),
                          ]
                        : (selected ?? '');
                    return acc;
                },
                {},
            );

            void respond({
                resolution: 'answered',
                response: { answers: responseAnswers },
            });
            return;
        }

        void respond({ resolution: 'answered', response: fallbackAnswer });
    }, [answers, customAnswers, fallbackAnswer, questions, respond]);

    const native = request.origin.origin === 'native_permission_gate';
    const failure = dispatchError || (action?.state.kind === 'failed' ? action.generation : null);
    if (isWorkflow(request)) {
        const fields = workflowQuestions(request).map((q) => ({
            ...q,
            required: (q.resumeSchema?.minLength ?? 0) > 0,
            description: q.action
                ? [q.description, q.action.toolId, actionText(q.action)].filter(Boolean).join('\n')
                : q.description,
            options:
                q.control === 'approval'
                    ? [
                          { id: 'approve', label: t('allow_once') },
                          { id: 'decline', label: t('deny') },
                      ]
                    : q.options?.map(({ label }, i) => ({ id: String(i), label })),
        }));
        const store = permitted ? workflowFormDraft(scope, threadId, request, fields) : undefined;
        const send = (id: string, reply: Record<string, unknown>) =>
            respond({ resolution: 'answered', response: { suspensionId: id, ...reply } });
        return (
            <Questionnaire
                kind="questions"
                key={store?.key}
                draftStore={store}
                fields={fields}
                busy={submitting}
                disabled={!permitted}
                failure={failure}
                onDecline={({ id }) => send(id, { decision: 'decline' })}
                onSend={({ id, control }, value) => {
                    if (control === 'approval') {
                        send(id, {
                            decision: value,
                            actionHash: fields.find((q) => q.id === id)?.actionHash,
                        });
                    } else if (control === 'select') {
                        send(id, { decision: 'choose', optionIndex: Number(value) });
                    } else {
                        send(id, { decision: 'answer', text: value });
                    }
                }}
            />
        );
    }
    if (native && request.kind === 'user_input') {
        return (
            <Questionnaire
                kind="secret"
                fields={questions}
                busy={submitting}
                disabled={!permitted}
                failure={failure}
                onCancel={() => respond({ resolution: 'deny' })}
                onSave={(values) => respond({ resolution: 'save_secrets', values })}
            />
        );
    }
    if (
        native ||
        request.kind === 'command_approval' ||
        request.kind === 'file_change_approval' ||
        request.kind === 'permission_approval'
    ) {
        const labels = {
            allow: t('allow_once'),
            allow_for_session: t('allow_session'),
            allow_for_turn: t('allow_turn'),
            deny: t('deny'),
            cancel_turn: t('cancel_turn'),
        };
        const options = presentation.actions
            .flatMap(({ kind, resolution }) =>
                kind !== 'answer' && resolution
                    ? [{ id: kind, label: labels[kind], resolution }]
                    : [],
            )
            .reverse();
        return (
            <Questionnaire
                kind="decision"
                question={/[?？]$/.test(title) ? title : t('permission', { action: title })}
                description={[message, ...details.map(({ label, value }) => label + ': ' + value)]
                    .filter(Boolean)
                    .join('\n')}
                options={options}
                busy={submitting}
                disabled={!permitted}
                failure={failure}
                onSubmit={(id) => {
                    const option = options.find((option) => option.id === id);
                    if (option) respond(option.resolution);
                }}
            />
        );
    }

    return (
        <VStack style={styles.card}>
            <VStack style={styles.heading}>
                <Text numberOfLines={1} style={styles.eyebrow}>
                    {presentation.origin_label}
                </Text>
                <Text numberOfLines={2} style={styles.title}>
                    {title}
                </Text>
            </VStack>

            {message ? <Text style={styles.message}>{message}</Text> : null}
            {details.map((detail) => (
                <RequestDetailRow key={detail.label} detail={detail} />
            ))}
            {userInput ? (
                <UserInputFields
                    fallbackAnswer={fallbackAnswer}
                    questions={questions}
                    submitting={submitting}
                    values={answers}
                    onAnswer={answerQuestion}
                    customValues={customAnswers}
                    onCustomAnswer={(id, value) =>
                        setCustomAnswers((current) => ({ ...current, [id]: value }))
                    }
                    onFallbackAnswer={setFallbackAnswer}
                />
            ) : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {permitted ? (
                <RequestActions
                    actions={presentation.actions}
                    submitting={submitting}
                    canSubmitAnswer={canSubmitAnswer}
                    onRespond={(resolution) => void respond(resolution)}
                    onSubmitAnswer={submitAnswer}
                />
            ) : null}
        </VStack>
    );
};

const RequestDetailRow = ({ detail }: { detail: PendingRequestDetailRow }) => (
    <VStack style={styles.detailRow}>
        <Text style={styles.detailLabel}>{detail.label}</Text>
        <Box style={styles.detailValueWrap}>
            <Text
                selectable
                style={[styles.detailValue, detail.monospace ? styles.detailValueMonospace : null]}
            >
                {detail.value}
            </Text>
        </Box>
    </VStack>
);

const UserInputFields = ({
    fallbackAnswer,
    questions,
    submitting,
    values,
    onAnswer,
    onFallbackAnswer,
    customValues,
    onCustomAnswer,
}: {
    customValues: Record<string, string>;
    onCustomAnswer: (id: string, value: string) => void;
    fallbackAnswer: string;
    questions: PendingRequestUserInputQuestion[];
    submitting: boolean;
    values: Record<string, string | string[]>;
    onAnswer: (id: string, value: string | string[]) => void;
    onFallbackAnswer: (value: string) => void;
}) => {
    if (questions.length === 0) {
        return (
            <Input
                value={fallbackAnswer}
                editable={!submitting}
                placeholder="Answer"
                onChangeText={onFallbackAnswer}
                style={styles.answerInput}
            />
        );
    }

    return (
        <VStack style={styles.questions}>
            {questions.map((question) => (
                <VStack key={question.id} style={styles.question}>
                    <Text style={styles.detailLabel}>{question.header ?? question.question}</Text>
                    <Text style={styles.message}>{question.question}</Text>
                    {question.options.length > 0 ? (
                        <HStack style={styles.optionRow}>
                            {question.options.map((option) => (
                                <ActionButton
                                    key={option.label}
                                    label={option.label}
                                    disabled={submitting}
                                    onPress={() => {
                                        const value = values[question.id];
                                        const selected = Array.isArray(value) ? value : [];
                                        onAnswer(
                                            question.id,
                                            question.multiple
                                                ? selected.includes(option.label)
                                                    ? selected.filter(
                                                          (label) => label !== option.label,
                                                      )
                                                    : [...selected, option.label]
                                                : option.label,
                                        );
                                    }}
                                    variant={
                                        (
                                            Array.isArray(values[question.id])
                                                ? (values[question.id] as string[]).includes(
                                                      option.label,
                                                  )
                                                : values[question.id] === option.label
                                        )
                                            ? 'primary'
                                            : 'secondary'
                                    }
                                />
                            ))}
                        </HStack>
                    ) : null}
                    {question.allow_custom !== false ? (
                        <Input
                            value={
                                question.multiple
                                    ? (customValues[question.id] ?? '')
                                    : ((values[question.id] as string | undefined) ?? '')
                            }
                            editable={!submitting}
                            placeholder="Answer"
                            onChangeText={(value) =>
                                question.multiple
                                    ? onCustomAnswer(question.id, value)
                                    : onAnswer(question.id, value)
                            }
                            style={styles.answerInput}
                            {...pendingRequestQuestionInputSecurity(question)}
                        />
                    ) : null}
                    {question.is_secret ? (
                        <Text style={styles.secretNote}>
                            This answer will be sent only to the active CLI runtime.
                        </Text>
                    ) : null}
                </VStack>
            ))}
        </VStack>
    );
};

const RequestActions = ({
    actions,
    canSubmitAnswer,
    submitting,
    onRespond,
    onSubmitAnswer,
}: {
    actions: PendingRequestAvailableAction[];
    canSubmitAnswer: boolean;
    submitting: boolean;
    onRespond: (resolution: PendingRequestResolution) => void;
    onSubmitAnswer: () => void;
}) => (
    <HStack style={styles.actionRow}>
        {actions.map((action) => (
            <ActionButton
                key={action.kind}
                label={pendingRequestActionLabel(action)}
                disabled={
                    action.kind === 'answer'
                        ? !canSubmitAnswer
                        : submitting || action.resolution == null
                }
                onPress={() => {
                    if (action.kind === 'answer') {
                        onSubmitAnswer();
                        return;
                    }
                    if (action.resolution) {
                        onRespond(action.resolution);
                    }
                }}
                variant={pendingRequestActionVariant(action)}
            />
        ))}
    </HStack>
);

const ActionButton = ({
    disabled,
    label,
    onPress,
    variant,
}: {
    disabled: boolean;
    label: string;
    onPress: () => void;
    variant: 'danger' | 'primary' | 'secondary';
}) => (
    <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
            styles.actionButton,
            variant === 'primary' ? styles.actionButtonPrimary : null,
            variant === 'danger' ? styles.actionButtonDanger : null,
            disabled ? styles.actionButtonDisabled : null,
            pressed && !disabled ? styles.actionButtonPressed : null,
        ]}
    >
        <Text
            numberOfLines={1}
            style={[styles.actionButtonText, variant === 'primary' ? styles.primaryText : null]}
        >
            {label}
        </Text>
    </Pressable>
);

const styles = StyleSheet.create((theme) => ({
    card: {
        gap: theme.space(2),
        borderRadius: theme.radius['2xl'],
        borderWidth: 1,
        borderColor: theme.colors.warningBorder,
        backgroundColor: theme.colors.warningSurface,
        padding: theme.space(3),
    },
    heading: {
        minWidth: 0,
        gap: theme.space(0.5),
    },
    eyebrow: {
        color: theme.colors.textMuted,
        fontSize: theme.fontSize.xs.fontSize,
        lineHeight: theme.fontSize.xs.lineHeight,
        fontWeight: theme.fontWeight.medium.fontWeight,
        textTransform: 'uppercase',
    },
    title: {
        color: theme.colors.typography,
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
        fontWeight: theme.fontWeight.semibold.fontWeight,
    },
    message: {
        color: theme.colors.typography,
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
    },
    detailRow: {
        gap: theme.space(1),
    },
    detailLabel: {
        color: theme.colors.textMuted,
        fontSize: theme.fontSize.xs.fontSize,
        lineHeight: theme.fontSize.xs.lineHeight,
        fontWeight: theme.fontWeight.semibold.fontWeight,
    },
    detailValueWrap: {
        borderRadius: theme.radius.lg,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceMuted,
        paddingHorizontal: theme.space(2.5),
        paddingVertical: theme.space(2),
    },
    detailValue: {
        color: theme.colors.typography,
        fontSize: theme.fontSize.xs.fontSize,
        lineHeight: theme.fontSize.xs.lineHeight,
    },
    detailValueMonospace: {
        fontFamily: 'Menlo',
    },
    questions: {
        gap: theme.space(3),
    },
    question: {
        gap: theme.space(1.5),
    },
    optionRow: {
        flexWrap: 'wrap',
        gap: theme.space(1),
    },
    answerInput: {
        minHeight: theme.space(9),
        borderRadius: theme.radius.lg,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.background,
        color: theme.colors.typography,
        fontSize: theme.fontSize.sm.fontSize,
        paddingHorizontal: theme.space(3),
        paddingVertical: theme.space(2),
    },
    secretNote: {
        color: theme.colors.textMuted,
        fontSize: theme.fontSize.xs.fontSize,
        lineHeight: theme.fontSize.xs.lineHeight,
    },
    actionRow: {
        justifyContent: 'flex-end',
        flexWrap: 'wrap',
        gap: theme.space(1.5),
    },
    actionButton: {
        minHeight: theme.space(8),
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: theme.radius.full,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.background,
        paddingHorizontal: theme.space(3),
    },
    actionButtonPrimary: {
        borderColor: theme.colors.foreground,
        backgroundColor: theme.colors.foreground,
    },
    actionButtonDanger: {
        borderColor: theme.colors.dangerBorder,
        backgroundColor: theme.colors.dangerSurface,
    },
    actionButtonDisabled: {
        opacity: 0.45,
    },
    actionButtonPressed: {
        opacity: 0.8,
    },
    actionButtonText: {
        color: theme.colors.typography,
        fontSize: theme.fontSize.xs.fontSize,
        lineHeight: theme.fontSize.xs.lineHeight,
        fontWeight: theme.fontWeight.semibold.fontWeight,
    },
    primaryText: {
        color: theme.colors.background,
    },
    error: {
        color: theme.colors.dangerText,
        fontSize: theme.fontSize.xs.fontSize,
        lineHeight: theme.fontSize.xs.lineHeight,
        fontWeight: theme.fontWeight.medium.fontWeight,
    },
}));
