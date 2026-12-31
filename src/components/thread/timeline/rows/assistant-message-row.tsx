import { OpenAppAction } from './open-app-action';
import { parseAppAction } from './app-action';
import { HtmlRow } from './html-row';
import { useEffect, useState } from 'react';
import { useViewabilityAmount } from '@legendapp/list/react-native';
import { rendererIntersects } from './html-document';
import { observeTurnStartupPresentation } from '@/services/telemetry/turn-startup';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { ChevronDown, ChevronUp, MessageCircle } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import type { TimelineRow } from '@/services/threads/conversation/timeline';
import { Box } from '@/components/primitives/box';
import { HStack } from '@/components/primitives/hstack';
import { Pressable } from '@/components/primitives/pressable';
import { Text } from '@/components/primitives/text';
import { VStack } from '@/components/primitives/vstack';
import Spinner from '@/components/feedback/spinner';

import { isStandaloneMedia } from '../timeline-media';
import { ArtifactMedia } from './generated-media-row';
import { MarkdownContent } from './markdown-content';
import { TimelineCopyButton } from './timeline-copy-button';
import {
    TIMELINE_AGENT_MESSAGE_VERTICAL_PADDING_UNITS,
    TIMELINE_AGENT_TASK_VERTICAL_PADDING_UNITS,
} from '../timeline-grouping';
import { timelineTextBottomMargin } from '../timeline-text-layout';

type AssistantMessageRowProps = {
    threadId: string;
    workspaceId?: string | null;
    row: Extract<TimelineRow, { type: 'assistant-message' }>;
    expanded: boolean;
    onToggle: () => void;
    onLongPress?: (row: Extract<TimelineRow, { type: 'assistant-message' }>) => void;
    onOpenLocalFile?: (href: string) => void;
};

export const AssistantMessageRow = ({
    row,
    workspaceId,
    threadId,
    expanded,
    onToggle,
    onLongPress,
    onOpenLocalFile,
}: AssistantMessageRowProps) => {
    const { theme } = useUnistyles();
    const { t } = useTranslation('threads');
    // LegendList owns one amount callback per container, shared by all response bodies.
    const [htmlViewable, setHtmlViewable] = useState(true);
    useViewabilityAmount((token) => setHtmlViewable(rendererIntersects(token.sizeVisible)));

    const media = [
        ...(row.generatedImages ?? []),
        ...(row.generatedVideos ?? []),
        ...(row.generatedAudio ?? []),
    ];
    const hasMedia = media.length > 0;
    const isMediaLabel = media.length === 1 && row.text === media[0]?.display_name;
    const action = !row.streaming && !row.taskTimeline ? parseAppAction(row.text) : null;
    const text = action?.body ?? row.text;
    const document = action ? null : row.markdown;
    const hasText =
        !isMediaLabel && (text.trim().length > 0 || (document?.nodes?.length ?? 0) > 0);
    useEffect(() => {
        if (hasText || hasMedia) observeTurnStartupPresentation(row.turnId, true);
    }, [hasText, hasMedia, row.turnId]);
    const htmlContent = (row.htmlPublications ?? []).map((publication) => (
        <HtmlRow
            key={`${publication.artifact.artifact_id}:${publication.artifact.version_id}`}
            publication={publication}
            responseThreadId={threadId}
            viewable={htmlViewable}
        />
    ));
    const hasContent = hasText || hasMedia || htmlContent.length > 0;
    const iconSize = theme.space(4);
    const activityColor = theme.colors.textMuted;
    const mediaRows = media.map((artifact) => (
        <ArtifactMedia
            key={JSON.stringify([threadId, artifact.artifact_id, artifact.version_id])}
            artifact={artifact}
            threadId={threadId}
            viewable={htmlViewable}
        />
    ));
    if (isStandaloneMedia(row)) {
        return (
            <Pressable
                accessible={false}
                delayLongPress={300}
                onLongPress={onLongPress ? () => onLongPress(row) : undefined}
                style={styles.mediaContainer}
            >
                {mediaRows}
            </Pressable>
        );
    }
    if (row.taskTimeline) {
        return (
            <VStack style={styles.taskContainer}>
                <Pressable
                    accessibilityRole="button"
                    delayLongPress={300}
                    onPress={onToggle}
                    onLongPress={onLongPress ? () => onLongPress(row) : undefined}
                    style={({ pressed }) => [styles.taskHeader, pressed && styles.pressed]}
                >
                    <HStack style={styles.taskTitleWrap}>
                        <MessageCircle size={iconSize} color={theme.colors.textMuted} />
                        <Text numberOfLines={1} style={styles.taskTitle}>
                            {t('timelineSubagentAnswered')}
                        </Text>
                    </HStack>
                    <HStack style={styles.taskMeta}>
                        {!!row.elapsedLabel && (
                            <Text numberOfLines={1} style={styles.taskElapsed}>
                                {row.elapsedLabel}
                            </Text>
                        )}
                        <TimelineCopyButton value={row.text} />
                        {expanded ? (
                            <ChevronUp size={iconSize} color={theme.colors.textMuted} />
                        ) : (
                            <ChevronDown size={iconSize} color={theme.colors.textMuted} />
                        )}
                    </HStack>
                </Pressable>
                {expanded && hasContent && (
                    <Box style={styles.taskBody}>
                        {htmlContent}
                        {mediaRows}
                        {hasText && (
                            <MarkdownContent
                                text={row.text}
                                document={row.markdown}
                                streaming={row.streaming}
                                onOpenLocalFile={onOpenLocalFile}
                            />
                        )}
                    </Box>
                )}
            </VStack>
        );
    }

    return (
        <Pressable
            delayLongPress={300}
            onLongPress={onLongPress ? () => onLongPress(row) : undefined}
            style={[styles.container, row.streaming && styles.streamingContainer]}
        >
            {htmlContent}
            {mediaRows}
            {hasText ? (
                <MarkdownContent
                    text={text}
                    document={document}
                    streaming={row.streaming}
                    onOpenLocalFile={onOpenLocalFile}
                />
            ) : row.streaming && !hasMedia ? (
                <Spinner color={activityColor} />
            ) : null}
            {action && action.workspace === workspaceId && (
                <OpenAppAction
                    key={JSON.stringify([threadId, row.itemId, workspaceId, action.app])}
                    workspace={action.workspace}
                    app={action.app}
                />
            )}
        </Pressable>
    );
};

const styles = StyleSheet.create((theme) => ({
    mediaContainer: {
        width: '100%',
        paddingVertical: theme.space(TIMELINE_AGENT_MESSAGE_VERTICAL_PADDING_UNITS),
    },
    container: {
        width: '100%',
        maxWidth: '100%',
        paddingVertical: theme.space(TIMELINE_AGENT_MESSAGE_VERTICAL_PADDING_UNITS),
        marginBottom: timelineTextBottomMargin(theme.fontSize.default),
        gap: theme.space(3),
    },
    streamingContainer: {
        opacity: 0.92,
    },
    streamingIndicator: {
        alignSelf: 'flex-start',
        marginTop: theme.space(2),
    },
    taskContainer: {
        width: '100%',
        maxWidth: '100%',
        paddingVertical: theme.space(TIMELINE_AGENT_TASK_VERTICAL_PADDING_UNITS),
        gap: theme.space(2),
    },
    taskHeader: {
        minHeight: theme.space(9),
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: theme.space(3),
        opacity: 0.68,
    },
    pressed: {
        opacity: 0.88,
    },
    taskTitleWrap: {
        flex: 1,
        minWidth: 0,
        alignItems: 'center',
        gap: theme.space(2),
    },
    taskTitle: {
        flex: 1,
        minWidth: 0,
        color: theme.colors.textMuted,
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
    },
    taskMeta: {
        alignItems: 'center',
        gap: theme.space(2),
    },
    taskElapsed: {
        color: theme.colors.textMuted,
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
    },
    taskBody: {
        paddingVertical: theme.space(0.5),
    },
}));
