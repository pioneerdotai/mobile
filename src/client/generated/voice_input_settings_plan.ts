/* eslint-disable */

export type VoiceInputSettingsPlan =
  | {
      kind: 'update';
      update: GatewaySettingsUpdate;
      [k: string]: unknown;
    }
  | {
      kind: 'needs_selection';
      [k: string]: unknown;
    }
  | {
      kind: 'noop';
      [k: string]: unknown;
    }
  | {
      kind: 'rejected';
      reason: VoiceInputSettingsPlanRejection;
      [k: string]: unknown;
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
export type GatewayThreadEpisodicVectorProvider = 'openai' | 'openrouter' | 'vercel-ai-gateway' | 'local';
export type GatewayVoiceInputProvider = 'local';
export type VoiceInputSettingsPlanRejection = 'invalid_provider' | 'missing_model' | 'retry_unavailable';

export interface GatewaySettingsUpdate {
  cli_runtimes?: GatewayCliRuntimeSettings | null;
  general?: GatewayGeneralSettingsUpdate | null;
  memory?: GatewayMemorySettings | null;
  remote_access?: GatewayRemoteAccessSettingsUpdate | null;
  /**
   * Self-improvement settings for the workspace bound to this RPC connection.
   */
  self_improvement?: GatewaySelfImprovementSettings | null;
  thread_episodic?: GatewayThreadEpisodicSettingsUpdate | null;
  voice_input?: GatewayVoiceInputSettingsUpdate | null;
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
export interface GatewayRemoteAccessSettingsUpdate {
  clear_key?: boolean | null;
  enabled?: boolean | null;
  key?: string | null;
  server?: string | null;
  [k: string]: unknown;
}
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
