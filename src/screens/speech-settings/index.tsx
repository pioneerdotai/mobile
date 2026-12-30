import { useCallback, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { composerSnapshot, useComposerPublication } from '@/client/composer';
import {
    ScreenScroll,
    SearchableOptionList,
    SelectorCard,
    SelectorRow,
} from '@/components/thread/composer/selector';
import { speechSelection } from '@/services/providers/model-selector';
import { useActiveThreadStore } from '@/stores/active-thread';

const useSpeechSettings = () => {
    const thread = useActiveThreadStore((state) => state.activeComposerThreadId);
    const input = useComposerPublication(thread);
    const [target] = useState(() => input?.model_display?.identity);
    const current = target && speechSelection(input, target);

    const selectVoice = useCallback(
        (voice: string) => {
            const state = useActiveThreadStore.getState();
            if (!target || state.activeComposerThreadId !== target.thread_id) return;
            const latest = speechSelection(composerSnapshot(target.thread_id), target);
            if (!latest?.voices.includes(voice)) return;
            state.setSpeechVoice(voice);
            if (router.canGoBack()) {
                router.back();
            } else {
                router.replace({ pathname: '/speech-settings' });
            }
        },
        [target],
    );

    return { current, selectVoice };
};

export const SpeechSettingsScreen = () => {
    const { t } = useTranslation('threads');
    const { current } = useSpeechSettings();
    return (
        <ScreenScroll>
            <SelectorCard>
                <SelectorRow
                    label={t('speechVoice')}
                    value={current?.voice ?? t('speechNoVoices')}
                    selected={Boolean(current)}
                    disabled={!current}
                    onPress={() => router.push({ pathname: '/speech-settings/voice' })}
                />
            </SelectorCard>
        </ScreenScroll>
    );
};

export const SpeechVoiceScreen = () => {
    const { t } = useTranslation('threads');
    const { current, selectVoice } = useSpeechSettings();
    const voices = current?.voices;
    const options = useMemo(
        () => (voices ?? []).map((voice) => ({ id: voice, label: voice })),
        [voices],
    );
    return (
        <SearchableOptionList
            options={options}
            selected={current?.voice}
            onSelect={selectVoice}
            placeholder={t('speechSearchVoices')}
            emptyLabel={t('speechNoVoices')}
        />
    );
};
