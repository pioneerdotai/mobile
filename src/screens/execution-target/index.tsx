import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useComposerTargetPicker } from '@/client/composer-target-picker';
import {
    ScreenScroll,
    SearchableOptionList,
    SelectorCard,
    SelectorError,
    SelectorRow,
    SelectorSeparator,
} from '@/components/thread/composer/selector';

const backToTarget = () => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/execution-target' });
};

export const ExecutionTargetScreen = () => {
    const { t } = useTranslation('threads');
    const picker = useComposerTargetPicker();
    if (!picker) return null;
    const { state, choose } = picker;
    const gatewayId = state.editing ? state.gateway : state.saved?.pair.gatewayId;
    const gateway = state.gateways.find((g) => g.machine.id === gatewayId);
    const gatewayName = gatewayId == null ? state.active_name : gateway?.machine.name;
    const workspaceName =
        gatewayId == null
            ? state.active_workspace
            : state.editing
              ? state.spaces.find((space) => space.id === state.workspace)?.name
              : state.saved?.workspace_name;
    const unavailable =
        state.failed ||
        (gatewayId != null &&
            !state.loading &&
            (!gateway?.supported || (state.editing && !state.spaces.length)));

    const open = (pathname: '/execution-target/gateway' | '/execution-target/workspace') => {
        // Saving ends the native edit session. Start a new one for further choices.
        if (state.editing || choose({ kind: 'open' })) router.push({ pathname });
    };

    return (
        <ScreenScroll>
            <SelectorCard>
                <SelectorRow
                    label={t('targetGateway')}
                    value={gatewayName ?? t('targetUnavailable')}
                    selected={Boolean(gatewayName)}
                    loading={state.loading && !gatewayName}
                    onPress={() => open('/execution-target/gateway')}
                />
                <SelectorSeparator />
                <SelectorRow
                    label={t('targetWorkspace')}
                    value={workspaceName || t('targetChoose')}
                    selected={Boolean(workspaceName)}
                    loading={state.loading && gatewayId != null}
                    disabled={
                        gatewayId == null ? !workspaceName : state.loading || !gateway?.supported
                    }
                    onPress={() => open('/execution-target/workspace')}
                />
            </SelectorCard>
            {unavailable ? <SelectorError>{t('targetUnavailable')}</SelectorError> : null}
        </ScreenScroll>
    );
};

export const ExecutionGatewayScreen = () => {
    const { t } = useTranslation('threads');
    const picker = useComposerTargetPicker();
    if (!picker) return null;
    const { state, choose } = picker;
    const selected = (state.editing ? state.gateway : state.saved?.pair.gatewayId) ?? null;
    const names = new Set([state.active_name]);
    const duplicates = new Set<string>();
    for (const { machine } of state.gateways) {
        if (names.has(machine.name)) duplicates.add(machine.name);
        names.add(machine.name);
    }
    const options = [
        { id: null, label: state.active_name, detail: state.active_address },
        ...state.gateways.map(({ machine, supported }) => ({
            id: machine.id,
            label: machine.name,
            detail: duplicates.has(machine.name) ? `${machine.os} · ${machine.id}` : machine.os,
            disabled: !supported,
        })),
    ];

    return (
        <SearchableOptionList
            options={options}
            selected={selected}
            onSelect={(id) => {
                const retry =
                    state.failed ||
                    (state.editing && !state.loading && id != null && !state.spaces.length);
                if (id === selected && !retry) return backToTarget();
                if (!state.editing && !choose({ kind: 'open' })) return;
                if (choose({ kind: 'gateway', gateway_id: id })) backToTarget();
            }}
            placeholder={t('targetSearchGateways')}
            emptyLabel={t('timelineNoSearchResults')}
            loading={state.loading}
            loadingLabel={t('targetLoadingGateways')}
            error={state.failed ? t('targetUnavailable') : null}
        />
    );
};

export const ExecutionWorkspaceScreen = () => {
    const { t } = useTranslation('threads');
    const picker = useComposerTargetPicker();
    if (!picker) return null;
    const { state, choose } = picker;
    const local = state.gateway == null;
    const options = local
        ? [{ id: null, label: state.active_workspace }]
        : state.spaces.map(({ id, name }) => ({ id, label: name }));

    return (
        <SearchableOptionList
            options={options}
            selected={state.workspace ?? null}
            onSelect={(id) => {
                if (id == null || choose({ kind: 'workspace', publication_id: id })) backToTarget();
            }}
            placeholder={t('targetSearchWorkspaces')}
            emptyLabel={t('timelineNoSearchResults')}
            loading={!local && state.loading}
            loadingLabel={t('targetLoadingWorkspaces')}
            error={!options.length ? t('targetUnavailable') : null}
        />
    );
};
