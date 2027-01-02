/* eslint-disable */

export interface WorkspacePushParams {
  epoch: string;
  inbox: boolean;
  inboxBadgeOnly?: boolean;
  /**
   * Existing exact keyset frontier; recovery preserves this loaded range.
   */
  inboxCursor?: string | null;
  /**
   * Loaded inbox identities, used to reconcile membership at bootstrap.
   */
  runIds?: string[];
  /**
   * Known metadata identities; indicators never discover or create threads.
   */
  threadIds?: string[];
  threadSections?: boolean;
  tree: boolean;
  workspaceId: string;
  [k: string]: unknown;
}
