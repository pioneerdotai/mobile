import { useCallback, useMemo, useState } from 'react';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Check as CheckIcon, ChevronRight } from 'lucide-react-native';

import type { ProviderModelInfo, ReasoningEffortRow } from '@/client';
import Spinner from '@/components/feedback/spinner';
import { Box } from '@/components/primitives/box';
import { HStack } from '@/components/primitives/hstack';
import { Input } from '@/components/primitives/input';
import { Pressable } from '@/components/primitives/pressable';
import { ScrollView } from '@/components/primitives/scrollview';
import { Text } from '@/components/primitives/text';
import { VStack } from '@/components/primitives/vstack';
import {
    filterModelRows,
    filterSelectorOptions,
    modelRowDisplayName,
    modelRowSecondaryText,
    type ModelSelectorProvider,
} from '@/services/providers/model-selector';
import {
    dispatchComposerModelPicker,
    useComposerModelPicker,
} from '@/client/composer-model-picker';
import { useWorkspaceStore } from '@/stores/workspace';
import { stableOutlineWidth } from '@/helpers/styles';
import { cliRuntimeMcpReadinessTranslationKey } from '@/services/providers/cli-runtime';

const EMPTY_EFFORT_ROWS: ReasoningEffortRow[] = [];

type ReasoningEffortOption = {
    effort: string | null;
    label: string;
    selected: boolean;
};

const selectedLabel = (value: string | null, fallback: string): string => {
    return value?.trim() || fallback;
};

const goBackToModelSelector = () => {
    if (router.canGoBack()) {
        router.back();
    } else {
        router.replace({ pathname: '/model-selector' });
    }
};

type SelectorOption = { id: string; label: string };
const optionKeyExtractor = (option: SelectorOption): string => option.id;

const modelKeyExtractor = (model: ProviderModelInfo): string => model.id;

const MODEL_SELECTOR_REASONING_EFFORT_ROUTE = '/model-selector/reasoning-effort' as Parameters<
    typeof router.push
>[0];

const reasoningEffortKeyExtractor = (row: ReasoningEffortOption): string =>
    row.effort ?? '__default__';

const reasoningEffortOptionFromRow = (row: ReasoningEffortRow): ReasoningEffortOption => ({
    effort: row.effort,
    label: row.label,
    selected: row.selected,
});

export const ModelSelectorHomeScreen = () => {
    const { t } = useTranslation('threads');

    const input = useComposerModelPicker();
    const selectedProviderReady = input?.selected_provider_ready ?? false;
    const presentedProvider = selectedProviderReady
        ? (input?.selector.selected_provider ?? null)
        : null;
    const presentedModel = selectedProviderReady ? (input?.selector.selected_model ?? null) : null;
    const selectedProviderDisplayName =
        input?.provider_rows.find((row) => row.id === presentedProvider)?.label ?? null;
    const selectedProviderDisplayNameLoading = input?.providers_request.state.kind === 'loading';
    const selectedModelDisplayName =
        input?.selector.models.find((row) => row.id === presentedModel)?.name ?? presentedModel;
    const selectedModelDisplayNameLoading = input?.models_request.state.kind === 'loading';
    const defaultComposerSelectionLoading = !input;
    const reasoningRows = input?.reasoning_rows ?? [];
    const selectedReasoningEffortRow = reasoningRows.find((row) => row.selected) ?? null;
    const selectedReasoningEffortLabel =
        selectedReasoningEffortRow?.label ??
        input?.selected_reasoning_effort ??
        t('modelSelectorReasoningDefault');
    const showReasoningEffortRow =
        reasoningRows.length > 0 || input?.default_reasoning_only === true;

    return (
        <ScreenScroll>
            <SelectorCard>
                <SelectorRow
                    label={t('modelSelectorProviderLabel')}
                    value={selectedLabel(
                        selectedProviderDisplayName,
                        t('modelSelectorSelectProvider'),
                    )}
                    loading={selectedProviderDisplayNameLoading}
                    selected={Boolean(presentedProvider)}
                    onPress={() => router.push({ pathname: '/model-selector/provider' })}
                />
                <Box style={styles.separator} />
                <SelectorRow
                    label={t('modelSelectorModelLabel')}
                    value={selectedLabel(selectedModelDisplayName, t('modelSelectorSelectModel'))}
                    loading={
                        selectedModelDisplayNameLoading ||
                        (!presentedModel && defaultComposerSelectionLoading)
                    }
                    selected={Boolean(presentedModel)}
                    onPress={() => router.push({ pathname: '/model-selector/model' })}
                />
                {(input?.service_rows?.length ?? 0) > 0 ? (
                    <>
                        <Box style={styles.separator} />
                        <Text>{t('modelSelectorServiceLabel')}</Text>
                        {input?.selected_service_mode != null &&
                        !input.service_rows?.some((row) => row.selected && row.available) ? (
                            <Text>{t('modelSelectorServiceInvalid')}</Text>
                        ) : null}
                        {input?.service_rows?.map((row) => (
                            <Pressable
                                key={row.id}
                                accessibilityRole="radio"
                                accessibilityState={{
                                    checked: row.selected,
                                    disabled: !row.available,
                                }}
                                disabled={!row.available}
                                onPress={() =>
                                    dispatchComposerModelPicker({
                                        kind: 'select_service_mode',
                                        identity: input.identity,
                                        id: row.id,
                                    })
                                }
                            >
                                <HStack style={styles.listRow}>
                                    <Text style={styles.listRowTitle}>
                                        {row.id === 'standard'
                                            ? t('modelSelectorServiceStandard')
                                            : row.label}
                                    </Text>
                                    {row.selected ? <CheckIcon /> : null}
                                </HStack>
                            </Pressable>
                        ))}
                    </>
                ) : null}
                {(input?.context_rows?.length ?? 0) > 0 ? (
                    <>
                        <Box style={styles.separator} />
                        <Text>{t('modelSelectorContextLabel')}</Text>
                        {input?.selected_context_window != null &&
                        !input.context_rows?.some((row) => row.selected) ? (
                            <Text>{t('modelSelectorContextInvalid')}</Text>
                        ) : null}
                        {input?.context_rows?.map((row) => (
                            <Pressable
                                key={row.window == null ? 'auto' : String(row.window)}
                                accessibilityRole="radio"
                                accessibilityState={{ checked: row.selected }}
                                onPress={() =>
                                    dispatchComposerModelPicker({
                                        kind: 'select_context_window',
                                        identity: input.identity,
                                        window: row.window ?? null,
                                    })
                                }
                            >
                                <HStack style={styles.listRow}>
                                    <Text style={styles.listRowTitle}>
                                        {row.window == null
                                            ? t('modelSelectorContextAuto', { tokens: row.tokens })
                                            : t('modelSelectorContextUpTo', { tokens: row.tokens })}
                                    </Text>
                                    {row.selected ? <CheckIcon /> : null}
                                </HStack>
                            </Pressable>
                        ))}
                    </>
                ) : null}
                {showReasoningEffortRow ? (
                    <>
                        <Box style={styles.separator} />
                        <SelectorRow
                            label={t('modelSelectorReasoningLabel')}
                            value={selectedReasoningEffortLabel}
                            selected={Boolean(selectedReasoningEffortRow)}
                            onPress={() => router.push(MODEL_SELECTOR_REASONING_EFFORT_ROUTE)}
                        />
                    </>
                ) : null}
            </SelectorCard>
        </ScreenScroll>
    );
};

export const ModelSelectorProviderScreen = () => {
    const { t } = useTranslation('threads');

    const activeWorkspaceId = useWorkspaceStore((state) => state.activeWorkspaceId);
    const input = useComposerModelPicker();
    const composerSelectedProvider = input?.selector.selected_provider;
    const providers = useMemo<ModelSelectorProvider[]>(
        () =>
            (input?.provider_rows ?? []).map((row) => ({
                id: row.id,
                label: row.label,
                kind: row.cli_runtime ? 'cliRuntime' : 'api',
                capabilityTarget: row.capability_target,
                mcpReadinessReason: row.mcp_readiness_reason ?? null,
            })),
        [input?.provider_rows],
    );
    const state = {
        loading: !input || input.providers_request.state.kind === 'loading',
        error: !activeWorkspaceId
            ? t('modelSelectorNoWorkspace')
            : input?.providers_request.state.kind === 'failed' && providers.length === 0
              ? t('modelSelectorProvidersFailed')
              : null,
    };
    const selectProvider = useCallback(
        (provider: string) => {
            if (!input) return;
            dispatchComposerModelPicker({
                kind: 'select_provider',
                identity: input.identity,
                provider,
            });
            goBackToModelSelector();
        },
        [input],
    );

    return (
        <SearchableOptionList
            options={providers}
            selected={composerSelectedProvider}
            onSelect={selectProvider}
            loading={state.loading}
            loadingLabel={t('modelSelectorLoadingProviders')}
            error={state.error}
            emptyLabel={t('modelSelectorNoProviders')}
            placeholder={t('modelSelectorSearchProviders')}
        />
    );
};

export const SearchableOptionList = ({
    options,
    selected,
    onSelect,
    placeholder,
    emptyLabel,
    loading = false,
    loadingLabel = '',
    error = null,
}: {
    options: SelectorOption[];
    selected?: string | null;
    onSelect: (id: string) => void;
    placeholder: string;
    emptyLabel: string;
    loading?: boolean;
    loadingLabel?: string;
    error?: string | null;
}) => {
    const [query, setQuery] = useState('');
    const rows = useMemo(() => filterSelectorOptions(options, query), [options, query]);
    const renderOption = useCallback<ListRenderItem<SelectorOption>>(
        ({ item, index }) => (
            <Box
                style={[
                    styles.listRowCard,
                    index === 0 ? styles.listRowCardFirst : null,
                    index === rows.length - 1 ? styles.listRowCardLast : null,
                ]}
            >
                <SelectorOptionRow
                    label={item.label}
                    selected={selected === item.id}
                    onPress={() => onSelect(item.id)}
                />
                {index < rows.length - 1 ? <Box style={styles.listRowSeparator} /> : null}
            </Box>
        ),
        [selected, rows.length, onSelect],
    );

    return (
        <FlashList
            alwaysBounceVertical={false}
            contentContainerStyle={styles.listContent}
            data={rows}
            keyExtractor={optionKeyExtractor}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
                <ListState
                    loading={loading}
                    loadingLabel={loadingLabel}
                    error={error}
                    empty={!loading && !error && rows.length === 0}
                    emptyLabel={emptyLabel}
                />
            }
            ListHeaderComponent={
                <ListHeader>
                    <SearchInput value={query} placeholder={placeholder} onChangeText={setQuery} />
                </ListHeader>
            }
            maintainVisibleContentPosition={{
                disabled: true,
            }}
            renderItem={renderOption}
            showsVerticalScrollIndicator={false}
            style={styles.screen}
        />
    );
};

export const ModelSelectorModelScreen = () => {
    const { t } = useTranslation('threads');
    const activeWorkspaceId = useWorkspaceStore((state) => state.activeWorkspaceId);
    const input = useComposerModelPicker();
    const composerSelectedProvider = input?.selector.selected_provider;
    const composerSelectedModel = input?.selector.selected_model;
    const [query, setQuery] = useState('');
    const state = {
        loading: !input || input.models_request.state.kind === 'loading',
        error: !activeWorkspaceId
            ? t('modelSelectorNoWorkspace')
            : input?.models_request.state.kind === 'failed'
              ? t('modelSelectorModelsFailed')
              : null,
    };
    const rows = useMemo(
        () => filterModelRows(input?.selector.models ?? [], query),
        [input?.selector.models, query],
    );
    const selectModel = useCallback(
        (model: ProviderModelInfo) => {
            if (!input) return;
            dispatchComposerModelPicker({
                kind: 'select_model',
                identity: input.identity,
                model: model.id,
            });
            goBackToModelSelector();
        },
        [input],
    );

    const renderModel = useCallback<ListRenderItem<ProviderModelInfo>>(
        ({ item, index }) => (
            <Box
                style={[
                    styles.listRowCard,
                    index === 0 ? styles.listRowCardFirst : null,
                    index === rows.length - 1 ? styles.listRowCardLast : null,
                ]}
            >
                <ModelRow
                    model={item}
                    mediaMode={
                        input?.purpose === 'image' ||
                        input?.purpose === 'video' ||
                        input?.purpose === 'speech'
                    }
                    selected={composerSelectedModel === item.id}
                    onPress={() => selectModel(item)}
                />
                {index < rows.length - 1 ? <Box style={styles.listRowSeparator} /> : null}
            </Box>
        ),
        [composerSelectedModel, input?.purpose, rows.length, selectModel],
    );

    return (
        <FlashList
            alwaysBounceVertical={false}
            contentContainerStyle={styles.listContent}
            data={rows}
            keyExtractor={modelKeyExtractor}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
                <ListState
                    loading={state.loading}
                    loadingLabel={t('modelSelectorLoadingModels')}
                    error={state.error}
                    empty={
                        !composerSelectedProvider ||
                        (!state.loading && !state.error && rows.length === 0)
                    }
                    emptyLabel={
                        !composerSelectedProvider
                            ? t('modelSelectorProviderRequired')
                            : input?.purpose === 'speech' && !query.trim()
                              ? t('modelSelectorNoSpeechModels')
                              : input?.purpose === 'video' && !query.trim()
                                ? t('modelSelectorNoVideoModels')
                                : input?.purpose === 'image' && !query.trim()
                                  ? t('modelSelectorNoImageModels')
                                  : t('modelSelectorNoModels')
                    }
                />
            }
            ListHeaderComponent={
                <ListHeader>
                    <SearchInput
                        value={query}
                        placeholder={t('modelSelectorSearchModels')}
                        onChangeText={setQuery}
                    />
                </ListHeader>
            }
            maintainVisibleContentPosition={{
                disabled: true,
            }}
            renderItem={renderModel}
            showsVerticalScrollIndicator={false}
            style={styles.screen}
        />
    );
};

export const ModelSelectorReasoningEffortScreen = () => {
    const { t } = useTranslation('threads');
    const input = useComposerModelPicker();
    const composerSelectedProvider = input?.selector.selected_provider;
    const composerSelectedModel = input?.selector.selected_model;
    const selectedModelLoading = !input || input.models_request.state.kind === 'loading';
    const selectedModelError = input?.models_request.state.kind === 'failed';
    const effortRows = input?.reasoning_rows ?? EMPTY_EFFORT_ROWS;
    const rows = useMemo<ReasoningEffortOption[]>(() => {
        if (effortRows.length === 0 && !input?.default_reasoning_only) {
            return [];
        }

        return [
            {
                effort: null,
                label: t('modelSelectorReasoningDefault'),
                selected: input?.selected_reasoning_effort == null,
            },
            ...effortRows.map(reasoningEffortOptionFromRow),
        ];
    }, [effortRows, input?.default_reasoning_only, input?.selected_reasoning_effort, t]);

    const selectEffort = useCallback(
        (row: ReasoningEffortOption) => {
            if (!input) return;
            dispatchComposerModelPicker({
                kind: 'select_reasoning_effort',
                identity: input.identity,
                effort: row.effort,
            });
            goBackToModelSelector();
        },
        [input],
    );

    const renderReasoningEffort = useCallback<ListRenderItem<ReasoningEffortOption>>(
        ({ item, index }) => (
            <Box
                style={[
                    styles.listRowCard,
                    index === 0 ? styles.listRowCardFirst : null,
                    index === rows.length - 1 ? styles.listRowCardLast : null,
                ]}
            >
                <ReasoningEffortOptionRow
                    row={item}
                    selected={item.selected}
                    onPress={() => selectEffort(item)}
                />
                {index < rows.length - 1 ? <Box style={styles.listRowSeparator} /> : null}
            </Box>
        ),
        [rows.length, selectEffort],
    );

    const missingModel = !composerSelectedProvider || !composerSelectedModel;

    return (
        <FlashList
            alwaysBounceVertical={false}
            contentContainerStyle={styles.listContent}
            data={rows}
            keyExtractor={reasoningEffortKeyExtractor}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
                <ListState
                    loading={!missingModel && selectedModelLoading}
                    loadingLabel={t('modelSelectorLoadingReasoning')}
                    error={selectedModelError ? t('modelSelectorModelsFailed') : null}
                    empty={missingModel || (!selectedModelLoading && !selectedModelError)}
                    emptyLabel={
                        missingModel
                            ? t('modelSelectorReasoningModelRequired')
                            : t('modelSelectorNoReasoningEfforts')
                    }
                />
            }
            maintainVisibleContentPosition={{
                disabled: true,
            }}
            renderItem={renderReasoningEffort}
            showsVerticalScrollIndicator={false}
            style={styles.screen}
        />
    );
};

export const SelectorCard = ({ children }: { children: ReactNode }) => (
    <VStack style={styles.card}>{children}</VStack>
);

export const ScreenScroll = ({ children }: { children: ReactNode }) => {
    return (
        <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
            {children}
        </ScrollView>
    );
};

const ListHeader = ({ children }: { children: ReactNode }) => {
    return <VStack style={styles.listHeader}>{children}</VStack>;
};

type SelectorRowProps = {
    disabled?: boolean;
    label: string;
    value: string;
    loading?: boolean;
    selected: boolean;
    onPress: () => void;
};

export const SelectorRow = ({
    disabled,
    label,
    value,
    loading = false,
    selected,
    onPress,
}: SelectorRowProps) => {
    const { theme } = useUnistyles();

    return (
        <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}>
            <HStack style={styles.selectorRow}>
                <Text style={styles.selectorLabel}>{label}</Text>
                <HStack style={styles.selectorValueWrap}>
                    {loading ? (
                        <Spinner size={theme.space(4)} color={theme.colors.textMuted} />
                    ) : (
                        <Text
                            numberOfLines={1}
                            style={[styles.selectorValue, selected ? null : styles.placeholderText]}
                        >
                            {value}
                        </Text>
                    )}
                    <ChevronRight size={theme.space(4.5)} color={theme.colors.typography} />
                </HStack>
            </HStack>
        </Pressable>
    );
};

const SearchInput = ({
    value,
    placeholder,
    onChangeText,
}: {
    value: string;
    placeholder: string;
    onChangeText: (value: string) => void;
}) => {
    const { theme } = useUnistyles();

    return (
        <Input
            value={value}
            placeholder={placeholder}
            placeholderTextColor={theme.colors.textMuted}
            onChangeText={onChangeText}
            autoCorrect={false}
            autoCapitalize="none"
            style={styles.searchInput}
        />
    );
};

const ListState = ({
    loading,
    loadingLabel,
    error,
    empty,
    emptyLabel,
}: {
    loading: boolean;
    loadingLabel: string;
    error: string | null;
    empty: boolean;
    emptyLabel: string;
}) => {
    const { theme } = useUnistyles();

    if (loading) {
        return (
            <HStack style={styles.listState}>
                <Spinner size={theme.space(4)} color={theme.colors.typography} />
                <Text style={styles.listStateText}>{loadingLabel}</Text>
            </HStack>
        );
    }

    if (error) {
        return <Text style={styles.errorText}>{error}</Text>;
    }

    if (empty) {
        return <Text style={styles.listStateText}>{emptyLabel}</Text>;
    }

    return null;
};

const SelectorOptionRow = ({
    label,
    selected,
    onPress,
}: {
    label: string;
    selected: boolean;
    onPress: () => void;
}) => {
    return (
        <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}>
            <HStack style={styles.listRow}>
                <VStack style={styles.modelLabelWrap}>
                    <Text numberOfLines={1} style={styles.listRowTitle}>
                        {label}
                    </Text>
                </VStack>
                {selected ? <Check /> : null}
            </HStack>
        </Pressable>
    );
};

export const providerMcpReadinessTranslationKey = (
    provider: ModelSelectorProvider,
): ReturnType<typeof cliRuntimeMcpReadinessTranslationKey> | null =>
    provider.mcpReadinessReason
        ? cliRuntimeMcpReadinessTranslationKey(provider.mcpReadinessReason)
        : null;

const Check = () => <Box style={styles.checkContainer}></Box>;

const ModelRow = ({
    model,
    mediaMode,
    selected,
    onPress,
}: {
    model: ProviderModelInfo;
    mediaMode: boolean;
    selected: boolean;
    onPress: () => void;
}) => {
    const { t } = useTranslation('threads');
    const inputs: string[] = [];
    if (mediaMode) {
        const caps = model.capabilities;
        const types = caps.input_modalities?.map((type) => type.toLowerCase());
        const acceptsText = !types?.length || types.includes('text');
        if (acceptsText) inputs.push(t('modelInputText'));
        if (types?.includes('image') && caps.max_input_images !== 0) {
            const min = caps.min_input_images ?? (acceptsText ? 0 : 1);
            const max = caps.max_input_images;
            const count = max == null ? min + '+' : min === max ? String(min) : min + '–' + max;
            let label: string = t('modelInputImages');
            if (caps.video_first_frame === true) {
                label = max === 1 ? t('modelInputFirstFrame') : t('modelInputFrameOrReferences');
            } else if (caps.video_first_frame === false) {
                label = t('modelInputReferences');
            }
            inputs.push(label + ' × ' + count);
        }
    }
    const displayName = modelRowDisplayName(model);
    const secondaryText = modelRowSecondaryText(model);

    return (
        <Pressable accessibilityRole="button" onPress={onPress}>
            <HStack style={styles.listRow}>
                <VStack style={styles.modelLabelWrap}>
                    <Text numberOfLines={1} style={styles.listRowTitle}>
                        {displayName}
                    </Text>
                    {inputs.length > 0 ? (
                        <Text style={styles.modelDescription}>{inputs.join(' + ')}</Text>
                    ) : null}
                    {secondaryText ? (
                        <Text numberOfLines={2} style={styles.modelDescription}>
                            {secondaryText}
                        </Text>
                    ) : null}
                </VStack>
                {selected ? <Check /> : null}
            </HStack>
        </Pressable>
    );
};

const ReasoningEffortOptionRow = ({
    row,
    selected,
    onPress,
}: {
    row: ReasoningEffortOption;
    selected: boolean;
    onPress: () => void;
}) => {
    return (
        <Pressable accessibilityRole="button" onPress={onPress}>
            <HStack style={styles.listRow}>
                <Text numberOfLines={1} style={styles.listRowTitle}>
                    {row.label}
                </Text>
                {selected ? <Check /> : null}
            </HStack>
        </Pressable>
    );
};

const styles = StyleSheet.create((theme, rt) => ({
    checkContainer: {
        height: theme.space(5),
        width: theme.space(5),
        borderRadius: theme.radius.full,
        backgroundColor: theme.colors.foreground,
    },
    screen: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    content: {
        paddingHorizontal: rt.insets.left + theme.space(4),
        paddingTop: theme.screenContentPadding('editor').paddingTop,
        paddingRight: rt.insets.right + theme.space(4),
        paddingBottom: rt.insets.bottom + theme.space(5),
        gap: theme.space(4),
    },
    listContent: {
        paddingHorizontal: rt.insets.left + theme.space(4),
        paddingTop: theme.screenContentPadding('editor').paddingTop,
        paddingRight: rt.insets.right + theme.space(4),
        paddingBottom: rt.insets.bottom + theme.space(5),
    },
    listHeader: {
        paddingBottom: theme.space(4),
    },
    card: {
        overflow: 'hidden',
        borderRadius: theme.radius['3xl'],
        backgroundColor: theme.colors.muted,
    },
    selectorRow: {
        minHeight: theme.space(12),
        paddingHorizontal: theme.space(5),
        paddingVertical: theme.space(4),
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: theme.space(4),
    },
    selectorLabel: {
        flexShrink: 0,
        color: theme.colors.typography,
        fontSize: theme.fontSize.default.fontSize,
        lineHeight: theme.fontSize.default.lineHeight,
        fontWeight: theme.fontWeight.semibold.fontWeight,
    },
    selectorValueWrap: {
        flex: 1,
        minWidth: 0,
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: theme.space(0.5),
    },
    selectorValue: {
        minWidth: 0,
        flexShrink: 1,
        color: theme.colors.typography,
        textAlign: 'right',
        fontSize: theme.fontSize.default.fontSize,
        lineHeight: theme.fontSize.default.lineHeight,
    },
    placeholderText: {
        color: theme.colors.textMuted,
    },
    separator: {
        height: stableOutlineWidth,
        marginHorizontal: theme.space(4),
        backgroundColor: theme.colors.border,
    },
    searchInput: {
        minHeight: theme.space(12),
        borderRadius: theme.radius['2xl'],
        backgroundColor: theme.colors.muted,
        color: theme.colors.typography,
        paddingHorizontal: theme.space(4),
        fontSize: theme.fontSize.default.fontSize,
    },
    listState: {
        minHeight: theme.space(12),
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.space(2),
    },
    listStateText: {
        color: theme.colors.textMuted,
        textAlign: 'center',
        fontSize: theme.fontSize.default.fontSize,
        lineHeight: theme.fontSize.default.lineHeight,
    },
    errorText: {
        color: theme.colors.dangerText,
        textAlign: 'center',
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
        fontWeight: theme.fontWeight.medium.fontWeight,
    },
    listRow: {
        minHeight: theme.space(12),
        paddingHorizontal: theme.space(4),
        paddingVertical: theme.space(2.5),
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: theme.space(3),
    },
    listRowCard: {
        backgroundColor: theme.colors.muted,
    },
    listRowCardFirst: {
        borderTopLeftRadius: theme.radius['3xl'],
        borderTopRightRadius: theme.radius['3xl'],
        overflow: 'hidden',
    },
    listRowCardLast: {
        borderBottomLeftRadius: theme.radius['3xl'],
        borderBottomRightRadius: theme.radius['3xl'],
        overflow: 'hidden',
    },
    listRowSeparator: {
        height: stableOutlineWidth,
        marginHorizontal: theme.space(4),
        backgroundColor: theme.colors.border,
    },
    listRowTitle: {
        flexShrink: 1,
        color: theme.colors.typography,
        fontSize: theme.fontSize.default.fontSize,
        lineHeight: theme.fontSize.default.lineHeight,
        fontWeight: theme.fontWeight.medium.fontWeight,
    },
    modelLabelWrap: {
        flex: 1,
        minWidth: 0,
        gap: theme.space(1),
    },
    modelDescription: {
        color: theme.colors.textMuted,
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
    },
}));
