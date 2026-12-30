import type { ComposerPublication } from './generated/composer_publication';

export const composerResourcesAvailable = (
    targets: ComposerPublication['targets'] | null | undefined,
) => {
    const saved = targets?.saved;
    return (
        !saved ||
        Boolean(
            saved.destination &&
            targets?.gateways.some(
                (gateway) =>
                    gateway.machine.id === saved.pair.gatewayId &&
                    gateway.supported &&
                    gateway.resources === true,
            ),
        )
    );
};

// A previous selection can still be published while its replacement loads.
export const selectedComposerModelDisplay = (
    composer: ComposerPublication | null,
    workspaceId: string | null | undefined,
) => {
    const display = composer?.model_display;
    const domain = composer?.draft.domain;
    if (
        !composer ||
        !display ||
        !domain ||
        display.identity.thread_id !== composer.thread_id ||
        display.identity.draft_id !== composer.draft_id ||
        display.key.workspace_id !== workspaceId ||
        display.key.provider !== domain.selected_provider ||
        display.key.model !== domain.selected_model ||
        (display.reasoning_effort ?? null) !== (domain.selected_reasoning_effort ?? null)
    )
        return null;
    return display;
};
