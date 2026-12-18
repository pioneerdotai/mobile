/* eslint-disable */

export type SidebarNodeId =
  | {
      id: string;
      kind: 'thread';
      [k: string]: unknown;
    }
  | {
      id: string;
      kind: 'folder';
      [k: string]: unknown;
    }
  | {
      id: string;
      kind: 'agents_document';
      [k: string]: unknown;
    };
export type ThreadTreeLoadState = 'pending' | 'ready' | 'failed';
export type ThreadAgentsDocStatus = 'draft' | 'active' | 'archived';
export type ThreadMode = ('Message' | 'Agent' | 'Image' | 'Video' | 'Speech') | 'Chat';
export type PersistedActorRef =
  | {
      id: PrincipalId;
      kind: 'principal';
      [k: string]: unknown;
    }
  | {
      id: AgentExecutionId;
      kind: 'agent_execution';
      [k: string]: unknown;
    }
  | {
      kind: 'system';
      [k: string]: unknown;
    };
export type PrincipalId = string;
export type AgentExecutionId = string;
export type AgentIdentityId = string;
export type AgentIdentitySourceKind = 'native_agent' | 'cli_runtime_instance' | 'ephemeral';
export type CLIAgentRuntimeKind = 'codex' | 'claude' | 'opencode' | 'acp';
export type ThreadStatus = 'Active' | 'Idle' | 'Closed';
export type PermissionBehavior = 'allow' | 'ask' | 'deny';
export type TurnPermissionMode = 'full_access' | 'auto_accept_edits' | 'supervised';
export type TurnPermissionProfileSource =
  'composer' | 'defaulted' | 'inherited_from_parent_turn' | 'task_permission_cap' | 'system';
export type PromptManifestDiagnosticCode =
  | 'missing_file'
  | 'file_read_error'
  | 'file_truncated'
  | 'total_budget_truncated'
  | 'file_filtered_by_profile'
  | 'dynamic_section_truncated'
  | 'dynamic_section_omitted'
  | 'hook_diagnostic'
  | 'hook_best_effort_failed'
  | 'capability_rejected';
export type PromptManifestHookPhase =
  'turn_pre_prompt_context' | 'turn_pre_prompt_compile' | 'runtime_turn_pre_context';
export type PromptManifestHookContributionKind =
  'prompt_context' | 'thread_context' | 'prompt_section' | 'prompt_manifest_diagnostic' | 'runtime_failure';
export type PromptManifestHookTruncation = 'none' | 'hook' | 'prompt' | 'hook_and_prompt' | 'unknown';
export type PromptManifestProfile = 'assistant_full' | 'assistant_minimal' | 'assistant_none' | 'cli_runtime';
export type TurnStatus = 'InProgress' | 'Completed' | 'Failed' | 'Interrupted' | 'Blocked';
/**
 * User-selectable visibility for ordinary user threads.
 *
 * Internal task/system threads deliberately have no public selectable value.
 */
export type ThreadVisibility = 'private' | 'workspace';

export interface ThreadTreePublication {
  actions?: {
    [k: string]: DirectoryActionPublication;
  };
  changes: SidebarChangeSet;
  error?: string | null;
  load?: ThreadTreeLoadReceipt | null;
  loading: boolean;
  revision: number;
  snapshot: ThreadTreeSnapshot;
  [k: string]: unknown;
}
export interface DirectoryActionPublication {
  error?: string | null;
  generation: number;
  pending: boolean;
  revision: number;
  [k: string]: unknown;
}
export interface SidebarChangeSet {
  changed: SidebarNodeId[];
  removed: SidebarNodeId[];
  reordered_folders: string[];
  [k: string]: unknown;
}
/**
 * Evidence from the existing directory request owner. Local unread/metadata
 * projections may change `loading`, but cannot complete a full-tree request.
 */
export interface ThreadTreeLoadReceipt {
  generation: number;
  state: ThreadTreeLoadState;
  [k: string]: unknown;
}
export interface ThreadTreeSnapshot {
  agents_doc_summaries_by_folder_key: {
    [k: string]: ThreadAgentsDocSummary;
  };
  child_folder_ids_by_parent_id: {
    [k: string]: string[];
  };
  folders_by_id: {
    [k: string]: ThreadFolder;
  };
  pioneer_avatar?: PioneerAvatar | null;
  placements_by_thread_id: {
    [k: string]: ThreadPlacement;
  };
  running_task_folder_ids?: string[];
  /**
   * Authorized task activity, independent of conversation/selection state.
   */
  running_task_thread_ids?: string[];
  thread_ids_by_folder_id: {
    [k: string]: string[];
  };
  thread_sections?: ThreadSections;
  threads_by_id: {
    [k: string]: Thread;
  };
  unread: ThreadUnreadSummary[];
  /**
   * Unread messages in each folder and all descendants, including zero totals.
   */
  unread_by_folder_id: {
    [k: string]: number;
  };
  workspace_id: string;
}
export interface ThreadAgentsDocSummary {
  char_count: number;
  content_sha256: string;
  folder_id?: string | null;
  id: string;
  status: ThreadAgentsDocStatus;
  updated_at: number;
  version: number;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ThreadFolder {
  created_at: number;
  id: string;
  name: string;
  parent_folder_id?: string | null;
  updated_at: number;
  workspace_id: string;
  [k: string]: unknown;
}
export interface PioneerAvatar {
  animated_revision: string;
  rest_frame?: PioneerAvatarFrame | null;
  static_revision: string;
  [k: string]: unknown;
}
export interface PioneerAvatarFrame {
  offset_x_milli: number;
  offset_y_milli: number;
  scale_milli: number;
  [k: string]: unknown;
}
export interface ThreadPlacement {
  folder_id?: string | null;
  thread_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ThreadSections {
  need_attention: string[];
  recent: string[];
  rows: {
    [k: string]: ThreadSectionEntry;
  };
  working: string[];
  [k: string]: unknown;
}
export interface ThreadSectionEntry {
  has_running_tasks: boolean;
  last_activity_at?: number | null;
  thread: Thread;
  unread_count: number;
  [k: string]: unknown;
}
export interface Thread {
  agent_nickname?: string | null;
  agent_role?: string | null;
  context_authority?: string | null;
  /**
   * Manual Native/API choice from this thread's latest admitted conversation.
   */
  context_window?: number | null;
  created_at: number;
  id: string;
  mode: ThreadMode;
  model: string;
  model_provider: string;
  name?: string | null;
  origin_kind?: ('task_run' | 'system' | 'pioneer') | 'collaborative' | 'direct_message' | 'user';
  preview: string;
  /**
   * Immutable author of the Turn that owns `preview`. Thread trees and
   * notifications must not pair preview text with the latest responding
   * execution or reconstruct this value from mutable agent settings.
   */
  preview_author?: TurnAuthorSnapshot | null;
  reasoning_effort?: string | null;
  service_mode?: NativeServiceModeSelection | null;
  sidebar_visibility?: 'visible' | 'hidden';
  status: ThreadStatus;
  turns: Turn[];
  updated_at: number;
  visibility?: ThreadVisibility | null;
  workspace_id: string;
  [k: string]: unknown;
}
export interface TurnAuthorSnapshot {
  actor: PersistedActorRef;
  /**
   * Full immutable identity presentation for an agent-authored Turn.  This
   * is carried with the Turn instead of being reconstructed from mutable
   * identity/runtime state. Non-agent actors leave it absent.
   */
  agent?: AgentPresentationSnapshot | null;
  avatar_revision?: string | null;
  /**
   * CLI provider identity projected from persisted execution bindings, independent of artwork.
   */
  cli_runtime_kind?: CLIAgentRuntimeKind | null;
  display_name: string;
  nickname: string;
  [k: string]: unknown;
}
export interface AgentPresentationSnapshot {
  agent_execution_id: AgentExecutionId;
  agent_identity_id: AgentIdentityId;
  avatar_revision?: string | null;
  display_name: string;
  identity_source_kind: AgentIdentitySourceKind;
  identity_source_revision: number;
  nickname: string;
  role_label?: string | null;
  [k: string]: unknown;
}
/**
 * Explicit choice uses the existing endpoint/credential/model authority proof.
 * Absence means Standard; Inherit belongs to the enclosing model selection.
 */
export interface NativeServiceModeSelection {
  authority: string;
  id: string;
}
export interface Turn {
  author?: TurnAuthorSnapshot | null;
  error?: string | null;
  id: string;
  mentions?: TurnMention[];
  message_deleted?: boolean;
  message_revision?: number;
  mode?: ('Message' | 'Agent' | 'Image' | 'Video' | 'Speech') | 'Chat';
  origin?: 'user' | 'scheduled_task' | 'detached_task' | 'attached_task' | 'task_delivery';
  permission_profile: TurnPermissionProfileSnapshot;
  prompt_manifest?: PromptManifest | null;
  reply_to_turn_id?: string | null;
  status: TurnStatus;
  turn_kind?: 'conversation' | 'task_run';
  /**
   * Immutable owner of the admitted work; absent historical wire values own their turn.
   */
  work_owner?: 'turn' | 'detached_task';
  [k: string]: unknown;
}
export interface TurnMention {
  nickname: string;
  principal_id: PrincipalId;
  [k: string]: unknown;
}
export interface TurnPermissionProfileSnapshot {
  effective_policy: ToolPermissionPolicySnapshot;
  mode: TurnPermissionMode;
  source: TurnPermissionProfileSource;
  [k: string]: unknown;
}
export interface ToolPermissionPolicySnapshot {
  agent_action: PermissionBehavior;
  allowed_paths?: string[];
  /**
   * See `allowed_tools_restricted`.  A restricted empty path set is a
   * durable deny-all result, while an unrestricted empty set is the legacy
   * wildcard.
   */
  allowed_paths_restricted?: boolean;
  allowed_tools?: string[];
  /**
   * `allowed_tools = []` historically means "no allow-list".  This bit
   * preserves the distinct result of intersecting two disjoint allow-lists:
   * a restricted empty set must deny every tool rather than reopen all of
   * them.
   */
  allowed_tools_restricted?: boolean;
  computer_use: PermissionBehavior;
  default_behavior: PermissionBehavior;
  denied_tools?: string[];
  dynamic_skill_tool: PermissionBehavior;
  file_read: PermissionBehavior;
  file_write: PermissionBehavior;
  mcp_read: PermissionBehavior;
  mcp_write_or_unknown: PermissionBehavior;
  memory_write: PermissionBehavior;
  network: PermissionBehavior;
  shell_command: PermissionBehavior;
  task_subagent: PermissionBehavior;
  [k: string]: unknown;
}
export interface PromptManifest {
  compiler_version: string;
  diagnostics?: PromptManifestDiagnostic[];
  fingerprint_dynamic: string;
  fingerprint_full: string;
  fingerprint_stable: string;
  hook_sources?: PromptManifestHookSourceEntry[];
  profile: PromptManifestProfile;
  section_ids?: string[];
  [k: string]: unknown;
}
export interface PromptManifestDiagnostic {
  code: PromptManifestDiagnosticCode;
  file?: string | null;
  hook_source?: PromptManifestHookSource | null;
  message: string;
  section_id?: string | null;
  [k: string]: unknown;
}
export interface PromptManifestHookSource {
  contribution_hash?: string | null;
  contribution_id?: string | null;
  hook_id: string;
  phase: PromptManifestHookPhase;
  subscription_id: string;
  [k: string]: unknown;
}
export interface PromptManifestHookSourceEntry {
  contribution_kind: PromptManifestHookContributionKind;
  priority?: number | null;
  section_id?: string | null;
  source: PromptManifestHookSource;
  source_count?: number | null;
  truncation: PromptManifestHookTruncation;
  [k: string]: unknown;
}
export interface ThreadUnreadSummary {
  thread_id: string;
  unread_count: number;
  [k: string]: unknown;
}
