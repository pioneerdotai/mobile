/* eslint-disable */

export type ArtifactKind =
  | 'file'
  | 'text'
  | 'image'
  | 'audio'
  | 'video'
  | 'pdf'
  | 'spreadsheet'
  | 'archive'
  | 'json'
  | 'generated_image'
  | 'screenshot'
  | 'workspace_file'
  | 'directory_manifest'
  | 'unknown';
export type ArtifactProjectionKind = 'plain_text' | 'thumbnail' | 'json_summary' | 'pdf_text';
export type ArtifactProjectionStatus = 'pending' | 'ready' | 'failed' | 'stale';
export type ArtifactStatus = 'ready' | 'pending' | 'quarantined' | 'deleted' | 'missing_external_source' | 'failed';
export type ComposerAttachmentKind = 'Image' | 'File' | 'Audio' | 'Video';
export type ComposerAttachmentUploadState =
  | ('Local' | 'Uploading')
  | {
      Uploaded: {
        artifact: ArtifactRef;
        [k: string]: unknown;
      };
    }
  | {
      Failed: {
        error: string;
        [k: string]: unknown;
      };
    };
export type TurnCapabilityKind =
  | {
      appId: string;
      expectedRevision: number;
      type: 'app';
    }
  | {
      expectedRevision: number;
      pluginId: string;
      type: 'plugin';
    }
  | {
      packId?: SkillPackId | null;
      skillId: SkillId;
      type: 'skill';
    }
  | {
      packId: SkillPackId;
      type: 'skillPack';
    }
  | {
      name: string;
      scopeKind: McpScopeKind;
      type: 'mcpServer';
    }
  | {
      rawToolName: string;
      scopeKind: McpScopeKind;
      serverName: string;
      type: 'mcpTool';
    };
export type SkillPackId = string;
export type SkillId = string;
export type McpScopeKind = 'workspace' | 'user';
export type AgentExecutionBackend =
  | {
      provider: string;
      type: 'apiProvider';
      [k: string]: unknown;
    }
  | {
      runtime_id: string;
      runtime_kind: CLIAgentRuntimeKind;
      type: 'cliAgentRuntime';
      [k: string]: unknown;
    }
  | {
      runtime_id: string;
      type: 'acpAgentRuntime';
      [k: string]: unknown;
    };
export type CLIAgentRuntimeKind = 'codex' | 'claude' | 'opencode' | 'acp';
export type ThreadMode = ('Message' | 'Agent' | 'Image' | 'Video' | 'Speech') | 'Chat';
export type TurnPermissionMode = 'full_access' | 'auto_accept_edits' | 'supervised';
export type UserInput =
  | {
      type: 'speechVoice';
      voice: string;
      [k: string]: unknown;
    }
  | {
      attachment: AppContextAttachment;
      type: 'appContext';
      [k: string]: unknown;
    }
  | {
      text: string;
      textElements?: TextElement[];
      type: 'text';
      [k: string]: unknown;
    }
  | {
      type: 'image';
      url: string;
      [k: string]: unknown;
    }
  | {
      path: string;
      type: 'localImage';
      [k: string]: unknown;
    }
  | {
      type: 'file';
      url: string;
      [k: string]: unknown;
    }
  | {
      path: string;
      type: 'localFile';
      [k: string]: unknown;
    }
  | {
      type: 'audio';
      url: string;
      [k: string]: unknown;
    }
  | {
      path: string;
      type: 'localAudio';
      [k: string]: unknown;
    }
  | {
      type: 'video';
      url: string;
      [k: string]: unknown;
    }
  | {
      path: string;
      type: 'localVideo';
      [k: string]: unknown;
    }
  | {
      artifactId: string;
      type: 'artifact';
      versionId?: string | null;
      [k: string]: unknown;
    }
  | {
      name: string;
      path: string;
      type: 'mention';
      [k: string]: unknown;
    };
export type SandboxMode = 'FullAccess';

export interface PreparedVoiceComposerSnapshot {
  attachments: PreparedComposerAttachment[];
  context: VoiceTurnContext;
  locked_attachment_count: number;
  locked_capability_count: number;
  uploaded_attachment_artifacts: (ArtifactRef | null)[];
  [k: string]: unknown;
}
export interface PreparedComposerAttachment {
  artifact?: ArtifactRef | null;
  attachment: ComposerAttachment;
  [k: string]: unknown;
}
export interface ArtifactRef {
  artifact_id: string;
  display_name: string;
  kind: ArtifactKind;
  mime_type?: string | null;
  preview?: ArtifactPreviewRef | null;
  sha256?: string | null;
  size_bytes?: number | null;
  status: ArtifactStatus;
  version_id?: string | null;
  [k: string]: unknown;
}
export interface ArtifactPreviewRef {
  artifact_id: string;
  blob_id?: string | null;
  mime_type?: string | null;
  projection_kind: ArtifactProjectionKind;
  sha256?: string | null;
  size_bytes?: number | null;
  status: ArtifactProjectionStatus;
  version_id: string;
  [k: string]: unknown;
}
export interface ComposerAttachment {
  file_name: string;
  kind: ComposerAttachmentKind;
  path: string;
  upload_state: ComposerAttachmentUploadState;
  [k: string]: unknown;
}
/**
 * Frozen non-audio composer context for voice turn materialization.
 *
 * `prepared_input` is for existing prepared `UserInput` references such as
 * artifacts/local attachment references. It must not contain the future voice
 * transcript; the gateway prepends the transcript as `UserInput::Text` after
 * successful transcription.
 */
export interface VoiceTurnContext {
  /**
   * Selected skills, MCP tools/servers and related turn capabilities.
   */
  capabilities?: TurnCapability[];
  cli_runtime_options?: TurnCLIRuntimeOptions | null;
  context_authority?: string | null;
  context_window?: number | null;
  execution_backend?: AgentExecutionBackend | null;
  mode?: ThreadMode | null;
  model?: string | null;
  model_provider?: string | null;
  /**
   * Agent permission profile for the eventual turn.
   *
   * This is not the platform microphone permission. Microphone permission
   * stays client/platform-local and is reported through voice status/errors.
   */
  permission_profile?: TurnPermissionProfileSelection | null;
  /**
   * Existing prepared composer inputs such as artifact/file references.
   *
   * This vector must not contain audio bytes or the future transcript. On
   * cancel, dropping this context must not create a turn; already completed
   * upload/cache side effects are handled by the existing attachment flow.
   */
  prepared_input?: UserInput[];
  reasoning?: TurnReasoningSelection | null;
  sandbox_policy?: SandboxPolicy | null;
  service_mode?: NativeServiceModeSelection | null;
  /**
   * Thread that receives the gateway-created turn after transcription.
   */
  thread_id: string;
  /**
   * Client-planned turn id reserved before any audio chunk is accepted.
   */
  turn_id: string;
  /**
   * Workspace active when the voice session starts.
   *
   * `TurnStartParams` is still thread-scoped; the gateway keeps the
   * workspace here to validate/session-route the frozen voice context.
   */
  workspace_id: string;
  [k: string]: unknown;
}
export interface TurnCapability {
  id: string;
  kind: TurnCapabilityKind;
  label?: string | null;
  [k: string]: unknown;
}
export interface TurnCLIRuntimeOptions {
  effort?: string | null;
  personality?: string | null;
  sandbox?: unknown;
  steer_if_active?: boolean | null;
  summary?: string | null;
  [k: string]: unknown;
}
export interface TurnPermissionProfileSelection {
  mode: TurnPermissionMode;
  [k: string]: unknown;
}
export interface AppContextAttachment {
  appId: string;
  appName: string;
  context?: AppContextData | null;
  [k: string]: unknown;
}
export interface AppContextData {
  data: {
    [k: string]: unknown;
  };
  label: string;
}
export interface TextElement {
  byte_range: ByteRange;
  placeholder?: string | null;
  [k: string]: unknown;
}
export interface ByteRange {
  end: number;
  start: number;
  [k: string]: unknown;
}
export interface TurnReasoningSelection {
  /**
   * String-valued because CLI runtimes may advertise efforts newer than
   * Pioneer API-provider adapters understand.
   */
  effort: string;
  [k: string]: unknown;
}
export interface SandboxPolicy {
  mode: SandboxMode;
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
