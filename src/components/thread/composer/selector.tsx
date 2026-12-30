import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { ChevronRight } from 'lucide-react-native';

import Spinner from '@/components/feedback/spinner';
import { Box } from '@/components/primitives/box';
import { HStack } from '@/components/primitives/hstack';
import { Input } from '@/components/primitives/input';
import { Pressable } from '@/components/primitives/pressable';
import { ScrollView } from '@/components/primitives/scrollview';
import { Text } from '@/components/primitives/text';
import { VStack } from '@/components/primitives/vstack';
import { stableOutlineWidth } from '@/helpers/styles';
import { filterSelectorOptions } from '@/services/providers/model-selector';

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

export const SelectorSeparator = () => <Box style={styles.separator} />;

export const SelectorError = ({ children }: { children: ReactNode }) => (
    <Text style={styles.errorText}>{children}</Text>
);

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
        <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={onPress}
        >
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

type ListStateProps = {
    emptyLabel: string;
    loading?: boolean;
    loadingLabel?: string;
    error?: string | null;
};

const ListState = ({ loading, loadingLabel, error, emptyLabel }: ListStateProps) => {
    const { theme } = useUnistyles();
    if (loading) {
        return (
            <HStack style={styles.listState}>
                <Spinner size={theme.space(4)} color={theme.colors.typography} />
                <Text style={styles.listStateText}>{loadingLabel}</Text>
            </HStack>
        );
    }
    return error ? (
        <SelectorError>{error}</SelectorError>
    ) : (
        <Text style={styles.listStateText}>{emptyLabel}</Text>
    );
};

export function SelectorList<T>({
    rows,
    keyExtractor,
    renderOption,
    search,
    ...state
}: ListStateProps & {
    rows: T[];
    keyExtractor: (item: T) => string;
    renderOption: (item: T) => ReactNode;
    search?: { value: string; placeholder: string; onChangeText: (value: string) => void };
}) {
    const { theme } = useUnistyles();
    const renderItem = useCallback<ListRenderItem<T>>(
        ({ item, index }) => (
            <Box
                style={[
                    styles.listRowCard,
                    index === 0 ? styles.listRowCardFirst : null,
                    index === rows.length - 1 ? styles.listRowCardLast : null,
                ]}
            >
                {renderOption(item)}
                {index < rows.length - 1 ? <SelectorSeparator /> : null}
            </Box>
        ),
        [rows.length, renderOption],
    );
    return (
        <FlashList
            alwaysBounceVertical={false}
            contentContainerStyle={styles.listContent}
            data={rows}
            keyExtractor={keyExtractor}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<ListState {...state} />}
            ListFooterComponent={rows.length && state.loading ? <ListState {...state} /> : null}
            ListHeaderComponent={
                search ? (
                    <VStack style={styles.listHeader}>
                        <Input
                            {...search}
                            placeholderTextColor={theme.colors.textMuted}
                            autoCorrect={false}
                            autoCapitalize="none"
                            style={styles.searchInput}
                        />
                    </VStack>
                ) : null
            }
            maintainVisibleContentPosition={{ disabled: true }}
            renderItem={renderItem}
            showsVerticalScrollIndicator={false}
            style={styles.screen}
        />
    );
}

type SelectorOption<Id extends string | null> = {
    id: Id;
    label: string;
    detail?: string;
    disabled?: boolean;
};

const optionKeyExtractor = ({ id }: SelectorOption<string | null>) =>
    id === null ? 'local' : 'id:' + id;

export function SearchableOptionList<Id extends string | null = string>({
    options,
    selected,
    onSelect,
    placeholder,
    ...state
}: ListStateProps & {
    options: SelectorOption<Id>[];
    selected?: Id | null;
    onSelect: (id: Id) => void;
    placeholder: string;
}) {
    const [query, setQuery] = useState('');
    const rows = useMemo(() => filterSelectorOptions(options, query), [options, query]);
    const renderOption = useCallback(
        (item: SelectorOption<Id>) => (
            <SelectorOptionRow
                label={item.label}
                detail={item.detail}
                disabled={item.disabled}
                selected={selected === item.id}
                onPress={() => onSelect(item.id)}
            />
        ),
        [selected, onSelect],
    );
    return (
        <SelectorList
            {...state}
            rows={rows}
            keyExtractor={optionKeyExtractor}
            renderOption={renderOption}
            search={{ value: query, placeholder, onChangeText: setQuery }}
        />
    );
}

export const SelectorOptionRow = ({
    label,
    detail,
    subtitle,
    selected,
    disabled = false,
    onPress,
}: {
    label: string;
    subtitle?: string;
    detail?: string | null;
    selected: boolean;
    disabled?: boolean;
    onPress: () => void;
}) => (
    <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected, disabled }}
        disabled={disabled}
        onPress={onPress}
    >
        <HStack style={[styles.listRow, disabled ? styles.disabled : null]}>
            <VStack style={styles.labelWrap}>
                <Text numberOfLines={1} style={styles.listRowTitle}>
                    {label}
                </Text>
                {subtitle ? <Text style={styles.description}>{subtitle}</Text> : null}
                {detail ? (
                    <Text numberOfLines={2} style={styles.description}>
                        {detail}
                    </Text>
                ) : null}
            </VStack>
            {selected ? <Box style={styles.checkContainer} /> : null}
        </HStack>
    </Pressable>
);

export const SelectorRadioContent = ({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) => (
    <HStack style={styles.listRow}>
        <Text style={styles.listRowTitle}>{label}</Text>
        {children}
    </HStack>
);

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
    disabled: { opacity: 0.5 },
    listRowTitle: {
        flexShrink: 1,
        color: theme.colors.typography,
        fontSize: theme.fontSize.default.fontSize,
        lineHeight: theme.fontSize.default.lineHeight,
        fontWeight: theme.fontWeight.medium.fontWeight,
    },
    labelWrap: {
        flex: 1,
        minWidth: 0,
        gap: theme.space(1),
    },
    description: {
        color: theme.colors.textMuted,
        fontSize: theme.fontSize.sm.fontSize,
        lineHeight: theme.fontSize.sm.lineHeight,
    },
}));
