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
