/* eslint-disable */

export interface TurnWorkItemsGetParams {
  threadId: string;
  turnId: string;
  workItemIds: string[];
  /**
   * Subset explicitly opened by the reader. Other rows are headers only.
   */
  detailIds?: string[];
  [k: string]: unknown;
}
