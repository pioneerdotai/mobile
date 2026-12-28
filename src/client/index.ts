import type { MobileClientBridge } from './mobile-client-binding';
import {
    CLIENT_BINDING_SCHEMA_VERSION,
    configureMobileClientBindingBridge,
} from './mobile-client-binding';
import { pioneerClient } from './native';

const nativeMobileClientBridge: MobileClientBridge = {
    acquireScope: (scope) => {
        pioneerClient.clientScopeAcquire(scope);
    },
    releaseScope: (scope) => {
        pioneerClient.clientScopeRelease(scope);
    },
    shutdown: () => {
        void pioneerClient.clientShutdown().catch(() => console.warn('Client shutdown failed'));
    },
    waitForPublications: (sequence) => pioneerClient.clientWaitPublications(sequence),
    dispatch: (request) => pioneerClient.clientIntentDispatch(request),
    snapshot: (scope, afterRevision) =>
        pioneerClient.clientScopedSnapshot({
            schema_version: CLIENT_BINDING_SCHEMA_VERSION,
            scope,
            after_revision: afterRevision,
        }),
    changes: (scope, maximumItems, afterSequence) =>
        pioneerClient.clientChangeBatch({
            schema_version: CLIENT_BINDING_SCHEMA_VERSION,
            scope,
            maximum_items: maximumItems,
            after_sequence: afterSequence,
        }),
    completeEffect: (request) => pioneerClient.clientEffectComplete(request),
    cancelEffect: (request) => pioneerClient.clientEffectCancel(request),
    resnapshot: (scope, receivedPredecessor, lastAppliedSequence) =>
        pioneerClient.clientSequenceGapResnapshot({
            schema_version: CLIENT_BINDING_SCHEMA_VERSION,
            scope,
            received_predecessor: receivedPredecessor,
            last_applied_sequence: lastAppliedSequence,
        }),
};

configureMobileClientBindingBridge(nativeMobileClientBridge);

export * from './native';
export * from './mobile-client-binding';
export { PioneerClientNativeError } from './response';
