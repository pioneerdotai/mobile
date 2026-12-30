import { useCallback, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import type { ProviderModelInfo, ReasoningEffortRow } from '@/client';
import {
    ScreenScroll,
    SearchableOptionList,
    SelectorCard,
    SelectorList,
    SelectorOptionRow,
    SelectorError,
    SelectorRow,
    SelectorSeparator,
} from '@/components/thread/composer/selector';
import {
    filterModelRows,
    modelRowDisplayName,
    modelRowSecondaryText,
    type ModelSelectorProvider,
} from '@/services/providers/model-selector';
import {
    dispatchComposerModelPicker,
    useComposerModelPicker,
} from '@/client/composer-model-picker';
import { useWorkspaceStore } from '@/stores/workspace';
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
    const { t, i18n } = useTranslation('threads');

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
    const service = input?.service_rows?.find((row) => row.selected);
    const context = input?.context_rows?.find((row) => row.selected);
    const showService = Boolean(input?.service_rows?.length);
    const showContext = Boolean(input?.context_rows?.length);
    const serviceInvalid =
        showService && input?.selected_service_mode != null && !service?.available;
    const contextInvalid = showContext && input?.selected_context_window != null && !context;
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
                <SelectorSeparator />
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
                {showService ? (
                    <>
                        <SelectorSeparator />
                        <SelectorRow
                            label={t('modelSelectorServiceLabel')}
                            value={
                                service?.id === 'standard'
                                    ? t('modelSelectorServiceStandard')
                                    : (service?.label ?? '—')
                            }
                            selected={Boolean(service?.available)}
                            onPress={() =>
                                router.push({ pathname: '/model-selector/service-tier' })
                            }
                        />
                    </>
                ) : null}
                {showContext ? (
                    <>
                        <SelectorSeparator />
                        <SelectorRow
                            label={t('modelSelectorContextLabel')}
                            value={
                                !context
                                    ? '—'
                                    : context.window == null
                                      ? t('modelSelectorContextAutoShort')
                                      : context.tokens.toLocaleString(i18n.language)
                            }
                            selected={Boolean(context)}
                            onPress={() =>
                                router.push({ pathname: '/model-selector/context-window' })
                            }
                        />
                    </>
                ) : null}
                {showReasoningEffortRow ? (
                    <>
                        <SelectorSeparator />
                        <SelectorRow
                            label={t('modelSelectorReasoningLabel')}
                            value={selectedReasoningEffortLabel}
                            selected={Boolean(selectedReasoningEffortRow)}
                            onPress={() => router.push(MODEL_SELECTOR_REASONING_EFFORT_ROUTE)}
                        />
                    </>
                ) : null}
            </SelectorCard>
            {serviceInvalid ? (
                <SelectorError>{t('modelSelectorServiceInvalid')}</SelectorError>
            ) : null}
            {contextInvalid ? (
                <SelectorError>{t('modelSelectorContextInvalid')}</SelectorError>
            ) : null}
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

    return (
        <SelectorList
            rows={rows}
            keyExtractor={modelKeyExtractor}
            renderOption={(item) => (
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
            )}
            loading={state.loading}
            loadingLabel={t('modelSelectorLoadingModels')}
            error={state.error}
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
            search={{
                value: query,
                placeholder: t('modelSelectorSearchModels'),
                onChangeText: setQuery,
            }}
        />
    );
};

export const ModelSelectorServiceTierScreen = () => {
    const { t } = useTranslation('threads');
    const input = useComposerModelPicker();
    const rows = input?.service_rows ?? [];

    return (
        <SearchableOptionList
            options={rows.map((row) => ({
                id: row.id,
                label: row.id === 'standard' ? t('modelSelectorServiceStandard') : row.label,
                disabled: !row.available,
            }))}
            selected={rows.find((row) => row.selected)?.id}
            onSelect={(id) => {
                if (!input) return;
                dispatchComposerModelPicker({
                    kind: 'select_service_mode',
                    identity: input.identity,
                    id,
                });
                goBackToModelSelector();
            }}
            placeholder={t('modelSelectorSearchServiceTiers')}
            emptyLabel={t('timelineNoSearchResults')}
            loading={!input || input.models_request.state.kind === 'loading'}
            loadingLabel={t('modelSelectorLoadingModels')}
            error={
                input?.models_request.state.kind === 'failed'
                    ? t('modelSelectorModelsFailed')
                    : null
            }
        />
    );
};

export const ModelSelectorContextWindowScreen = () => {
    const { t } = useTranslation('threads');
    const input = useComposerModelPicker();
    const rows = input?.context_rows ?? [];
    const selected = rows.find((row) => row.selected);

    return (
        <SearchableOptionList
            options={rows.map((row) => ({
                id: row.window ?? null,
                label:
                    row.window == null
                        ? t('modelSelectorContextAuto', { tokens: row.tokens })
                        : t('modelSelectorContextUpTo', { tokens: row.tokens }),
            }))}
            selected={selected ? (selected.window ?? null) : undefined}
            onSelect={(window) => {
                if (!input) return;
                dispatchComposerModelPicker({
                    kind: 'select_context_window',
                    identity: input.identity,
                    window,
                });
                goBackToModelSelector();
            }}
            placeholder={t('modelSelectorSearchContextWindows')}
            emptyLabel={t('timelineNoSearchResults')}
            loading={!input || input.models_request.state.kind === 'loading'}
            loadingLabel={t('modelSelectorLoadingModels')}
            error={
                input?.models_request.state.kind === 'failed'
                    ? t('modelSelectorModelsFailed')
                    : null
            }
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

    const missingModel = !composerSelectedProvider || !composerSelectedModel;
    return (
        <SelectorList
            rows={rows}
            keyExtractor={reasoningEffortKeyExtractor}
            renderOption={(row) => (
                <SelectorOptionRow
                    label={row.label}
                    selected={row.selected}
                    onPress={() => selectEffort(row)}
                />
            )}
            loading={!missingModel && selectedModelLoading}
            loadingLabel={t('modelSelectorLoadingReasoning')}
            error={selectedModelError ? t('modelSelectorModelsFailed') : null}
            emptyLabel={
                missingModel
                    ? t('modelSelectorReasoningModelRequired')
                    : t('modelSelectorNoReasoningEfforts')
            }
        />
    );
};

export const providerMcpReadinessTranslationKey = (
    provider: ModelSelectorProvider,
): ReturnType<typeof cliRuntimeMcpReadinessTranslationKey> | null =>
    provider.mcpReadinessReason
        ? cliRuntimeMcpReadinessTranslationKey(provider.mcpReadinessReason)
        : null;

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

    return (
        <SelectorOptionRow
            label={modelRowDisplayName(model)}
            subtitle={inputs.join(' + ')}
            detail={modelRowSecondaryText(model)}
            selected={selected}
            onPress={onPress}
        />
    );
};
