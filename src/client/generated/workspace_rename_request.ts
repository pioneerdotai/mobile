/* eslint-disable */

export type WorkspaceRecentWindowUpdate =
  | {
      kind: 'inherit';
      [k: string]: unknown;
    }
  | {
      hours: number;
      kind: 'hours';
      [k: string]: unknown;
    };

export interface WorkspaceRenameRequest {
  action_in_progress?: boolean;
  name: string;
  recent_window?: WorkspaceRecentWindowUpdate | null;
  workspace_id: string;
  workspaces?: Workspace[];
}
export interface Workspace {
  created_at: number;
  id: string;
  is_active: boolean;
  is_current: boolean;
  name: string;
  recent_window_hours?: number | null;
  updated_at: number;
  [k: string]: unknown;
}
