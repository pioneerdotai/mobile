/* eslint-disable */

export interface WorkspaceSwitchRequest {
  action_in_progress?: boolean;
  current_workspace_id?: string | null;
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
