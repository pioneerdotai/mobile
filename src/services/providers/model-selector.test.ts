import { describe, expect, it } from '@jest/globals';
import type { ProviderModelInfo } from '@/client';
import type { ComposerPublication } from '@/client/generated/composer_publication';
import {
    filterSelectorOptions,
    filterModelRows,
    modelRowDisplayName,
    modelRowSecondaryText,
    speechSelection,
    type ModelSelectorProvider,
} from './model-selector';

const provider: ModelSelectorProvider = {
    id: 'provider-a',
    label: 'Provider A',
    kind: 'api',
    capabilityTarget: { kind: 'native', supports_skills: true, supports_mcp_tools: true },
    mcpReadinessReason: null,
};
const model = {
    id: 'stable-model',
    provider: 'provider-a',
    name: 'Display model',
    description: 'Useful description',
} as ProviderModelInfo;

describe('model selector presentation', () => {
    it('keeps the publication array and rows for an empty search', () => {
        const providers = [provider];
        const models = [model];
        expect(filterSelectorOptions(providers, '  ')).toBe(providers);
        expect(filterModelRows(models, '')).toBe(models);
    });
    it('keeps stable domain rows when transient search changes', () => {
        expect(filterSelectorOptions([provider], 'provider a')[0]).toBe(provider);
        expect(filterModelRows([model], 'STABLE')[0]).toBe(model);
        expect(filterModelRows([model], 'useful')[0]).toBe(model);
        expect(filterModelRows([model], 'missing')).toEqual([]);
    });
    it('preserves display copy and the id fallback', () => {
        expect(modelRowDisplayName(model)).toBe('Display model');
        expect(modelRowSecondaryText(model)).toBe('Useful description');
        const unnamed = { ...model, name: null, description: null };
        expect(modelRowDisplayName(unnamed)).toBe('stable-model');
        expect(modelRowSecondaryText(unnamed)).toBeNull();
    });
});

describe('speech settings', () => {
    const identity = { thread_id: 'thread', draft_id: 1, generation: 2 };
    const input: ComposerPublication = {
        thread_id: identity.thread_id,
        draft_id: identity.draft_id,
        revision: 3,
        draft: {
            domain: {
                capability_target: provider.capabilityTarget,
                selected_mode: 'Speech',
                selected_provider: provider.id,
                selected_model: 'tts',
            },
        },
        selected_provider_ready: true,
        selected_permission_mode_allowed: true,
        permission_options: [],
        execution_capabilities_removed: false,
        model_display: {
            identity,
            key: { workspace_id: 'workspace', provider: provider.id, model: 'tts' },
            request: { kind: 'ready' },
            speech_voices: ['Alloy', 'Echo'],
        },
    };

    it('shows the default voice until the user picks one and keeps the voice id during search', () => {
        expect(speechSelection(input)?.voice).toBe('Alloy');
        const domain = { ...input.draft.domain, selected_speech_voice: 'Echo' };
        const selection = speechSelection({ ...input, draft: { domain } }, identity);
        expect(selection?.voice).toBe('Echo');
        const options = selection?.voices.map((label) => ({ id: label, label })) ?? [];
        expect(filterSelectorOptions(options, ' eCH ')[0]?.id).toBe('Echo');
        expect(filterSelectorOptions(options, 'missing')).toEqual([]);
    });

    it('ignores voices from an old picker or another model', () => {
        expect(speechSelection(input, { ...identity, generation: 1 })).toBeNull();
        expect(speechSelection(input, { ...identity, draft_id: 2 })).toBeNull();
        expect(speechSelection(input, { ...identity, thread_id: 'other' })).toBeNull();
        const domain = { ...input.draft.domain, selected_model: 'other' };
        expect(speechSelection({ ...input, draft: { domain } })).toBeNull();
    });
});
