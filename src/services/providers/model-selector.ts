import type { ProviderModelInfo } from '@/client';
import type {
    ComposerOperationIdentity,
    ComposerPublication,
} from '@/client/generated/composer_publication';
import type { ComposerCapabilityPolicy, CliRuntimeMcpReadinessReason } from './cli-runtime';

export type ModelSelectorProvider = {
    id: string;
    label: string;
    kind: 'api' | 'cliRuntime';
    capabilityTarget: ComposerCapabilityPolicy;
    mcpReadinessReason: CliRuntimeMcpReadinessReason | null;
};

const normalizeQuery = (query: string): string => query.trim().toLowerCase();

export const filterSelectorOptions = <T extends { label: string }>(
    options: T[],
    query: string,
): T[] => {
    const normalizedQuery = normalizeQuery(query);

    if (!normalizedQuery) {
        return options;
    }

    return options.filter((option) => option.label.toLowerCase().includes(normalizedQuery));
};

export const filterModelRows = (
    models: ProviderModelInfo[],
    query: string,
): ProviderModelInfo[] => {
    const normalizedQuery = normalizeQuery(query);

    if (!normalizedQuery) {
        return models;
    }

    return models.filter((model) => {
        const modelName = model.name?.toLowerCase() ?? '';
        const modelDescription = model.description?.toLowerCase() ?? '';

        return (
            model.id.toLowerCase().includes(normalizedQuery) ||
            modelName.includes(normalizedQuery) ||
            modelDescription.includes(normalizedQuery)
        );
    });
};

export const modelRowDisplayName = (model: ProviderModelInfo): string => {
    return nonEmptyTrimmed(model.name) ?? model.id;
};

export const modelRowSecondaryText = (model: ProviderModelInfo): string | null => {
    const description = nonEmptyTrimmed(model.description);

    if (description) {
        return description;
    }

    const id = nonEmptyTrimmed(model.id);
    const displayName = modelRowDisplayName(model).trim();

    if (id && id.toLowerCase() !== displayName.toLowerCase()) {
        return id;
    }

    return null;
};

const nonEmptyTrimmed = (value: string | null | undefined): string | null => {
    const trimmed = value?.trim() ?? '';

    return trimmed ? trimmed : null;
};

export const speechSelection = (
    input: ComposerPublication | null,
    target?: ComposerOperationIdentity,
) => {
    const display = input?.model_display;
    if (!input?.selected_provider_ready || !display?.speech_voices?.length) return null;
    const domain = input.draft.domain;
    if (
        domain.selected_mode !== 'Speech' ||
        display.identity.thread_id !== input.thread_id ||
        display.identity.draft_id !== input.draft_id ||
        (target &&
            (target.thread_id !== input.thread_id ||
                target.draft_id !== input.draft_id ||
                target.generation !== display.identity.generation)) ||
        display.key.provider !== domain.selected_provider ||
        display.key.model !== domain.selected_model
    ) {
        return null;
    }

    const voices = display.speech_voices;
    const selected = domain.selected_speech_voice;
    return {
        voices,
        voice: selected && voices.includes(selected) ? selected : voices[0],
    };
};
