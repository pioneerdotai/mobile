import { rightHeaderButton } from '@/components/navigation/header-buttons';
import type { AdministrationInvitationPresentation } from '@/services/administration/invitations';
import {
    copyAdministrationActivation,
    dismissAdministrationActivation,
    useAdministrationOperation,
} from '@/services/administration/operations';
import { BottomSheetModal, BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { useNavigation } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert, RefreshControl, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Button } from '@/components/buttons/base';
import { CreateButton } from '@/components/buttons/create';
import { CredentialPresentation } from '@/components/credential-presentation';
import Spinner from '@/components/feedback/spinner';
import { WorkspaceToggleSelector } from '@/components/forms/workspace-toggle-selector';
import { Label } from '@/components/forms/label';
import { ActionsSheet } from '@/components/overlays/actions';
import { MenuItem } from '@/components/overlays/actions/menu-item';
import { Backdrop } from '@/components/overlays/components/backdrop';
import { Handle } from '@/components/overlays/components/handle';
import { Box } from '@/components/primitives/box';
import { HStack } from '@/components/primitives/hstack';
import { Pressable } from '@/components/primitives/pressable';
import { ScrollView } from '@/components/primitives/scrollview';
import { Text } from '@/components/primitives/text';
import { VStack } from '@/components/primitives/vstack';
import {
    useAdministrationCapabilities,
    useAdministrationPrincipal,
} from '@/hooks/use-administration-capabilities';
import {
    createInvitationPresentation,
    revokeInvitation,
} from '@/services/administration/invitations';
import { useAdministrationPage } from '@/services/administration/pages';
import { useAdministrationAction } from '@/hooks/use-administration-action';
import type { AdministrationPagePublication } from '@/client/generated/administration_page_publication';
import { useGatewayStore } from '@/stores/gateway';
import { useWorkspaceStore } from '@/stores/workspace';

type PresentedInvitation = AdministrationPagePublication['invitations'][number];

const EMPTY_INVITATIONS: PresentedInvitation[] = [];

const InvitationsSettingsScreen = () => {
    const { t } = useTranslation(['settings', 'common', 'gateway']);
    const { theme, rt } = useUnistyles();
    const navigation = useNavigation();
    const listInstance = useId();
    const endpointId = useGatewayStore((state) => state.connectionGatewayId);
    const rowScope = JSON.stringify([listInstance, endpointId]);
    const capabilities = useAdministrationCapabilities();
    const principal = useAdministrationPrincipal();
    const operation = useAdministrationOperation();
    const invitationRoleOptions = useMemo(
        () => capabilities.capabilitySnapshot?.global.invitation_role_options ?? [],
        [capabilities.capabilitySnapshot],
    );
    const workspaces = useWorkspaceStore((state) => state.workspaces);
    const [creationChoices, setCreationChoices] = useState<{
        workspaces: typeof workspaces;
        roles: typeof invitationRoleOptions;
    } | null>(null);
    const creationSheetRef = useRef<BottomSheetModal>(null);
    const [selectedWorkspaceIds, setSelectedWorkspaceIds] = useState<ReadonlySet<string>>(
        () => new Set(),
    );
    const [selectedRoleKey, setSelectedRoleKey] = useState<string | null>(null);
    const [presentation, setPresentation] = useState<AdministrationInvitationPresentation | null>(
        null,
    );
    const [resultMeasured, setResultMeasured] = useState(false);
    const [formHeight, setFormHeight] = useState(0);
    useEffect(
        () => () => {
            if (presentation) dismissAdministrationActivation(presentation.operationGeneration);
        },
        [presentation],
    );
    const [selectedInvitation, setSelectedInvitation] = useState<PresentedInvitation | null>(null);
    const [manualRefreshing, setManualRefreshing] = useState(false);

    const invitationsQuery = useAdministrationPage({ kind: 'invitations' }, true);
    const rows = invitationsQuery.snapshot?.invitations ?? EMPTY_INVITATIONS;

    const createMutation = useAdministrationAction({
        mutationFn: ({ workspaceIds, roleKey }: { workspaceIds: string[]; roleKey: string }) =>
            createInvitationPresentation(workspaceIds, roleKey),
        onDiscard: (result) => dismissAdministrationActivation(result.operationGeneration),
        onSuccess: (result) => {
            setPresentation(result);
        },
    });
    const revokeMutation = useAdministrationAction({
        mutationFn: (invitationId: string) => revokeInvitation(invitationId),
        onError: () => {
            Alert.alert(t('invitations.actionFailed'));
        },
    });
    const presentationScope = JSON.stringify([
        endpointId,
        principal.data?.principal.id,
        principal.data?.session.id,
    ]);
    const previousPresentationScope = useRef(presentationScope);
    const resetCreationScope = createMutation.reset;
    const resetRevoke = revokeMutation.reset;
    useEffect(() => {
        const identityChanged = previousPresentationScope.current !== presentationScope;
        previousPresentationScope.current = presentationScope;
        // Creation advances the policy revision. The Client keeps the matching
        // invitation receipt across that update, as it does for desktop.
        const presentationRetired =
            presentation !== null &&
            (operation?.generation !== presentation.operationGeneration ||
                operation.action?.kind !== 'create_invitation' ||
                !['loading', 'ready'].includes(operation.request.kind));
        if (!identityChanged && !presentationRetired) return;
        resetCreationScope();
        resetRevoke();
        setSelectedInvitation(null);
        setPresentation(null);
        setResultMeasured(false);
        setCreationChoices(null);
        setSelectedWorkspaceIds(new Set());
        setSelectedRoleKey(null);
        creationSheetRef.current?.dismiss();
    }, [presentationScope, operation, presentation, resetCreationScope, resetRevoke]);

    const {
        isError: createError,
        isPending: createPending,
        mutate: mutateCreate,
        reset: resetCreate,
    } = createMutation;
    const showingResult = presentation !== null && resultMeasured;
    const transitionPending = createPending || (presentation !== null && !resultMeasured);
    const { isPending: revokePending, mutate: mutateRevoke } = revokeMutation;
    const refetchInvitations = invitationsQuery.refetch;

    const openCreation = useCallback(() => {
        if (createPending) return;
        const defaultRole = invitationRoleOptions.find((option) => option.is_default);
        if (!defaultRole) return;
        resetCreate();
        setPresentation(null);
        setResultMeasured(false);
        setCreationChoices(null);
        setSelectedWorkspaceIds(new Set());
        setSelectedRoleKey(defaultRole.role.key);
        setCreationChoices({ workspaces, roles: invitationRoleOptions });
        creationSheetRef.current?.present();
    }, [createPending, invitationRoleOptions, resetCreate, workspaces]);

    const canCreate =
        capabilities.data === undefined
            ? undefined
            : capabilities.data.can_create_invitation === true &&
              invitationRoleOptions.some((option) => option.is_default);
    const [headerAccess, setHeaderAccess] = useState({ scope: presentationScope, visible: false });
    if (
        canCreate !== undefined &&
        (headerAccess.scope !== presentationScope || headerAccess.visible !== canCreate)
    ) {
        setHeaderAccess({ scope: presentationScope, visible: canCreate });
    }
    const headerVisible =
        canCreate ?? (headerAccess.scope === presentationScope && headerAccess.visible);
    const openCreationRef = useRef(openCreation);
    useLayoutEffect(() => {
        openCreationRef.current = openCreation;
    }, [openCreation]);
    const openFromHeader = useCallback(() => openCreationRef.current(), []);
    const headerDisabled = canCreate !== true || createPending;
    useLayoutEffect(() => {
        navigation.setOptions({
            ...rightHeaderButton(
                headerVisible ? (
                    <CreateButton
                        variant="primary"
                        accessibilityLabel={t('invitations.create')}
                        disabled={headerDisabled}
                        onPressHandler={openFromHeader}
                    />
                ) : null,
            ),
        });
    }, [headerVisible, headerDisabled, navigation, openFromHeader, t]);

    const refreshInvitations = useCallback(async () => {
        if (manualRefreshing) return;
        setManualRefreshing(true);
        try {
            await refetchInvitations();
        } finally {
            setManualRefreshing(false);
        }
    }, [manualRefreshing, refetchInvitations]);

    const toggleWorkspace = useCallback((workspaceId: string) => {
        setSelectedWorkspaceIds((current) => {
            const next = new Set(current);
            if (!next.delete(workspaceId)) next.add(workspaceId);
            return next;
        });
    }, []);
    const createInvitation = useCallback(() => {
        if (selectedWorkspaceIds.size === 0 || !selectedRoleKey || createPending) return;
        mutateCreate({ workspaceIds: [...selectedWorkspaceIds], roleKey: selectedRoleKey });
    }, [createPending, mutateCreate, selectedRoleKey, selectedWorkspaceIds]);

    const confirmRevoke = useCallback(() => {
        if (!selectedInvitation || revokePending) return;
        const invitationId = selectedInvitation.presentation.invitation_id;
        setSelectedInvitation(null);
        Alert.alert(t('invitations.revokeTitle'), t('invitations.revokeDescription'), [
            { text: t('cancel', { ns: 'common' }), style: 'cancel' },
            {
                text: t('invitations.revoke'),
                style: 'destructive',
                onPress: () => mutateRevoke(invitationId),
            },
        ]);
    }, [mutateRevoke, revokePending, selectedInvitation, t]);

    const renderInvitation = useCallback(
        (item: PresentedInvitation, index: number) => (
            <VStack key={`${rowScope}:invitations:${item.id}:row`}>
                {index > 0 ? <Box style={styles.divider} /> : null}
                <Pressable
                    accessibilityLabel={`${item.presentation.workspace_names.join(', ')}, ${t(`invitations.status.${item.presentation.status}`)}`}
                    delayLongPress={350}
                    onLongPress={
                        item.presentation.can_revoke ? () => setSelectedInvitation(item) : undefined
                    }
                >
                    <VStack
                        style={[styles.invitationRow, index > 0 ? styles.rowWithDivider : null]}
                    >
                        <HStack style={styles.badges}>
                            {item.invitation.workspaces.map((workspace) => (
                                <Box
                                    key={`${rowScope}:invitations:${item.id}:workspace:${workspace.workspace_id}`}
                                    style={styles.badge}
                                >
                                    <Text numberOfLines={1} style={styles.badgeText}>
                                        {workspace.name}
                                    </Text>
                                </Box>
                            ))}
                        </HStack>
                        <Text
                            style={[
                                styles.invitationMeta,
                                item.presentation.status === 'accepted'
                                    ? styles.statusAccepted
                                    : item.presentation.status === 'pending'
                                      ? styles.statusPending
                                      : item.presentation.status === 'revoked' ||
                                          item.presentation.status === 'expired'
                                        ? styles.statusTerminal
                                        : null,
                            ]}
                        >
                            {t(`invitations.status.${item.presentation.status}`)}
                        </Text>
                        <Text style={styles.invitationMeta}>
                            {new Date(item.presentation.created_at_unix * 1000).toLocaleString()} —{' '}
                            {new Date(item.presentation.expires_at_unix * 1000).toLocaleString()}
                        </Text>
                    </VStack>
                </Pressable>
            </VStack>
        ),
        [rowScope, t],
    );

    const dismissCreation = useCallback(() => {
        setPresentation(null);
        setResultMeasured(false);
        setCreationChoices(null);
        setSelectedWorkspaceIds(new Set());
        setSelectedRoleKey(null);
        resetCreate();
    }, [resetCreate]);

    // List authorization can be unavailable during revalidation. Keep the
    // modal mounted: its lifetime belongs to the identity/operation above,
    // not to the result of a background capability read.
    const listUnavailable =
        rows.length === 0 &&
        !capabilities.isPending &&
        !principal.isPending &&
        (!capabilities.data?.can_view_invitations || !principal.data);

    const initialLoading =
        capabilities.isPending || principal.isPending || invitationsQuery.isPending;
    const visibleRows = rows;

    return (
        <Box style={styles.container}>
            <ScrollView
                style={styles.container}
                contentContainerStyle={styles.content}
                refreshControl={
                    <RefreshControl
                        refreshing={manualRefreshing}
                        tintColor={theme.colors.typography}
                        onRefresh={() => void refreshInvitations()}
                    />
                }
                showsVerticalScrollIndicator={false}
            >
                {listUnavailable ? (
                    <ScreenFeedback label={t('invitations.forbidden')} />
                ) : visibleRows.length > 0 ? (
                    <VStack testID="invitations-list" style={styles.listCard}>
                        {visibleRows.map(renderInvitation)}
                    </VStack>
                ) : (
                    <VStack style={styles.state}>
                        {initialLoading ? (
                            <>
                                <Spinner color={theme.colors.typography} />
                                <Text style={styles.stateText}>{t('invitations.loading')}</Text>
                            </>
                        ) : (
                            <Text
                                accessibilityRole={invitationsQuery.isError ? 'alert' : undefined}
                                style={invitationsQuery.isError ? styles.error : styles.stateText}
                            >
                                {invitationsQuery.isError
                                    ? t('invitations.loadFailed')
                                    : t('invitations.empty')}
                            </Text>
                        )}
                    </VStack>
                )}
                {!listUnavailable && invitationsQuery.hasNextPage ? (
                    <Box style={styles.footer}>
                        <Button
                            type="link"
                            title={t('invitations.loadMore')}
                            loading={invitationsQuery.isFetchingNextPage}
                            onPress={() => void invitationsQuery.fetchNextPage()}
                        />
                    </Box>
                ) : null}
            </ScrollView>

            <ActionsSheet
                open={selectedInvitation !== null}
                onClose={() => setSelectedInvitation(null)}
            >
                <VStack>
                    <MenuItem
                        Icon={Trash2}
                        title={t('invitations.revoke')}
                        variant="destructive"
                        disabled={revokePending}
                        last
                        onPress={confirmRevoke}
                    />
                </VStack>
            </ActionsSheet>

            <BottomSheetModal
                ref={creationSheetRef}
                backdropComponent={(props) => (
                    <Backdrop {...props} pressBehavior={transitionPending ? 'none' : 'close'} />
                )}
                handleComponent={(props) => (
                    <Handle
                        {...props}
                        title={
                            showingResult
                                ? t('invitations.presentationTitle')
                                : t('invitations.create')
                        }
                        closeButton={!transitionPending}
                        handleClose={() => creationSheetRef.current?.dismiss()}
                    />
                )}
                onDismiss={dismissCreation}
                enablePanDownToClose={!transitionPending}
                stackBehavior="push"
                topInset={rt.insets.top + theme.space(5)}
                backgroundStyle={styles.sheetBackground}
                handleStyle={styles.sheetHandle}
                handleIndicatorStyle={styles.sheetHandleIndicator}
            >
                <BottomSheetScrollView contentContainerStyle={styles.sheetContent}>
                    <View style={showingResult ? { minHeight: formHeight } : undefined}>
                        {presentation ? (
                            <View
                                onLayout={(event) => {
                                    if (event.nativeEvent.layout.height > 0)
                                        setResultMeasured(true);
                                }}
                                style={
                                    !showingResult
                                        ? { position: 'absolute', left: 0, right: 0, opacity: 0 }
                                        : undefined
                                }
                                pointerEvents={showingResult ? 'auto' : 'none'}
                                accessibilityElementsHidden={!showingResult}
                                importantForAccessibility={
                                    showingResult ? 'auto' : 'no-hide-descendants'
                                }
                            >
                                <VStack style={styles.presentation}>
                                    <CredentialPresentation
                                        onCopy={(value) =>
                                            copyAdministrationActivation(
                                                presentation.operationGeneration,
                                                value,
                                            )
                                        }
                                        qrModules={presentation.qr_modules}
                                        qrWidth={presentation.qr_width}
                                        qrAccessibilityLabel={t('invitations.qrLabel')}
                                        description={t('invitations.presentationDescription')}
                                        link={{
                                            value: presentation.canonical_uri,
                                            label: t('devices.linkLabel', { ns: 'gateway' }),
                                            copyAccessibilityLabel: t('invitations.copyLink'),
                                            copiedAccessibilityLabel: t('invitations.copied'),
                                            kind: 'link',
                                        }}
                                    />
                                    <Button
                                        title={t('invitations.done')}
                                        onPress={() => creationSheetRef.current?.dismiss()}
                                    />
                                </VStack>
                            </View>
                        ) : null}
                        {!showingResult ? (
                            <View
                                onLayout={(event) => setFormHeight(event.nativeEvent.layout.height)}
                            >
                                <VStack style={styles.creation}>
                                    <VStack style={styles.roleSelector}>
                                        <Label>{t('invitations.role')}</Label>
                                        <HStack style={styles.roleOptions}>
                                            {(creationChoices?.roles ?? invitationRoleOptions).map(
                                                (option) => {
                                                    const selected =
                                                        selectedRoleKey === option.role.key;
                                                    return (
                                                        <Pressable
                                                            key={option.role.key}
                                                            accessibilityRole="radio"
                                                            accessibilityState={{
                                                                selected,
                                                                disabled: transitionPending,
                                                            }}
                                                            disabled={transitionPending}
                                                            onPress={() =>
                                                                setSelectedRoleKey(option.role.key)
                                                            }
                                                            style={[
                                                                styles.roleOption,
                                                                selected
                                                                    ? styles.roleOptionSelected
                                                                    : styles.roleOptionIdle,
                                                            ]}
                                                        >
                                                            <Text
                                                                style={
                                                                    selected
                                                                        ? styles.roleOptionTextSelected
                                                                        : styles.roleOptionText
                                                                }
                                                            >
                                                                {option.role.display_name}
                                                            </Text>
                                                        </Pressable>
                                                    );
                                                },
                                            )}
                                        </HStack>
                                    </VStack>
                                    <WorkspaceToggleSelector
                                        label={t('invitations.workspaces')}
                                        workspaces={creationChoices?.workspaces ?? workspaces}
                                        selectedWorkspaceIds={selectedWorkspaceIds}
                                        disabled={transitionPending}
                                        onToggle={toggleWorkspace}
                                    />
                                    {createError ? (
                                        <Text accessibilityRole="alert" style={styles.error}>
                                            {t('invitations.actionFailed')}
                                        </Text>
                                    ) : null}
                                    <Button
                                        title={t('invitations.create')}
                                        disabled={
                                            selectedWorkspaceIds.size === 0 ||
                                            !selectedRoleKey ||
                                            transitionPending
                                        }
                                        loading={transitionPending}
                                        onPress={createInvitation}
                                    />
                                </VStack>
                            </View>
                        ) : null}
                    </View>
                </BottomSheetScrollView>
            </BottomSheetModal>
        </Box>
    );
};

const ScreenFeedback = ({ label }: { label: string }) => (
    <Box style={styles.container}>
        <VStack style={styles.state}>
            <Text style={styles.stateText}>{label}</Text>
        </VStack>
    </Box>
);

const styles = StyleSheet.create((theme, rt) => ({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    content: {
        ...theme.screenContentPadding('child'),
        paddingHorizontal: rt.insets.left + theme.space(4),
        paddingRight: rt.insets.right + theme.space(4),
        gap: theme.space(5),
    },
    listCard: {
        backgroundColor: theme.colors.muted,
        borderRadius: theme.radius['4xl'],
        padding: theme.space(5),
        gap: theme.space(3),
    },
    invitationRow: {
        gap: theme.space(2),
    },
    rowWithDivider: {
        paddingTop: theme.space(3),
    },
    badges: {
        flexWrap: 'wrap',
        gap: theme.space(1),
    },
    badge: {
        minHeight: theme.space(7),
        maxWidth: '100%',
        justifyContent: 'center',
        paddingHorizontal: theme.space(2.5),
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: theme.colors.border,
        borderRadius: theme.radius.full,
    },
    badgeText: {
        color: theme.colors.typography,
        ...theme.fontSize['2xs'],
        opacity: 0.8,
    },
    invitationMeta: {
        color: theme.colors.typography,
        ...theme.fontSize.xs,
        opacity: 0.6,
    },
    statusAccepted: {
        color: theme.colors.lime[400],
        opacity: 1,
    },
    statusPending: {
        color: theme.colors.warningText,
        opacity: 1,
    },
    statusTerminal: {
        color: theme.colors.dangerText,
        opacity: 1,
    },
    divider: {
        height: StyleSheet.hairlineWidth,
        backgroundColor: theme.colors.border,
    },
    state: {
        minHeight: theme.space(40),
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.space(2),
        paddingHorizontal: theme.space(4),
    },
    stateText: {
        color: theme.colors.typography,
        ...theme.fontSize.sm,
        textAlign: 'center',
        opacity: 0.65,
    },
    error: {
        color: theme.colors.dangerText,
        ...theme.fontSize.sm,
        textAlign: 'center',
    },
    footer: {
        alignItems: 'center',
        paddingVertical: theme.space(4),
    },
    sheetBackground: {
        backgroundColor:
            rt.themeName === 'dark' ? theme.colors.neutral[925] : theme.colors.background,
        borderTopRightRadius: theme.radius['4xl'],
        borderTopLeftRadius: theme.radius['4xl'],
    },
    sheetHandle: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        borderTopRightRadius: theme.radius['4xl'],
        borderTopLeftRadius: theme.radius['4xl'],
    },
    sheetHandleIndicator: {
        backgroundColor: theme.colors.typography,
        opacity: 0.2,
    },
    sheetContent: {
        paddingHorizontal: theme.space(5),
        paddingTop: theme.sheetHeaderHeight(),
        paddingBottom: rt.insets.bottom + theme.space(5),
    },
    creation: {
        gap: theme.space(1.5),
    },
    roleSelector: {
        alignItems: 'center',
        gap: theme.space(1.5),
        paddingBottom: theme.space(3),
    },
    roleOptions: {
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: theme.space(1.5),
    },
    roleOption: {
        minHeight: theme.space(10),
        justifyContent: 'center',
        paddingHorizontal: theme.space(4),
        borderRadius: theme.radius.full,
    },
    roleOptionIdle: {
        backgroundColor: 'transparent',
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: theme.colors.border,
    },
    roleOptionSelected: {
        backgroundColor: theme.colors.typography,
    },
    roleOptionText: {
        color: theme.colors.typography,
        opacity: 0.8,
        ...theme.fontSize.default,
    },
    roleOptionTextSelected: {
        color: theme.colors.background,
        opacity: 1,
        ...theme.fontSize.default,
    },
    presentation: {
        gap: theme.space(5),
    },
}));

export default InvitationsSettingsScreen;
