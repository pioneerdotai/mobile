import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Box } from '@/components/primitives/box';
import { Input } from '@/components/primitives/input';
import { Pressable } from '@/components/primitives/pressable';
import { Text } from '@/components/primitives/text';

type Prompt = { question: string; description?: string | null };
type QuestionnaireProps = {
    busy: boolean;
    failure: number | null;
    disabled?: boolean;
} & (
    | {
          kind: 'secret';
          fields: readonly (Prompt & { id: string })[];
          onSave: (values: Record<string, string>) => void;
          onCancel: () => void;
      }
    | ({
          kind: 'decision';
          options: readonly { id: string; label: string }[];
          onSubmit: (id: string) => void;
      } & Prompt)
);

export const Questionnaire = (props: QuestionnaireProps) => {
    const { t } = useTranslation('threads', { keyPrefix: 'questionnaire' });
    const { theme } = useUnistyles();
    const [index, setIndex] = useState(0);
    const [values, setValues] = useState<string[]>([]);
    const [selected, setSelected] = useState<string>();
    const [invalid, setInvalid] = useState(false);
    const [focused, setFocused] = useState(false);
    const [dismissed, setDismissed] = useState<number | null>(null);
    const { busy, disabled, failure } = props;
    const secrets = props.kind === 'secret';
    const total = secrets ? props.fields.length : 1;
    const prompt = secrets ? props.fields[index] : props;
    const last = index === total - 1;
    const failed = !busy && failure !== null && failure !== dismissed;
    const locked = busy || disabled;
    const clearError = () => {
        setInvalid(false);
        setDismissed(failure);
    };
    const advance = () => {
        if (locked) return;
        if (props.kind === 'decision') {
            if (!selected) return setInvalid(true);
            props.onSubmit(selected);
            return;
        }
        if (!values[index]?.trim()) return setInvalid(true);
        if (!last) {
            clearError();
            setFocused(false);
            setIndex(index + 1);
            return;
        }
        // Preserve the original values and support names such as "__proto__".
        props.onSave(Object.fromEntries(props.fields.map(({ id }, i) => [id, values[i]])));
    };
    const primaryLabel = () => {
        if (busy) return t(secrets ? 'saving' : 'sending');
        if (failed) return t('retry');
        if (!secrets) return t('submit');
        return t(last ? 'save' : 'next');
    };
    if (!prompt) return null;
    return (
        <Box style={styles.card}>
            {(!secrets || total > 1) && (
                <Text style={styles.progress}>{t('progress', { current: index + 1, total })}</Text>
            )}
            <Text accessibilityRole="header" style={styles.title}>
                {prompt.question}
            </Text>
            {!!prompt.description && <Text style={styles.description}>{prompt.description}</Text>}
            {props.kind === 'secret' ? (
                <Input
                    key={index}
                    accessibilityLabel={prompt.question}
                    value={values[index] ?? ''}
                    editable={!locked}
                    secureTextEntry
                    autoCorrect={false}
                    spellCheck={false}
                    autoCapitalize="none"
                    autoComplete="off"
                    importantForAutofill="noExcludeDescendants"
                    placeholder={t('placeholder')}
                    placeholderTextColor={theme.colors.textMuted}
                    returnKeyType={last ? 'done' : 'next'}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    onChangeText={(text) => {
                        clearError();
                        setValues((old) => {
                            const next = old.slice();
                            next[index] = text;
                            return next;
                        });
                    }}
                    onSubmitEditing={advance}
                    style={[
                        styles.input,
                        locked && styles.disabledInput,
                        !locked && focused && styles.focus,
                        (invalid || failed) && styles.invalid,
                    ]}
                />
            ) : (
                <Box accessibilityRole="radiogroup" style={styles.options}>
                    {props.options.map(({ id, label }) => {
                        const checked = selected === id;
                        return (
                            <Pressable
                                key={id}
                                accessibilityRole="radio"
                                accessibilityState={{ checked, disabled: locked }}
                                disabled={locked}
                                onPress={() => {
                                    clearError();
                                    setSelected(id);
                                }}
                                style={[
                                    styles.option,
                                    checked && styles.checked,
                                    (invalid || failed) && styles.invalid,
                                ]}
                            >
                                <Box style={[styles.radio, checked && styles.radioChecked]}>
                                    {checked && <Box style={styles.dot} />}
                                </Box>
                                <Text style={styles.answer}>{label}</Text>
                            </Pressable>
                        );
                    })}
                </Box>
            )}
            {(invalid || failed) && (
                <Text
                    accessibilityRole="alert"
                    accessibilityLiveRegion="polite"
                    style={styles.error}
                >
                    {invalid
                        ? t(secrets ? 'required' : 'select')
                        : t(secrets ? 'save_error' : 'send_error')}
                </Text>
            )}
            {!disabled && (
                <Box style={styles.actions}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ busy, disabled: busy }}
                        style={[styles.primary, busy && styles.busyPrimary]}
                        disabled={busy}
                        onPress={advance}
                    >
                        <Text style={[styles.label, styles.primaryLabel, busy && styles.busyLabel]}>
                            {primaryLabel()}
                        </Text>
                    </Pressable>
                    {props.kind === 'secret' && (
                        <Box style={[styles.secondary, busy && styles.busySecondary]}>
                            {index > 0 && (
                                <Pressable
                                    accessibilityRole="button"
                                    disabled={busy}
                                    style={styles.ghost}
                                    onPress={() => {
                                        clearError();
                                        setFocused(false);
                                        setIndex(index - 1);
                                    }}
                                >
                                    <Text style={styles.label}>{t('back')}</Text>
                                </Pressable>
                            )}
                            <Pressable
                                accessibilityRole="button"
                                disabled={busy}
                                style={styles.ghost}
                                onPress={() => {
                                    clearError();
                                    setIndex(0);
                                    setValues([]);
                                    props.onCancel();
                                }}
                            >
                                <Text style={styles.label}>{t('cancel')}</Text>
                            </Pressable>
                        </Box>
                    )}
                </Box>
            )}
        </Box>
    );
};

const styles = StyleSheet.create((theme) => {
    const dark = theme.appearance === 'dark';
    const n = theme.colors.neutral;
    const primary = dark ? n[300] : n[900];
    const onPrimary = dark ? n[900] : theme.colors.white;
    const border = dark ? 'rgba(255,255,255,0.15)' : n[200];
    const foreground = dark ? n[50] : n[950];
    const muted = theme.colors.textMuted;
    const destructive = dark ? '#ff6467' : '#e7000b';
    return {
        card: {
            width: '100%',
            minWidth: 0,
            gap: 16,
            padding: 16,
            borderRadius: 16,
            borderWidth: 0.5,
            borderColor: dark ? 'rgba(255,255,255,0.10)' : n[200],
            backgroundColor: theme.colors.background,
        },
        title: { color: foreground, fontSize: 16, lineHeight: 28, fontWeight: '500' },
        progress: { color: muted, fontSize: 12, lineHeight: 16, fontWeight: '500' },
        description: { color: muted, fontSize: 14, lineHeight: 20, fontWeight: '400' },
        error: { color: destructive, fontSize: 14, lineHeight: 20, fontWeight: '400' },
        input: {
            height: 44,
            borderWidth: 1,
            borderRadius: 8,
            borderColor: border,
            paddingHorizontal: 12,
            paddingVertical: 0,
            backgroundColor: dark ? n[925] : theme.colors.white,
            color: foreground,
            fontSize: 14,
            lineHeight: 24,
            fontWeight: '400',
        },
        disabledInput: {
            backgroundColor: dark ? n[900] : n[100],
            color: muted,
        },
        focus: {
            borderColor: dark ? n[500] : n[400],
            outlineColor: dark ? 'rgba(115,115,115,0.5)' : 'rgba(163,163,163,0.5)',
            outlineWidth: 3,
            outlineStyle: 'solid',
        },
        options: { gap: 8 },
        option: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: 10,
            minHeight: 46,
            paddingHorizontal: 12,
            paddingVertical: 10,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: border,
            backgroundColor: dark ? n[925] : theme.colors.white,
        },
        checked: {
            borderColor: dark ? 'rgba(212,212,212,0.4)' : 'rgba(23,23,23,0.4)',
            backgroundColor: dark ? n[800] : n[100],
        },
        invalid: { borderColor: destructive },
        radio: {
            width: 16,
            height: 16,
            marginTop: 4,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: border,
            backgroundColor: dark ? n[900] : theme.colors.white,
            alignItems: 'center',
            justifyContent: 'center',
        },
        radioChecked: { backgroundColor: primary, borderColor: primary },
        dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: onPrimary },
        answer: { flex: 1, color: foreground, fontSize: 14, lineHeight: 24, fontWeight: '400' },
        actions: { gap: 12, width: '100%' },
        primary: {
            width: '100%',
            height: 44,
            borderRadius: 22,
            backgroundColor: primary,
            alignItems: 'center',
            justifyContent: 'center',
        },
        secondary: { gap: 0, width: '100%' },
        ghost: { width: '100%', height: 36, alignItems: 'center', justifyContent: 'center' },
        busyPrimary: { backgroundColor: dark ? n[800] : 'rgba(23,23,23,0.15)' },
        busyLabel: { color: dark ? n[500] : n[400] },
        busySecondary: { opacity: 0.3 },
        label: { color: foreground, fontWeight: '500', fontSize: 14, lineHeight: 20 },
        primaryLabel: { color: onPrimary },
    };
});
