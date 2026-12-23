/* eslint-disable */

export type ComposerDomainAction =
  | (
      | 'MarkAttachmentsUploading'
      | 'ClearReplyTarget'
      | 'ClearReasoningEffort'
      | 'ClearPayload'
      | 'SendSucceeded'
      | 'SendFailed'
    )
  | {
      SetAttachments: {
        attachments: ComposerAttachment[];
        [k: string]: unknown;
      };
    }
  | {
      AddAttachment: {
        attachment: ComposerAttachment;
        [k: string]: unknown;
      };
    }
  | {
      AddArtifactAttachment: {
        artifact: ArtifactRef;
        [k: string]: unknown;
      };
    }
  | {
      RemoveAttachmentAt: {
        index: number;
        [k: string]: unknown;
      };
    }
  | {
      RemoveAttachment: {
        path: string;
        [k: string]: unknown;
      };
    }
  | {
      MarkAttachmentsFailed: {
        error: string;
        [k: string]: unknown;
      };
    }
  | {
      ApplyUploadedAttachments: {
        artifacts: (ArtifactRef | null)[];
        [k: string]: unknown;
      };
    }
  | {
      SetCapabilities: {
        capabilities: ComposerCapability[];
        [k: string]: unknown;
      };
    }
  | {
      AddCapability: {
        capability: ComposerCapability;
        [k: string]: unknown;
      };
    }
  | {
      AddCapabilities: {
        capabilities: ComposerCapability[];
        [k: string]: unknown;
      };
    }
  | {
      ToggleMcpSelection: {
        key: string;
        server_rows: SelectableMcpCapability[];
        tool_rows: SelectableMcpCapability[];
        [k: string]: unknown;
      };
    }
  | {
      RemoveSkillSelection: {
        selection: ComposerSkillSelection;
        [k: string]: unknown;
      };
    }
  | {
      RemoveCapability: {
        id: string;
        [k: string]: unknown;
      };
    }
  | {
      RemoveCapabilityAt: {
        index: number;
        [k: string]: unknown;
      };
    }
  | {
      SetSkillSelections: {
        selections: ComposerSkillSelection[];
        [k: string]: unknown;
      };
    }
  | {
      ToggleSkillSelection: {
        picker: ComposerSkillPickerProjection;
        selection: ComposerSkillSelection;
        [k: string]: unknown;
      };
    }
  | {
      SetSpeechVoice: {
        voice: string;
        [k: string]: unknown;
      };
    }
  | {
      SetModeFromUser: {
        mode: ThreadMode;
        [k: string]: unknown;
      };
    }
  | {
      SetReplyTarget: {
        target: ComposerReplyTarget;
        [k: string]: unknown;
      };
    }
  | {
      SelectMention: {
        candidate: ComposerMentionCandidate;
        [k: string]: unknown;
      };
    }
  | {
      RemoveMention: {
        principal_id: PrincipalId;
        [k: string]: unknown;
      };
    }
  | {
      ReconcileMentionsWithText: {
        text: string;
        [k: string]: unknown;
      };
    }
  | {
      SetPermissionMode: {
        mode: TurnPermissionMode;
        [k: string]: unknown;
      };
    }
  | {
      SetModelSelectionFromUser: {
        capability_target?: ComposerCapabilityTarget | null;
        model?: string | null;
        provider?: string | null;
        [k: string]: unknown;
      };
    }
  | {
      SetReasoningEffortFromUser: {
        effort?: string | null;
        [k: string]: unknown;
      };
    }
  | {
      SyncResolvedModelSelection: {
        capability_target?: ComposerCapabilityTarget | null;
        selection?: ComposerModelSelection | null;
        [k: string]: unknown;
      };
    }
  | {
      ResetModelSelection: {
        capability_target?: ComposerCapabilityTarget | null;
        selection?: ComposerModelSelection | null;
        [k: string]: unknown;
      };
    }
  | {
      SyncCapabilityTarget: {
        provider?: string | null;
        target: ComposerCapabilityTarget;
        [k: string]: unknown;
      };
    }
  | {
      Reset: {
        defaults: ComposerDomainState;
        [k: string]: unknown;
      };
    };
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
export type ComposerCapabilityKind =
  | {
      App: {
        app_id: string;
        dark_icon?: ImageReference | null;
        expected_revision: number;
        icon?: ImageReference | null;
        [k: string]: unknown;
      };
    }
  | {
      Plugin: {
        expected_revision: number;
        icon?: ImageReference | null;
        plugin_id: string;
        [k: string]: unknown;
      };
    }
  | {
      Skill: {
        owner?: string | null;
        skill_id: SkillId;
        slug: string;
        source_kind: string;
        [k: string]: unknown;
      };
    }
  | {
      McpServer: {
        name: string;
        scope_kind: McpScopeKind;
        [k: string]: unknown;
      };
    }
  | {
      McpTool: {
        raw_tool_name: string;
        scope_kind: McpScopeKind;
        server_name: string;
        [k: string]: unknown;
      };
    };
export type SkillId = string;
export type McpScopeKind = 'workspace' | 'user';
export type McpCapabilityUnavailableReason =
  'DisabledByPolicy' | 'RuntimeUnavailable' | 'RuntimeNotReady' | 'NoToolCatalog';
export type ComposerSkillSelection =
  | {
      kind: 'skill';
      pack_id?: SkillPackId | null;
      skill_id: SkillId;
      [k: string]: unknown;
    }
  | {
      kind: 'skill_pack';
      pack_id: SkillPackId;
      [k: string]: unknown;
    };
export type SkillPackId = string;
export type SkillCapabilityUnavailableReason =
  | 'DisabledByPolicy'
  | {
      Inactive: {
        status_reason?: string | null;
        [k: string]: unknown;
      };
    };
export type ThreadMode = ('Message' | 'Agent' | 'Image' | 'Video' | 'Speech') | 'Chat';
export type PrincipalId = string;
export type TurnPermissionMode = 'full_access' | 'auto_accept_edits' | 'supervised';
export type ComposerCapabilityTargetKind = 'native' | 'cli';

export interface ComposerAttachment {
  file_name: string;
  kind: ComposerAttachmentKind;
  path: string;
  upload_state: ComposerAttachmentUploadState;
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
export interface ComposerCapability {
  id: string;
  kind: ComposerCapabilityKind;
  label: string;
  [k: string]: unknown;
}
/**
 * Immutable image reference. Published paths are authenticated Gateway storage links.
 */
export interface ImageReference {
  path: string;
  revision: string;
  [k: string]: unknown;
}
export interface SelectableMcpCapability {
  description: string;
  key: string;
  label: string;
  raw_tool_name?: string | null;
  scope_kind: McpScopeKind;
  selectable: boolean;
  server_id: string;
  server_name: string;
  tools_count?: number | null;
  unavailable_reason?: McpCapabilityUnavailableReason | null;
  [k: string]: unknown;
}
export interface ComposerSkillPickerProjection {
  packs: SelectableSkillPackCapability[];
  standalone: SelectableSkillCapability[];
  [k: string]: unknown;
}
export interface SelectableSkillPackCapability {
  children: SelectablePackedSkillCapability[];
  key: string;
  label: string;
  pack_id: SkillPackId;
  selectable: boolean;
  [k: string]: unknown;
}
export interface SelectablePackedSkillCapability {
  member_key: string;
  pack_id: SkillPackId;
  skill: SelectableSkillCapability;
  [k: string]: unknown;
}
export interface SelectableSkillCapability {
  description: string;
  display_name: string;
  key: string;
  label: string;
  owner?: string | null;
  selectable: boolean;
  skill_id: SkillId;
  slug: string;
  source_kind: string;
  unavailable_reason?: SkillCapabilityUnavailableReason | null;
  [k: string]: unknown;
}
export interface ComposerReplyTarget {
  author_display_name?: string | null;
  preview?: string | null;
  turn_id: string;
  workflow_message_version?: number | null;
  workflow_quote?: string | null;
  workflow_request_id?: string | null;
}
export interface ComposerMentionCandidate {
  avatar_revision?: string | null;
  display_name: string;
  nickname: string;
  principal_id: PrincipalId;
}
/**
 * Capability eligibility context.
 *
 * The target kind exists only because native skills retain their current
 * source policy while CLI skills must be exportable. Capability support is
 * represented exclusively by [`ComposerCapabilityPolicy`].
 */
export interface ComposerCapabilityTarget {
  kind: ComposerCapabilityTargetKind;
  supports_mcp_tools: boolean;
  supports_skills: boolean;
}
export interface ComposerModelSelection {
  model: string;
  provider: string;
  selected_context_authority?: string | null;
  selected_context_window?: number | null;
  selected_reasoning_effort?: string | null;
  selected_service_mode?: NativeServiceModeSelection | null;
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
export interface ComposerDomainState {
  attachments?: ComposerAttachment[];
  capabilities?: ComposerCapability[];
  capability_target: ComposerCapabilityTarget;
  mode_manually_selected?: boolean;
  model_manually_selected?: boolean;
  /**
   * Inactive selections are scoped to the draft and operation purpose.
   */
  model_selections?: {
    chat?: ComposerModelSelectionState;
    decision?: ComposerModelSelectionState;
    embeddings?: ComposerModelSelectionState;
    image?: ComposerModelSelectionState;
    speech?: ComposerModelSelectionState;
    transcription?: ComposerModelSelectionState;
    video?: ComposerModelSelectionState;
  };
  reply_target?: ComposerReplyTarget | null;
  selected_context_authority?: string | null;
  selected_context_window?: number | null;
  selected_mentions?: ComposerMentionSelection[];
  selected_mode?: ('Message' | 'Agent' | 'Image' | 'Video' | 'Speech') | 'Chat';
  selected_model?: string | null;
  selected_permission_mode?: 'full_access' | 'auto_accept_edits' | 'supervised';
  selected_provider?: string | null;
  selected_reasoning_effort?: string | null;
  selected_service_mode?: NativeServiceModeSelection | null;
  selected_speech_voice?: string | null;
  skill_selections?: ComposerSkillSelection[];
}
export interface ComposerModelSelectionState {
  manually_selected: boolean;
  selected_context_authority?: string | null;
  selected_context_window?: number | null;
  selected_model?: string | null;
  selected_provider?: string | null;
  selected_reasoning_effort?: string | null;
  selected_service_mode?: NativeServiceModeSelection | null;
  [k: string]: unknown;
}
export interface ComposerMentionSelection {
  display_name: string;
  nickname: string;
  principal_id: PrincipalId;
  text_token: string;
}
