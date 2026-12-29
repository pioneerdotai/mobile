import { threadOpening } from '@/services/telemetry/thread-opening';
import { threadSnapshot } from '@/hooks/use-active-thread-snapshot-query';
import { pioneerClient, mobileClientBinding } from '@/client';
import type {
    ClientActiveThreadClearResult,
    ClientActiveThreadOpenByIdRequest,
    ClientActiveThreadOpenRequest,
    ClientActiveThreadSendTextRequest,
    ClientActiveThreadSendTextResult,
    ClientActiveThreadSnapshot,
    ClientEnsureWorkspaceDraftRequest,
} from '@/client';

export const openActiveThread = async (
    request: ClientActiveThreadOpenRequest,
): Promise<ClientActiveThreadSnapshot> => {
    mobileClientBinding.scope({ kind: 'thread', thread_id: request.thread.id });
    const timing = threadOpening.bridge(request.thread.id);
    await pioneerClient.activeThreadOpen({ ...request, ...timing });
    threadOpening.bridgeEnd(timing.opening_key);
    mobileClientBinding.drain({ kind: 'thread', thread_id: request.thread.id });
    await mobileClientBinding.synchronize();
    const snapshot = threadSnapshot(request.thread.id);
    if (!snapshot) throw new Error('thread_open_stale');
    return snapshot;
};

export const openActiveThreadById = async (
    request: ClientActiveThreadOpenByIdRequest,
): Promise<ClientActiveThreadSnapshot> => {
    mobileClientBinding.scope({ kind: 'thread', thread_id: request.thread_id });
    const timing = threadOpening.bridge(request.thread_id);
    await pioneerClient.activeThreadOpenById({ ...request, ...timing });
    threadOpening.bridgeEnd(timing.opening_key);
    mobileClientBinding.drain({ kind: 'thread', thread_id: request.thread_id });
    await mobileClientBinding.synchronize();
    const snapshot = threadSnapshot(request.thread_id);
    if (!snapshot) throw new Error('thread_open_stale');
    return snapshot;
};

export const openOrCreateNewThread = async (
    request: ClientEnsureWorkspaceDraftRequest,
): Promise<ClientActiveThreadSnapshot> => {
    const timing = threadOpening.bridge('new');
    const id = await pioneerClient.activeThreadOpenOrCreateNew({ ...request, ...timing });
    threadOpening.bridgeEnd(timing.opening_key);
    mobileClientBinding.drain({ kind: 'thread', thread_id: id });
    await mobileClientBinding.synchronize();
    const snapshot = threadSnapshot(id);
    if (!snapshot) throw new Error('thread_open_stale');
    return snapshot;
};

export const sendActiveThreadText = async (
    request: ClientActiveThreadSendTextRequest,
): Promise<ClientActiveThreadSendTextResult> => {
    return pioneerClient.activeThreadSendText(request);
};

export const clearActiveThread = async (): Promise<ClientActiveThreadClearResult> => {
    return pioneerClient.activeThreadClear();
};
