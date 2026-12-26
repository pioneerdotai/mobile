/* eslint-disable */

export type CLIRuntimeProviderSettingsPlan =
  | {
      Send: GatewaySettingsUpdatePlan;
    }
  | {
      Reject: CLIRuntimeProviderSettingsRejection;
    };
/**
 * Inherit is a real absence of an override. It never stores a resolved fallback.
 * The tagged value also distinguishes an explicit reset from an omitted update.
 */
export type GatewayModelSelection =
  | {
      source: 'inherit';
    }
  | {
      context_authority?: string | null;
      context_window?: number | null;
      instance: string;
      model: string;
      reasoning_effort?: string | null;
      service_mode?: NativeServiceModeSelection | null;
      source: 'explicit';
      transport: ModelSelectionTransport;
    };
export type ModelSelectionTransport = 'api' | 'codex' | 'claude' | 'opencode' | 'acp';
export type CLIAgentRuntimeKind = 'codex' | 'claude' | 'opencode' | 'acp';
export type GatewayRemoteAccessErrorKind =
  | 'invalid_settings'
  | 'missing_key'
  | 'missing_binary'
  | 'local_gateway_unavailable'
  | 'relay_resolve_failed'
  | 'relay_connect_failed'
  | 'tunnel_auth_failed'
  | 'process_exited'
  | 'unsupported_transport'
  | 'restart_limit_reached'
  | 'io'
  | 'unknown';
export type SelfImprovementStatusReason =
  | 'disabled'
  | 'model_unavailable'
  | 'worker_unavailable'
  | 'preparing'
  | 'no_new_sources'
  | 'awaiting_schedule'
  | 'analyzing'
  | 'finalizing'
  | 'pending'
  | 'recovering'
  | 'timeout'
  | 'output_limit'
  | 'invalid_response'
  | 'provider_error'
  | 'response_filtered'
  | 'no_candidate'
  | 'reviewer_rejected'
  | 'validation_rejected'
  | 'created'
  | 'updated'
  | 'rolled_back'
  | 'cancelled'
  | 'unknown';
export type SelfImprovementPhase =
  'disabled' | 'unavailable' | 'waiting' | 'running' | 'retrying' | 'failed' | 'no_change' | 'completed' | 'cancelled';
export type GatewayThreadEpisodicVectorProvider = 'openai' | 'openrouter' | 'vercel-ai-gateway' | 'local';
export type GatewayVoiceInputProvider = 'local';
export type CLIRuntimeProviderSettingsRejection =
  | ('MissingSettings' | 'EmptyId' | 'ShadowHomeMatchesHome')
  | {
      MissingRuntime: {
        runtime_id: string;
        [k: string]: unknown;
      };
    }
  | {
      InvalidId: {
        id: string;
        message: string;
        [k: string]: unknown;
      };
    }
  | {
      DuplicateId: {
        id: string;
        [k: string]: unknown;
      };
    }
  | {
      DuplicateDisplayName: {
        display_name: string;
        [k: string]: unknown;
      };
    }
  | {
      EmptyPath: {
        field: string;
        [k: string]: unknown;
      };
    }
  | {
      InvalidPath: {
        field: string;
        message: string;
        [k: string]: unknown;
      };
    }
  | {
      UnsupportedKind: {
        kind: CLIAgentRuntimeKind;
        [k: string]: unknown;
      };
    }
  | {
      InvalidCompactionModel: {
        message: string;
        [k: string]: unknown;
      };
    };

export interface GatewaySettingsUpdatePlan {
  snapshot: GatewaySettingsSnapshot;
  update: GatewaySettingsUpdate;
  [k: string]: unknown;
}
export interface GatewaySettingsSnapshot {
  cli_runtimes?: GatewayCliRuntimeSettings;
  general?: GatewayGeneralSettings;
  memory: GatewayMemorySettings;
  remote_access?: GatewayRemoteAccessSettings;
  self_improvement?: GatewaySelfImprovementSettings;
  /**
   * Read-only status of learning in the connection's workspace. Absent on older gateways.
   */
  self_improvement_status?: GatewaySelfImprovementStatus | null;
  thread_episodic?: GatewayThreadEpisodicSettings;
  voice_input?: GatewayVoiceInputSettings;
  [k: string]: unknown;
}
export interface GatewayCliRuntimeSettings {
  instances?: GatewayCliRuntimeInstanceSettings[];
  [k: string]: unknown;
}
export interface GatewayCliRuntimeInstanceSettings {
  binary_path: string;
  /**
   * Workspace override. Omission in updates preserves the stored value;
   * an explicit Inherit removes it without affecting other workspaces.
   */
  compaction_model?: GatewayModelSelection | null;
  display_name: string;
  enabled: boolean;
  /**
   * Follow executable availability on the Gateway until the user toggles this provider.
   */
  enabled_automatically?: boolean;
  home_path: string;
  id: string;
  kind: CLIAgentRuntimeKind;
  /**
   * Stable workspace nickname used by the direct AgentIdentity projection.
   * The default keeps old settings files readable; gateway validation owns
   * uniqueness and rejects an empty/duplicate value before activation.
   */
  nickname?: string;
  shadow_home_path?: string | null;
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
export interface GatewayGeneralSettings {
  /**
   * Inherit is a real absence of an override. It never stores a resolved fallback.
   * The tagged value also distinguishes an explicit reset from an omitted update.
   */
  compaction_model?:
    | {
        source: 'inherit';
      }
    | {
        context_authority?: string | null;
        context_window?: number | null;
        instance: string;
        model: string;
        reasoning_effort?: string | null;
        service_mode?: NativeServiceModeSelection | null;
        source: 'explicit';
        transport: ModelSelectionTransport;
      };
  /**
   * Inherit is a real absence of an override. It never stores a resolved fallback.
   * The tagged value also distinguishes an explicit reset from an omitted update.
   */
  decision_model?:
    | {
        source: 'inherit';
      }
    | {
        context_authority?: string | null;
        context_window?: number | null;
        instance: string;
        model: string;
        reasoning_effort?: string | null;
        service_mode?: NativeServiceModeSelection | null;
        source: 'explicit';
        transport: ModelSelectionTransport;
      };
  keepawake?: boolean;
  model_catalog?: GatewayModelCatalogSettings;
  telemetry_enabled?: boolean;
  [k: string]: unknown;
}
export interface GatewayModelCatalogSettings {
  catalog_available?: boolean;
  proxy_configured?: boolean;
  /**
   * Credential-free display URL. Userinfo, query, and fragment are removed.
   */
  proxy_url?: string | null;
  [k: string]: unknown;
}
export interface GatewayMemorySettings {
  background_extraction_enabled: boolean;
  debug_trace_enabled: boolean;
  enabled: boolean;
  proactive_writes_enabled: boolean;
  proactive_writes_model?: GatewayMemoryModelSelection;
  strict_diagnostics_enabled: boolean;
  tools_enabled: boolean;
  [k: string]: unknown;
}
export interface GatewayMemoryModelSelection {
  model?: string | null;
  model_provider?: string | null;
  source?: 'thread' | 'custom';
  [k: string]: unknown;
}
export interface GatewayRemoteAccessSettings {
  enabled?: boolean;
  has_key?: boolean;
  server?: string | null;
  service_name?: string | null;
  status?: GatewayRemoteAccessStatusSnapshot;
  transport?: 'tcp' | 'tls' | 'noise' | 'websocket';
  [k: string]: unknown;
}
export interface GatewayRemoteAccessStatusSnapshot {
  error_kind?: GatewayRemoteAccessErrorKind | null;
  message?: string | null;
  /**
   * Present only for the currently authenticated relay connection.
   */
  public_base_url?: string | null;
  state?: 'disabled' | 'starting' | 'connected' | 'reconnecting' | 'failed' | 'stopped';
  updated_at_unix?: number | null;
  [k: string]: unknown;
}
/**
 * Effective Self-improvement settings for the workspace bound to this RPC connection.
 */
export interface GatewaySelfImprovementSettings {
  default_model?: GatewaySelfImprovementModelSelection | null;
  enabled?: boolean;
  reviewer_model?: GatewaySelfImprovementModelSelection | null;
}
export interface GatewaySelfImprovementModelSelection {
  model: string;
  provider: string;
  /**
   * None delegates to the provider; `none` explicitly disables reasoning.
   */
  reasoning_effort?: string | null;
}
/**
 * Bounded operational projection; contains no history, prompts, or provider error payloads.
 */
export interface GatewaySelfImprovementStatus {
  last_result?: SelfImprovementStatusReason | null;
  last_run_at_unix?: number | null;
  next_retry_at_unix?: number | null;
  next_scheduled_at_unix?: number | null;
  observed_at_unix: number;
  phase: SelfImprovementPhase;
  progress?: SelfImprovementProgress | null;
  reason: SelfImprovementStatusReason;
  workspace_id: string;
  [k: string]: unknown;
}
export interface SelfImprovementProgress {
  processed_chunks: number;
  total_chunks: number;
  [k: string]: unknown;
}
export interface GatewayThreadEpisodicSettings {
  default_max_candidates: number;
  default_prompt_chars: number;
  enabled: boolean;
  index_batch_limit: number;
  indexing_enabled: boolean;
  max_attempts: number;
  max_candidate_work: number;
  max_hit_chars: number;
  max_prompt_chars: number;
  min_relevancy: number;
  min_results: number;
  recall_enabled: boolean;
  retry_base_delay_secs: number;
  retry_max_delay_secs: number;
  snippet_chars: number;
  vector_search?: GatewayThreadEpisodicVectorSearchSettings;
  [k: string]: unknown;
}
export interface GatewayThreadEpisodicVectorSearchSettings {
  downloaded_bytes?: number | null;
  embedding_dimension?: number | null;
  embedding_normalized?: boolean;
  enabled?: boolean;
  local_model?: string | null;
  local_model_status?: 'not_selected' | 'unknown' | 'missing' | 'downloading' | 'installed' | 'failed';
  model?: string | null;
  provider?: GatewayThreadEpisodicVectorProvider | null;
  provider_key?: GatewayThreadEpisodicVectorProviderKeyStatus;
  refill_status?: 'disabled' | 'unknown' | 'required' | 'running' | 'complete' | 'failed';
  total_bytes?: number | null;
  use_search_instructions?: boolean;
  [k: string]: unknown;
}
export interface GatewayThreadEpisodicVectorProviderKeyStatus {
  present?: boolean;
  required?: boolean;
  [k: string]: unknown;
}
export interface GatewayVoiceInputSettings {
  enabled?: boolean;
  model?: string | null;
  provider?: GatewayVoiceInputProvider | null;
  runtime?: GatewayVoiceInputRuntimeSnapshot;
  transcribe_while_recording?: boolean;
  [k: string]: unknown;
}
export interface GatewayVoiceInputRuntimeSnapshot {
  downloaded_bytes?: number | null;
  effective_enabled?: boolean;
  error?: string | null;
  model?: string | null;
  phase?: 'disabled' | 'model_not_selected' | 'missing' | 'downloading' | 'installing' | 'loading' | 'ready' | 'failed';
  total_bytes?: number | null;
  [k: string]: unknown;
}
export interface GatewaySettingsUpdate {
  cli_runtimes?: GatewayCliRuntimeSettings1 | null;
  general?: GatewayGeneralSettingsUpdate | null;
  memory?: GatewayMemorySettings | null;
  remote_access?: GatewayRemoteAccessSettingsUpdate | null;
  /**
   * Self-improvement settings for the workspace bound to this RPC connection.
   */
  self_improvement?: GatewaySelfImprovementSettings1 | null;
  thread_episodic?: GatewayThreadEpisodicSettingsUpdate | null;
  voice_input?: GatewayVoiceInputSettingsUpdate | null;
  [k: string]: unknown;
}
export interface GatewayCliRuntimeSettings1 {
  instances?: GatewayCliRuntimeInstanceSettings[];
  [k: string]: unknown;
}
export interface GatewayGeneralSettingsUpdate {
  compaction_model?: GatewayModelSelection | null;
  decision_model?: GatewayModelSelection | null;
  keepawake?: boolean | null;
  model_catalog_proxy?: GatewayModelCatalogProxyUpdate | null;
  telemetry_enabled?: boolean | null;
  [k: string]: unknown;
}
export interface GatewayModelCatalogProxyUpdate {
  /**
   * `Some` configures/replaces the proxy; `None` clears it. The value is
   * consumed by Gateway's keystore layer and is never persisted in settings.
   */
  proxy_url?: string | null;
  [k: string]: unknown;
}
export interface GatewayRemoteAccessSettingsUpdate {
  clear_key?: boolean | null;
  enabled?: boolean | null;
  key?: string | null;
  server?: string | null;
  [k: string]: unknown;
}
export interface GatewaySelfImprovementSettings1 {
  default_model?: GatewaySelfImprovementModelSelection | null;
  enabled?: boolean;
  reviewer_model?: GatewaySelfImprovementModelSelection | null;
}
export interface GatewayThreadEpisodicSettingsUpdate {
  default_max_candidates?: number | null;
  default_prompt_chars?: number | null;
  enabled?: boolean | null;
  index_batch_limit?: number | null;
  indexing_enabled?: boolean | null;
  max_attempts?: number | null;
  max_candidate_work?: number | null;
  max_hit_chars?: number | null;
  max_prompt_chars?: number | null;
  min_relevancy?: number | null;
  min_results?: number | null;
  recall_enabled?: boolean | null;
  retry_base_delay_secs?: number | null;
  retry_max_delay_secs?: number | null;
  snippet_chars?: number | null;
  vector_search?: GatewayThreadEpisodicVectorSearchSettingsUpdate | null;
  [k: string]: unknown;
}
export interface GatewayThreadEpisodicVectorSearchSettingsUpdate {
  embedding_normalized?: boolean | null;
  enabled?: boolean | null;
  local_model?: string | null;
  model?: string | null;
  provider?: GatewayThreadEpisodicVectorProvider | null;
  use_search_instructions?: boolean | null;
  [k: string]: unknown;
}
export interface GatewayVoiceInputSettingsUpdate {
  enabled?: boolean | null;
  model?: string | null;
  provider?: GatewayVoiceInputProvider | null;
  retry_install?: boolean;
  transcribe_while_recording?: boolean | null;
  [k: string]: unknown;
}
