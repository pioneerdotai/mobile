/* eslint-disable */

export type AdministrationRoute = 'Members' | 'Invitations';
export type AgentsDocEditorScope =
  | {
      kind: 'root';
      workspace_id: string;
      [k: string]: unknown;
    }
  | {
      folder_id: string;
      kind: 'folder';
      workspace_id: string;
      [k: string]: unknown;
    };
export type SemanticDestination =
  | {
      kind: 'apps';
      [k: string]: unknown;
    }
  | {
      app_id: string;
      component?: PluginComponentKey | null;
      kind: 'app';
      [k: string]: unknown;
    }
  | {
      kind: 'plugins';
      [k: string]: unknown;
    }
  | {
      component?: PluginComponentKey | null;
      kind: 'plugin';
      plugin_id: string;
      [k: string]: unknown;
    }
  | {
      kind: 'threads';
      [k: string]: unknown;
    }
  | {
      kind: 'agents_document';
      [k: string]: unknown;
    }
  | {
      filter: ProviderFilter;
      kind: 'providers';
      [k: string]: unknown;
    }
  | {
      kind: 'administration';
      route: AdministrationRoute;
      [k: string]: unknown;
    }
  | {
      kind: 'mcp';
      server_id?: string | null;
      [k: string]: unknown;
    }
  | {
      kind: 'skills';
      skill_id?: SkillId | null;
      [k: string]: unknown;
    }
  | {
      kind: 'settings';
      route: SettingsRoute;
      [k: string]: unknown;
    };
export type ProviderFilter = 'Api' | 'Connected' | 'Cli';
export type SkillId = string;
export type SettingsRoute = 'General' | 'LinkedGateways' | 'Account' | 'Memory' | 'SelfImprovement';

export interface ClientNavigationState {
  active_thread_id?: string | null;
  administration: AdministrationRoute;
  agents_document_scope?: AgentsDocEditorScope | null;
  destination: SemanticDestination;
  drafts: {
    [k: string]: string;
  };
  last_active: {
    [k: string]: string;
  };
  lineage: TaskThreadLineage[];
  mcp_server_id?: string | null;
  plugin_return?: SemanticDestination | null;
  providers?: ProviderFilter | null;
  settings: SettingsRoute;
  skill_id?: SkillId | null;
  workspace_id?: string | null;
  [k: string]: unknown;
}
export interface PluginComponentKey {
  kind: string;
  member_key: string;
}
export interface TaskThreadLineage {
  child_thread_id: string;
  parent_thread_id: string;
  title: string;
  workspace_id: string;
  [k: string]: unknown;
}
