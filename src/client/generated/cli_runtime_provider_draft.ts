/* eslint-disable */

export type ModelSelectionTransport = 'api' | 'codex' | 'claude' | 'opencode' | 'acp';
export type CLIAgentRuntimeKind = 'codex' | 'claude' | 'opencode' | 'acp';
export type CLIRuntimeProviderDraftMode =
  | 'Create'
  | {
      Edit: {
        original_id: string;
        [k: string]: unknown;
      };
    }
  | {
      Duplicate: {
        source_id: string;
        [k: string]: unknown;
      };
    };

export interface CLIRuntimeProviderDraft {
  binary_path: string;
  /**
   * Whole override; Inherit explicitly clears it instead of persisting fallback.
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
  display_name: string;
  enabled: boolean;
  enabled_automatically?: boolean;
  home_path: string;
  id: string;
  kind: CLIAgentRuntimeKind;
  mode: CLIRuntimeProviderDraftMode;
  /**
   * Stable agent presentation nickname.  The UI does not expose this
   * field yet, but edits must preserve the gateway-owned value.
   */
  nickname?: string;
  shadow_home_path: string;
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
