/* eslint-disable */

export type GatewayWsEvent =
  | {
      Connecting: {
        connection_id: number;
        endpoint_id: string;
        endpoint_kind: GatewayEndpointKind;
        endpoint_name: string;
        [k: string]: unknown;
      };
    }
  | {
      Connected: {
        connection_id: number;
        endpoint_id: string;
        endpoint_name: string;
        gateway_base_url: string;
        [k: string]: unknown;
      };
    }
  | {
      Reconnecting: {
        attempt: number;
        connection_id: number;
        delay_ms: number;
        endpoint_id: string;
        endpoint_name: string;
        reason: string;
        [k: string]: unknown;
      };
    }
  | {
      Disconnected: {
        connection_id: number;
        endpoint_id: string;
        endpoint_kind: GatewayEndpointKind;
        endpoint_name: string;
        gateway_base_url: string;
        reason: string;
        [k: string]: unknown;
      };
    }
  | {
      ConnectFailed: {
        connection_id: number;
        endpoint_id: string;
        endpoint_kind: GatewayEndpointKind;
        endpoint_name: string;
        error: string;
        gateway_base_url: string;
        [k: string]: unknown;
      };
    }
  | {
      Notification: {
        connection_id: number;
        notification: GatewayNotification;
        [k: string]: unknown;
      };
    };
export type GatewayEndpointKind = 'local' | 'remote';
export type GatewayNotification =
  | {
      kind: 'access_changed';
      params: AccessChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'authorization_projection_changed';
      params: AuthorizationProjectionChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'auth_session_revoked';
      params: AuthSessionRevokedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'auth_access_expiring';
      params: AuthAccessExpiringNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'invitation_changed';
      params: InvitationChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'member_changed';
      params: MemberChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'workspace_members_changed';
      params: WorkspaceMembersChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'workspace_changed';
      params: WorkspaceChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'thread_started';
      params: ThreadStartedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'thread_closed';
      params: ThreadClosedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'thread_updated';
      params: ThreadUpdatedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'thread_participants_changed';
      params: ThreadParticipantsChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'thread_tree_changed';
      params: ThreadTreeChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'workspace_push';
      params: WorkspacePushNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'thread_agents_doc_changed';
      params: ThreadAgentsDocChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'thread_timeline_blocks_changed';
      params: ThreadTimelineBlocksChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'thread_read_cursor_changed';
      params: ThreadReadCursorChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'turn_started';
      params: TurnStartedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'turn_completed';
      params: TurnCompletedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'turn_failed';
      params: TurnFailedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'turn_blocked';
      params: TurnBlockedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'turn_work_items_changed';
      params: TurnWorkItemsChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'turn_work_state_changed';
      params: TurnWorkStateChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'turn_permission_request_opened';
      params: TurnPermissionRequestOpenedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'turn_permission_request_resolved';
      params: TurnPermissionRequestResolvedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'turn_execution_window_started';
      params: TurnExecutionWindowStartedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'turn_execution_window_exhausted';
      params: TurnExecutionWindowExhaustedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'turn_execution_window_checkpointed';
      params: TurnExecutionWindowCheckpointedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'turn_execution_window_continued';
      params: TurnExecutionWindowContinuedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'turn_execution_window_blocked';
      params: TurnExecutionWindowBlockedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'item_started';
      params: ItemStartedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'item_delta';
      params: ItemDeltaNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'item_timeout_detected';
      params: ItemTimeoutDetectedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'item_recovery_opened';
      params: ItemRecoveryOpenedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'item_recovery_attached';
      params: ItemRecoveryAttachedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'item_retry_scheduled';
      params: ItemRetryScheduledNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'item_retry_attempt_started';
      params: ItemRetryAttemptStartedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'item_recovery_succeeded';
      params: ItemRecoverySucceededNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'item_recovery_exhausted';
      params: ItemRecoveryExhaustedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'item_tool_retry_scheduled';
      params: ItemToolRetryScheduledNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'item_tool_retry_resolved';
      params: ItemToolRetryResolvedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'item_tool_retry_exhausted';
      params: ItemToolRetryExhaustedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'item_completed';
      params: ItemCompletedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'item_updated';
      params: ItemUpdatedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'turn_tool_loop_budget_exceeded';
      params: TurnToolLoopBudgetExceededNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'context_compressing';
      params: ContextCompressingNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'context_compressed';
      params: ContextCompressedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'skills_changed';
      params: SkillsChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'plugins_changed';
      params: PluginsChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'apps_changed';
      params: AppsChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'skills_upload_chunk_ack';
      params: SkillsUploadChunkAckNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'mcp_o_auth_changed';
      params: McpOAuthNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'mcp_changed';
      params: McpChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'mcp_server_status_changed';
      params: McpServerStatusChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'mcp_server_catalog_changed';
      params: McpServerCatalogChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'artifact_created';
      params: ArtifactCreatedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'artifact_updated';
      params: ArtifactUpdatedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'artifact_deleted';
      params: ArtifactDeletedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'thread_artifacts_changed';
      params: ThreadArtifactsChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'artifact_projection_updated';
      params: ArtifactProjectionUpdatedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'artifact_upload_progress';
      params: ArtifactUploadProgressNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_created';
      params: TaskCreatedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_scheduled';
      params: TaskScheduledNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_queued';
      params: TaskQueuedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_run_created';
      params: TaskRunCreatedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_run_started';
      params: TaskRunStartedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_progress';
      params: TaskProgressNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_run_completed';
      params: TaskRunCompletedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_run_failed';
      params: TaskRunFailedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_run_blocked';
      params: TaskRunFailedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_run_cancelled';
      params: TaskRunFailedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_completed';
      params: TaskCompletedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_failed';
      params: TaskFailedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_blocked';
      params: TaskFailedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_cancelled';
      params: TaskCancelledNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_detached';
      params: TaskDetachedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_updated';
      params: TaskUpdatedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_rescheduled';
      params: TaskRescheduledNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_paused';
      params: TaskPausedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_resumed';
      params: TaskResumedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_delivery_queued';
      params: TaskDeliveryQueuedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_delivery_started';
      params: TaskDeliveryStartedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_delivery_delivered';
      params: TaskDeliveryDeliveredNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_delivery_failed';
      params: TaskDeliveryFailedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_delivery_cancelled';
      params: TaskDeliveryCancelledNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_user_notification_delivered';
      params: TaskUserNotificationDeliveredNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_completion_inbox_changed';
      params: TaskCompletionInboxChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_tree_changed';
      params: TaskTreeChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'task_recovered';
      params: TaskRecoveredNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'memory_changed';
      params: MemoryChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'memory_candidate_created';
      params: MemoryCandidateCreatedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'memory_forgotten';
      params: MemoryForgottenNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'cli_runtime_status_changed';
      params: CLIRuntimeStatusChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'cli_runtime_account_updated';
      params: CLIRuntimeAccountUpdatedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'cli_runtime_request_opened';
      params: CLIRuntimeRequestOpenedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'cli_runtime_request_resolved';
      params: CLIRuntimeRequestResolvedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'cli_runtime_apps_changed';
      params: CLIRuntimeAppsChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'gateway_remote_access_status_changed';
      params: GatewayRemoteAccessStatusChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'gateway_thread_episodic_vector_refill_status_changed';
      params: GatewayThreadEpisodicVectorRefillStatusChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'gateway_voice_input_status_changed';
      params: GatewayVoiceInputStatusChangedNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'voice_session_result';
      params: VoiceSessionResultNotification;
      [k: string]: unknown;
    }
  | {
      kind: 'unknown';
      params: UnknownGatewayNotification;
      [k: string]: unknown;
    };
/**
 * Payload-safe reason for invalidating client authorization-derived state.
 *
 * This vocabulary deliberately contains no protected resource metadata or
 * policy-engine details.
 */
export type AccessChangeKind =
  | 'workspace_membership'
  | 'thread_created'
  | 'thread_visibility'
  | 'thread_participant_added'
  | 'thread_participant_removed';
/**
 * Exact invalidation scope without policy contents or protected metadata.
 */
export type AuthorizationChangeScope =
  | {
      scope: 'global';
      [k: string]: unknown;
    }
  | {
      role_key: RoleKey;
      scope: 'role';
      [k: string]: unknown;
    }
  | {
      principal_id: PrincipalId;
      scope: 'principal';
      [k: string]: unknown;
    }
  | {
      principal_id: PrincipalId;
      scope: 'principal_workspace';
      workspace_id: string;
      [k: string]: unknown;
    }
  | {
      principal_id: PrincipalId;
      scope: 'principal_thread';
      thread_id: string;
      workspace_id: string;
      [k: string]: unknown;
    }
  | {
      invitation_id: InvitationId;
      scope: 'invitation';
      [k: string]: unknown;
    }
  | {
      scope: 'workspace';
      workspace_id: string;
      [k: string]: unknown;
    }
  | {
      scope: 'thread';
      thread_id: string;
      workspace_id: string;
      [k: string]: unknown;
    }
  | {
      scope: 'resource_selector';
      selector: string;
      workspace_id: string;
      [k: string]: unknown;
    };
export type RoleKey = string;
export type PrincipalId = string;
export type InvitationId = string;
/**
 * Payload-safe type of committed authorization input change.
 */
export type AuthorizationChangeKind =
  'code_policy' | 'role_policy' | 'role_assignment' | 'workspace_acl' | 'thread_acl' | 'resource_selector';
/**
 * Durable, monotonically increasing authorization policy/ACL generation.
 * Zero is reserved for an uninitialized process and is never persisted.
 */
export type PolicyGeneration = number;
export type AuthSessionTerminationReason =
  'session_revoked' | 'session_expired' | 'session_compromised' | 'principal_suspended' | 'principal_removed';
export type AuthSessionId = string;
export type WorkspaceId = string;
export type WorkspaceChangeKind = 'created' | 'updated' | 'current_changed';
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
export type ThreadParticipantChangeKind = 'added' | 'removed';
export type TaskRunStatus =
  | 'queued'
  | 'starting'
  | 'running'
  | 'waiting'
  | 'waiting_review'
  | 'succeeded'
  | 'failed'
  | 'blocked'
  | 'cancelled'
  | 'timed_out';
export type ThreadAgentsDocStatus = 'draft' | 'active' | 'archived';
export type TimelineChangeReason = 'backfill' | 'live_event' | 'state_changed' | 'page_invalidated';
export type AgentWorkNodeState = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled' | 'blocked';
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
export type TurnWorkPresentation = 'expanded_live' | 'collapsed_after_final' | 'expanded_terminal_no_final';
export type TurnWorkState =
  'starting' | 'running' | 'waiting_for_approval' | 'stalled' | 'completed' | 'blocked' | 'failed' | 'interrupted';
export type TurnPermissionActionKind =
  | 'file_read'
  | 'file_write'
  | 'shell_command'
  | 'network'
  | 'mcp_read'
  | 'mcp_write_or_unknown'
  | 'dynamic_skill_tool'
  | 'computer_use'
  | 'task_subagent'
  | 'memory_write'
  | 'agent_action'
  | 'internal'
  | 'unknown';
export type TurnPermissionDecisionReason =
  | 'full_access'
  | 'policy_allows_action'
  | 'policy_requires_approval'
  | 'policy_denies_action'
  | 'cached_approval'
  | 'user_approved'
  | 'user_denied'
  | 'cancelled'
  | 'expired'
  | 'unknown_action_default'
  | 'sandbox_denied';
export type TurnPermissionApprovalResolution = 'allow_once' | 'allow_for_turn' | 'deny' | 'cancelled' | 'expired';
export type ExecutionWindowStatus =
  'running' | 'exhausted' | 'checkpointed' | 'continued' | 'completed' | 'interrupted' | 'blocked' | 'failed';
export type ExecutionWindowExhaustionReason =
  | 'max_agent_rounds_per_window'
  | 'max_tool_calls_per_window'
  | 'max_wall_clock_ms_per_window'
  | 'max_provider_tokens_per_window'
  | 'provider_failure_continuation'
  | 'runtime_shutdown_continuation';
export type TurnItem =
  | {
      attachments?: UserMessageAttachment[];
      id: string;
      text: string;
      type: 'userMessage';
      [k: string]: unknown;
    }
  | {
      id: string;
      markdown?: MarkdownDocument | null;
      markdownVersion?: number | null;
      phase?: AgentMessagePhase;
      text: string;
      type: 'agentMessage';
      [k: string]: unknown;
    }
  | {
      content?: string[];
      id: string;
      summary?: string[];
      type: 'reasoning';
      [k: string]: unknown;
    }
  | {
      code?: string | null;
      details?: unknown;
      id: string;
      level: SystemEventLevel;
      message: string;
      type: 'systemEvent';
      [k: string]: unknown;
    }
  | {
      agentRole?: string | null;
      attachment?: 'attached' | 'detached';
      childThreadId?: string | null;
      childTurnId?: string | null;
      createdAt: number;
      createdByTurnId?: string | null;
      depth: number;
      errorPreview?: string | null;
      /**
       * Presentation only. A linked child runs on a different Gateway, so the
       * parent's actor and local provider catalog cannot identify its executor.
       */
      executionAuthor?: TurnAuthorSnapshot | null;
      executorKind: TaskExecutorKind;
      id: string;
      linked?: LinkedTaskView | null;
      maxDepth: number;
      nextFireAt?: number | null;
      parentTaskId?: string | null;
      progressPreview?: string | null;
      resultPreview?: string | null;
      rootTaskId?: string | null;
      runId?: string | null;
      startedAt?: number | null;
      status: TaskStatus;
      taskId: string;
      title: string;
      triggerKind: TaskTriggerKind;
      type: 'task';
      updatedAt: number;
      [k: string]: unknown;
    }
  | {
      arguments: unknown;
      command?: string[];
      cwd?: string | null;
      display: ToolDisplayPayload;
      id: string;
      observation?: ToolObservation | null;
      outcome?: ToolOutcome | null;
      outputPolicy: ToolOutputPolicySnapshot;
      recovery?: ToolRecoveryView | null;
      recoveryPolicy?: ToolRecoveryPolicySnapshot | null;
      status: ToolCallStatus;
      storage: ToolStoragePayload;
      success?: boolean | null;
      toolName: string;
      type: 'commandExecution';
      [k: string]: unknown;
    }
  | {
      arguments: unknown;
      changedFiles?: string[];
      display: ToolDisplayPayload;
      exitCode?: number | null;
      id: string;
      observation?: ToolObservation | null;
      outcome?: ToolOutcome | null;
      outputPolicy: ToolOutputPolicySnapshot;
      recovery?: ToolRecoveryView | null;
      recoveryPolicy?: ToolRecoveryPolicySnapshot | null;
      status: ToolCallStatus;
      stderr?: string | null;
      stdout?: string | null;
      storage: ToolStoragePayload;
      success?: boolean | null;
      toolName: string;
      type: 'fileChange';
      [k: string]: unknown;
    }
  | {
      arguments: unknown;
      display: ToolDisplayPayload;
      id: string;
      observation?: ToolObservation | null;
      outcome?: ToolOutcome | null;
      outputPolicy: ToolOutputPolicySnapshot;
      provider?: string | null;
      query?: string | null;
      recovery?: ToolRecoveryView | null;
      recoveryPolicy?: ToolRecoveryPolicySnapshot | null;
      resultCount?: number | null;
      results?: WebSearchResultItem[];
      status: ToolCallStatus;
      storage: ToolStoragePayload;
      success?: boolean | null;
      tookMs?: number | null;
      toolName: string;
      type: 'webSearch';
      [k: string]: unknown;
    }
  | {
      arguments: unknown;
      bytesReceived?: number | null;
      contentType?: string | null;
      display: ToolDisplayPayload;
      elapsedMs?: number | null;
      extractMode?: string | null;
      finalUrl?: string | null;
      id: string;
      links?: WebFetchLink[];
      observation?: ToolObservation | null;
      outcome?: ToolOutcome | null;
      outputPolicy: ToolOutputPolicySnapshot;
      recovery?: ToolRecoveryView | null;
      recoveryPolicy?: ToolRecoveryPolicySnapshot | null;
      resolvedMode?: string | null;
      status: ToolCallStatus;
      statusCode?: number | null;
      storage: ToolStoragePayload;
      success?: boolean | null;
      title?: string | null;
      toolName: string;
      truncated?: unknown;
      type: 'webFetch';
      url?: string | null;
      wordCount?: number | null;
      [k: string]: unknown;
    }
  | {
      arguments: unknown;
      bytesWritten?: number | null;
      contentType?: string | null;
      display: ToolDisplayPayload;
      elapsedMs?: number | null;
      finalUrl?: string | null;
      id: string;
      observation?: ToolObservation | null;
      outcome?: ToolOutcome | null;
      outputPolicy: ToolOutputPolicySnapshot;
      path?: string | null;
      recovery?: ToolRecoveryView | null;
      recoveryPolicy?: ToolRecoveryPolicySnapshot | null;
      sha256?: string | null;
      status: ToolCallStatus;
      statusCode?: number | null;
      storage: ToolStoragePayload;
      success?: boolean | null;
      toolName: string;
      truncated?: boolean | null;
      type: 'download';
      url?: string | null;
      [k: string]: unknown;
    }
  | {
      arguments: unknown;
      display: ToolDisplayPayload;
      /**
       * Operational supervision semantics declared by the tool contract.
       * This is independent from the presentation-level item type.
       */
      executionClass?: ('standard' | 'context_compaction') | 'durable_wait';
      id: string;
      observation?: ToolObservation | null;
      outcome?: ToolOutcome | null;
      outputPolicy: ToolOutputPolicySnapshot;
      recovery?: ToolRecoveryView | null;
      recoveryPolicy?: ToolRecoveryPolicySnapshot | null;
      status: ToolCallStatus;
      storage: ToolStoragePayload;
      success?: boolean | null;
      toolName: string;
      type: 'dynamicToolCall';
      [k: string]: unknown;
    };
export type UserMessageAttachment =
  | {
      attachment: AppContextAttachment;
      type: 'appContext';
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
      artifact: ArtifactRef;
      type: 'artifact';
      [k: string]: unknown;
    }
  | {
      capability: TurnSkillCapabilitySummary;
      type: 'skill';
      [k: string]: unknown;
    }
  | {
      capability: TurnPluginCapabilitySummary;
      type: 'plugin';
      [k: string]: unknown;
    }
  | {
      capability: TurnAppCapabilitySummary;
      type: 'app';
      [k: string]: unknown;
    }
  | {
      capability: TurnSkillPackCapabilitySummary;
      type: 'skillPack';
      [k: string]: unknown;
    }
  | {
      capability: TurnMcpServerCapabilitySummary;
      type: 'mcpServer';
      [k: string]: unknown;
    }
  | {
      capability: TurnMcpToolCapabilitySummary;
      type: 'mcpTool';
      [k: string]: unknown;
    };
export type SkillPackId = string;
export type SkillId = string;
export type McpScopeKind = 'workspace' | 'user';
export type MarkdownBlock =
  | MarkdownInline
  | {
      content: MarkdownInline1;
      level: number;
      type: 'heading';
      [k: string]: unknown;
    }
  | MarkdownList
  | {
      blocks: MarkdownBlock[];
      type: 'quote';
      [k: string]: unknown;
    }
  | {
      language?: string | null;
      text: string;
      type: 'code';
      [k: string]: unknown;
    }
  | {
      alignments: MarkdownTableAlignment[];
      headers: MarkdownInline1[];
      rows: MarkdownInline1[][];
      source: string;
      type: 'table';
      [k: string]: unknown;
    }
  | {
      type: 'rule';
      [k: string]: unknown;
    };
export type MarkdownMarkKind =
  | {
      type: 'bold';
      [k: string]: unknown;
    }
  | {
      type: 'italic';
      [k: string]: unknown;
    }
  | {
      type: 'strike';
      [k: string]: unknown;
    }
  | {
      type: 'code';
      [k: string]: unknown;
    }
  | {
      type: 'link';
      url: string;
      [k: string]: unknown;
    };
export type MarkdownTableAlignment = 'none' | 'left' | 'center' | 'right';
export type AgentMessagePhase = 'final_answer' | 'commentary';
export type SystemEventLevel = 'info' | 'warning' | 'error';
export type TaskExecutorKind = 'agent' | 'tool' | 'workflow' | 'webhook' | 'system';
export type TaskStatus =
  | 'draft'
  | 'scheduled'
  | 'queued'
  | 'running'
  | 'waiting'
  | 'waiting_review'
  | 'completed'
  | 'failed'
  | 'blocked'
  | 'cancelled';
export type TaskTriggerKind = 'immediate' | 'scheduled_at' | 'interval' | 'cron' | 'manual' | 'external' | 'dependency';
export type ToolDisplayPayload =
  | {
      aggregated_output?: string | null;
      duration_ms?: number | null;
      exit_code?: number | null;
      kind: 'shell';
      stderr?: string | null;
      stdout?: string | null;
      timed_out?: boolean | null;
      truncated: boolean;
      [k: string]: unknown;
    }
  | ToolOutputSummary
  | {
      kind: 'progress';
      metadata: {
        [k: string]: ToolMetadataValue;
      };
      stage: string;
      [k: string]: unknown;
    }
  | {
      kind: 'hidden';
      [k: string]: unknown;
    };
export type ToolMetadataValue =
  | {
      kind: 'null';
      [k: string]: unknown;
    }
  | {
      kind: 'bool';
      value: boolean;
      [k: string]: unknown;
    }
  | {
      kind: 'number';
      value: string;
      [k: string]: unknown;
    }
  | {
      kind: 'string';
      value: string;
      [k: string]: unknown;
    }
  | {
      kind: 'array';
      values: ToolMetadataValue[];
      [k: string]: unknown;
    }
  | {
      fields: {
        [k: string]: ToolMetadataValue;
      };
      kind: 'object';
      [k: string]: unknown;
    }
  | {
      bytes: number;
      kind: 'redacted_raw';
      raw_kind: ToolMetadataRawKind;
      sha256: string;
      value_kind: string;
      [k: string]: unknown;
    };
export type ToolMetadataRawKind =
  | 'content'
  | 'body'
  | 'blob'
  | 'base64'
  | 'bytes'
  | 'data'
  | 'html'
  | 'image'
  | 'output'
  | 'screenshot'
  | 'stdout'
  | 'stderr'
  | 'text'
  | 'unknown';
export type ToolErrorClass =
  | 'invalid_arguments'
  | 'not_found'
  | 'tool_not_visible'
  | 'permission_denied'
  | 'command_not_found'
  | 'timeout'
  | 'cancelled'
  | 'execution_failed'
  | 'needs_narrowing'
  | 'internal'
  | 'output_truncated'
  | 'unknown';
export type ToolOutcomeStatus = 'ok' | 'recoverable_error' | 'fatal_error' | 'partial_success';
export type DeltaOutputPolicy =
  | {
      max_chunk_bytes: number;
      max_total_bytes: number;
      mode: 'persist_and_display';
      [k: string]: unknown;
    }
  | {
      mode: 'progress_only';
      [k: string]: unknown;
    }
  | {
      mode: 'disabled';
      [k: string]: unknown;
    };
export type LlmOutputPolicy =
  | {
      max_bytes: number;
      mode: 'full';
      [k: string]: unknown;
    }
  | {
      max_bytes: number;
      mode: 'structured';
      [k: string]: unknown;
    }
  | {
      mode: 'summary_only';
      [k: string]: unknown;
    };
export type LlmRetentionPolicy =
  | {
      max_bytes: number;
      mode: 'until_turn_terminal';
      [k: string]: unknown;
    }
  | {
      mode: 'do_not_retain';
      [k: string]: unknown;
    };
export type RecoveryOutputPolicy =
  | {
      diagnostic_excerpt: DiagnosticExcerptPolicy;
      include_error_class: boolean;
      include_exit_status: boolean;
      include_fingerprints: boolean;
      include_retry_hint: boolean;
      mode: 'evidence';
      [k: string]: unknown;
    }
  | {
      mode: 'metadata_only';
      [k: string]: unknown;
    }
  | {
      mode: 'none';
      [k: string]: unknown;
    };
export type DiagnosticExcerptPolicy =
  | {
      mode: 'disabled';
      [k: string]: unknown;
    }
  | {
      max_chars: number;
      mode: 'errors_only';
      [k: string]: unknown;
    }
  | {
      max_chars: number;
      mode: 'output';
      [k: string]: unknown;
    };
export type StorageOutputPolicy =
  | {
      max_bytes: number;
      mode: 'full';
      [k: string]: unknown;
    }
  | {
      max_chars: number;
      mode: 'summary';
      [k: string]: unknown;
    }
  | {
      mode: 'metadata_only';
      [k: string]: unknown;
    }
  | {
      mode: 'none';
      [k: string]: unknown;
    };
export type TimelineOutputPolicy =
  | {
      max_bytes: number;
      mode: 'full';
      [k: string]: unknown;
    }
  | {
      max_chars: number;
      mode: 'summary';
      [k: string]: unknown;
    }
  | {
      mode: 'metadata_only';
      [k: string]: unknown;
    }
  | {
      mode: 'hidden';
      [k: string]: unknown;
    };
export type ToolRecoveryIdempotencyMode = 'none' | 'safe' | 'requires_key' | 'session_bound';
export type RecoveryAction =
  | 'retry_attempt'
  | 'retry_with_backoff'
  | 'restart_turn'
  | 'replay_durable_event'
  | 'rehydrate_turn_state'
  | 'open_next_execution_window'
  | 'adapt_provider_request'
  | 'refresh_provider_auth'
  | 'compact_history'
  | 'disable_streaming'
  | 'disable_unsupported_capability'
  | 'repair_artifact_finalization'
  | 'requeue_task_dispatch'
  | 'block_resumable'
  | 'fallback'
  | 'mark_failed';
export type ToolRecoveryRetryClass = 'never' | 'transient' | 'arguments' | 'session' | 'network';
export type ToolCallStatus = 'in_progress' | 'completed' | 'failed';
export type ToolStoragePayload =
  | {
      aggregated_output?: string | null;
      duration_ms?: number | null;
      exit_code?: number | null;
      kind: 'shell';
      stderr?: string | null;
      stdout?: string | null;
      timed_out?: boolean | null;
      truncated: boolean;
      [k: string]: unknown;
    }
  | ToolOutputSummary1
  | {
      kind: 'metadata';
      metadata: {
        [k: string]: ToolMetadataValue;
      };
      [k: string]: unknown;
    }
  | {
      kind: 'none';
      [k: string]: unknown;
    };
export type ItemDeltaStream = 'agent_message' | 'stdout' | 'stderr' | 'tool_progress' | 'file_change' | 'generic';
export type TurnItemType =
  | 'user_message'
  | 'agent_message'
  | 'reasoning'
  | 'system_event'
  | 'task'
  | 'command_execution'
  | 'file_change'
  | 'web_search'
  | 'web_fetch'
  | 'download'
  | 'dynamic_tool_call';
export type TurnItemTimeoutReason =
  'start_deadline_exceeded' | 'idle_deadline_exceeded' | 'hard_deadline_exceeded' | 'lease_expired';
export type RecoveryTrigger =
  | 'timeout'
  | 'provider_error'
  | 'turn_start'
  | 'turn_dispatch'
  | 'projection_failure'
  | 'execution_window_continuation'
  | 'artifact_finalization'
  | 'task_dispatch'
  | 'runtime_failure'
  | 'unknown';
export type RecoveryJobStatus = 'pending' | 'active' | 'succeeded' | 'failed' | 'exhausted' | 'blocked' | 'cancelled';
export type ToolRetryBudgetKind = 'episode' | 'error_class' | 'tool_name' | 'failure_signature';
export type ToolRetryErrorClass =
  | 'invalid_arguments'
  | 'not_found'
  | 'tool_not_visible'
  | 'permission_denied'
  | 'command_not_found'
  | 'timeout'
  | 'cancelled'
  | 'execution_failed'
  | 'needs_narrowing'
  | 'internal'
  | 'output_truncated'
  | 'unknown';
export type ToolRetryResolution = 'succeeded' | 'non_retryable';
export type ToolRetryExhaustionKind = 'total_retry_rounds' | 'error_class' | 'tool_name' | 'failure_signature';
export type ToolLoopBudgetAction = 'continue_in_next_window';
export type ToolLoopBudgetLimitKind =
  'agent_rounds' | 'tool_calls' | 'wall_clock_ms' | 'provider_tokens' | 'provider_returned_tools_after_tools_disabled';
export type McpOAuthState =
  | 'idle'
  | 'preparing'
  | 'awaiting_callback'
  | 'exchanging'
  | 'resolving'
  | 'retired'
  | 'cleanup_required'
  | 'authorized'
  | 'auth_required'
  | 'insufficient_scope'
  | 'denied'
  | 'cancelled'
  | 'timed_out'
  | 'failed';
export type McpChangedAction = 'install' | 'policy' | 'update' | 'uninstall';
export type McpSourceKind = 'config';
export type McpRuntimeState =
  | 'not_started'
  | 'disabled'
  | 'starting'
  | 'ready'
  | 'degraded'
  | 'auth_required'
  | 'failed'
  | 'stopping'
  | 'stopped'
  | 'restarting';
export type McpServerStatus =
  | 'not_started'
  | 'disabled'
  | 'starting'
  | 'ready'
  | 'degraded'
  | 'auth_required'
  | 'failed'
  | 'stopping'
  | 'stopped'
  | 'restarting';
export type ArtifactBindingKind =
  | 'user_input'
  | 'agent_output'
  | 'tool_output'
  | 'task_result'
  | 'task_result_candidate'
  | 'context_attachment'
  | 'derived_from'
  | 'preview'
  | 'manual_attach'
  | 'draft_upload';
export type ArtifactBindingDirection = 'input' | 'output' | 'context' | 'derived';
export type ArtifactRole = 'user' | 'assistant' | 'tool' | 'system' | 'task';
export type ArtifactCreatedByKind = 'user' | 'agent' | 'tool' | 'task' | 'system' | 'import' | 'external_agent';
export type TaskConcurrencyConflictPolicy = 'queue' | 'reject' | 'cancel_existing' | 'allow';
export type TaskDeliveryFormat = 'summary' | 'full_result';
export type TaskDeliveryMode = 'linked_gateway' | 'none' | 'thread' | 'user_notification' | 'webhook';
/**
 * Semantic thread target resolved and persisted by Gateway.
 */
export type TaskDeliveryThreadTarget = 'origin_thread' | 'current_thread' | 'collaboration_root' | 'exact_thread';
export type TaskErrorClass =
  'cancelled' | 'timeout' | 'provider' | 'tool' | 'validation' | 'dependency' | 'policy' | 'internal' | 'unknown';
export type TaskValue =
  | {
      kind: 'null';
      [k: string]: unknown;
    }
  | {
      kind: 'bool';
      value: boolean;
      [k: string]: unknown;
    }
  | {
      kind: 'integer';
      value: number;
      [k: string]: unknown;
    }
  | {
      kind: 'number';
      value: number;
      [k: string]: unknown;
    }
  | {
      kind: 'string';
      value: string;
      [k: string]: unknown;
    }
  | {
      kind: 'list';
      value: TaskValue[];
      [k: string]: unknown;
    }
  | {
      kind: 'object';
      value: {
        [k: string]: TaskValue;
      };
      [k: string]: unknown;
    };
export type ProviderFailureClass =
  | 'network_transient'
  | 'rate_limit'
  | 'provider_5xx'
  | 'auth_expired'
  | 'auth_or_permission'
  | 'model_not_found'
  | 'prompt_too_long'
  | 'context_too_large'
  | 'max_output_tokens'
  | 'stream_stall'
  | 'stream_truncated'
  | 'response_protocol'
  | 'empty_response'
  | 'provider_rejected'
  | 'unsupported_parameter'
  | 'unsupported_capability'
  | 'unsupported_image_input'
  | 'unsupported_tool_calling'
  | 'unsupported_streaming'
  | 'malformed_provider_request'
  | 'invalid_request'
  | 'permission_denied'
  | 'unknown';
/**
 * Allowlisted provider error reasons, never raw provider messages or values.
 * Diagnostic only: these values must not drive recovery policy.
 */
export type ProviderErrorReason =
  | 'context_length_exceeded'
  | 'max_tokens_exceeded'
  | 'token_limit_exceeded'
  | 'string_too_long'
  | 'missing_required_parameter'
  | 'unsupported_parameter'
  | 'invalid_parameter_value'
  | 'invalid_parameter_type'
  | 'responses_missing_required_item'
  | 'responses_unpaired_tool_call'
  | 'authentication'
  | 'permission_denied'
  | 'payment_required'
  | 'rate_limit_exceeded'
  | 'provider_overloaded'
  | 'provider_unavailable'
  | 'invalid_request'
  | 'invalid_prompt'
  | 'not_found'
  | 'precondition_failed'
  | 'payload_too_large'
  | 'unprocessable'
  | 'content_policy_violation'
  | 'refusal'
  | 'invalid_image'
  | 'image_too_large'
  | 'image_too_small'
  | 'unsupported_image_format'
  | 'image_not_found'
  | 'image_download_failed'
  | 'server'
  | 'timeout'
  | 'unmapped';
export type ProviderRequestId = string;
export type ProviderFailureStage = 'connect' | 'first_chunk' | 'mid_stream' | 'finalize';
export type ProviderTransportKind = 'stream' | 'non_stream' | 'ws' | 'sse';
export type RecoveryStopReason =
  'attempts_exhausted' | 'wall_clock_exhausted' | 'no_progress' | 'policy_rejected' | 'terminal_failure';
export type TaskAttachmentMode = 'attached' | 'detached';
export type TaskCompletionBehavior = 'complete_on_terminal_run' | 'keep_active_for_recurring' | 'manual';
export type TaskParentTerminalAction = 'cancel' | 'detach' | 'keep_running';
export type AgentRouteAction =
  'send_message' | 'start_agent' | 'create_task' | 'schedule_task' | 'review_task_result' | 'deliver_result';
export type AgentExecutionProfileId = string;
export type AgentDelegationRouteId = string;
export type AgentIdentitySelection =
  | ('inherit_parent' | 'default_pioneer')
  | {
      exact: {
        agent_identity_id: AgentIdentityId;
      };
    }
  | {
      server_derived_ephemeral: {
        display_name_hint?: string | null;
        role_label?: string | null;
      };
    };
export type AgentExecutionProfileSelection =
  | 'inherit_parent'
  | {
      exact: {
        profile_id: AgentExecutionProfileId;
      };
    }
  | {
      model: {
        model_id: string;
        provider_id?: string | null;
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
export type TaskOwnerKind = 'user' | 'thread' | 'workspace' | 'system';
export type TaskRetryBackoffKind = 'none' | 'fixed' | 'exponential';
export type TaskTriggerSpec =
  | {
      kind: 'immediate';
      [k: string]: unknown;
    }
  | {
      catch_up_policy?: TaskTriggerCatchUpPolicy | null;
      kind: 'scheduled_at';
      scheduled_at: number;
      timezone?: string | null;
      [k: string]: unknown;
    }
  | {
      catch_up_policy?: TaskTriggerCatchUpPolicy | null;
      interval_anchor_at?: number | null;
      interval_seconds: number;
      kind: 'interval';
      [k: string]: unknown;
    }
  | {
      catch_up_policy?: TaskTriggerCatchUpPolicy | null;
      cron_expr: string;
      kind: 'cron';
      timezone: string;
      [k: string]: unknown;
    }
  | {
      allowed_actor?: TaskManualActor | null;
      kind: 'manual';
      [k: string]: unknown;
    }
  | {
      event_type?: string | null;
      filter?: TaskExternalTriggerFilter | null;
      kind: 'external';
      source: string;
      [k: string]: unknown;
    }
  | {
      kind: 'dependency';
      policy: TaskDependencyTriggerPolicy;
      [k: string]: unknown;
    };
export type TaskTriggerCatchUpMode = 'run_once_for_latest_missed' | 'skip_missed' | 'run_all_missed';
export type TaskManualActor = 'owner' | 'workspace_member' | 'system' | 'any';
export type TaskSubscriptionEvent =
  'review_required' | 'run_succeeded' | 'run_failed' | 'run_blocked' | 'run_cancelled';
export type TaskDependencyTriggerMode = 'all_succeeded' | 'any_succeeded' | 'all_terminal' | 'task_events';
export type TaskSubscriptionSchedule =
  | {
      catchUpPolicy?: TaskTriggerCatchUpPolicy | null;
      intervalAnchorAt?: number | null;
      intervalSeconds: number;
      kind: 'interval';
      [k: string]: unknown;
    }
  | {
      catchUpPolicy?: TaskTriggerCatchUpPolicy | null;
      cronExpr: string;
      kind: 'cron';
      timezone: string;
      [k: string]: unknown;
    };
export type TaskTriggerStatus = 'active' | 'paused' | 'exhausted' | 'cancelled';
export type TaskRunInputEncoding = 'utf8' | 'base64';
export type TaskAgentInputAttachmentKind = 'file' | 'artifact' | 'url';
export type TaskAgentInputReferenceKind = 'thread' | 'turn' | 'task' | 'task_run' | 'artifact';
export type TaskAgentContextMode = 'inherit_parent' | 'last_n_turns' | 'summary_only' | 'empty' | 'custom';
export type TaskAgentResultFormat = 'text' | 'markdown' | 'json' | 'artifact';
export type TaskAgentReviewMode = 'none' | 'parent_agent' | 'parent_agent_with_reviewers' | 'user_approval';
export type TaskResultReviewResolutionStrategy =
  | 'parent_final'
  | 'user_final'
  | 'require_all_required_reviewers_then_parent'
  | 'quorum_then_parent'
  | 'any_required_reviewer_can_request_changes';
export type TaskResultReviewerKind = 'runtime_auto' | 'parent_agent' | 'review_agent' | 'user' | 'system';
export type TurnFilesystemAccess = 'none' | 'read' | 'write';
export type TurnFilesystemSandboxPath =
  | {
      kind: 'root';
      [k: string]: unknown;
    }
  | {
      kind: 'current_working_directory';
      [k: string]: unknown;
    }
  | {
      kind: 'workspace_root';
      [k: string]: unknown;
    }
  | {
      id: string;
      kind: 'project_root';
      subpath?: string | null;
      [k: string]: unknown;
    }
  | {
      kind: 'slash_tmp';
      [k: string]: unknown;
    }
  | {
      kind: 'tmpdir';
      [k: string]: unknown;
    }
  | {
      kind: 'runtime_home';
      [k: string]: unknown;
    }
  | {
      kind: 'explicit_path';
      path: string;
      [k: string]: unknown;
    };
export type TurnSecurityRuleProvenance =
  'composer_selection' | 'workspace' | 'project' | 'runtime' | 'task_cap' | 'system';
export type TurnFilesystemSandboxKind = 'restricted' | 'unrestricted';
export type TurnNetworkMode = 'disabled' | 'restricted' | 'enabled';
export type TurnSandboxMode = 'unrestricted' | 'read_only' | 'workspace_write';
export type TaskAgentWriteMode = 'read_only' | 'workspace_write' | 'scoped_write' | 'full_access';
export type TaskRescheduleReason =
  | 'unknown'
  | 'user_requested'
  | 'trigger_fired'
  | 'missed_fire_skipped'
  | 'run_terminal_status_refresh'
  | 'task_cancelled';
export type TaskDeliveryStatus = 'pending' | 'delivering' | 'delivered' | 'failed' | 'cancelled';
export type TaskDeliveryAttemptStatus = 'started' | 'delivered' | 'failed';
export type PublicErrorCode =
  | 'invalid_input'
  | 'policy_denied'
  | 'not_found'
  | 'conflict'
  | 'resource_exhausted'
  | 'unavailable'
  | 'timeout'
  | 'internal';
export type PublicErrorStage =
  'discovery' | 'admission' | 'preparation' | 'execution' | 'persistence' | 'delivery' | 'observation';
export type MemoryChangeKind = 'created' | 'updated' | 'superseded' | 'deleted' | 'restored';
export type MemoryCategory =
  | 'identity'
  | 'preference'
  | 'biography'
  | 'relationship'
  | 'recurring_instruction'
  | 'project_policy'
  | 'project_fact'
  | 'project_decision'
  | 'procedure'
  | 'todo'
  | 'constraint'
  | 'communication_style'
  | 'custom';
export type MemoryActorKind = 'user' | 'assistant' | 'extractor' | 'system' | 'tool';
export type MemoryScopeKind = 'user' | 'workspace' | 'thread' | 'agent' | 'task';
export type MemorySensitivity = 'normal' | 'personal' | 'secret_like' | 'regulated';
export type MemorySourceContextKind =
  | 'direct_user_conversation'
  | 'assistant_response'
  | 'tool_result'
  | 'task_runtime'
  | 'system_runtime'
  | 'developer_instruction'
  | 'connector_content'
  | 'imported_document'
  | 'generated_summary'
  | 'unknown';
export type MemoryStatus = 'active' | 'superseded' | 'deleted' | 'expired';
export type MemoryCandidateStatus =
  | 'pending'
  | 'pending_silent'
  | 'ask_on_use'
  | 'needs_review'
  | 'approved'
  | 'rejected'
  | 'auto_rejected'
  | 'review_disabled_rejected'
  | 'superseded'
  | 'merged_duplicate'
  | 'expired';
export type RuntimeDiagnosticLevel = 'info' | 'warning' | 'error';
export type RuntimeStatus =
  | {
      state: 'disabled';
      [k: string]: unknown;
    }
  | {
      binary_path?: string | null;
      state: 'missing_binary';
      [k: string]: unknown;
    }
  | {
      message: string;
      state: 'spawn_failed';
      [k: string]: unknown;
    }
  | {
      state: 'initializing';
      [k: string]: unknown;
    }
  | {
      state: 'needs_auth';
      [k: string]: unknown;
    }
  | {
      state: 'ready';
      [k: string]: unknown;
    }
  | {
      message: string;
      state: 'degraded';
      [k: string]: unknown;
    }
  | {
      minimum_version?: string | null;
      state: 'unsupported_version';
      version?: string | null;
      [k: string]: unknown;
    }
  | {
      message: string;
      state: 'error';
      [k: string]: unknown;
    };
export type CLIRuntimeRequestKind =
  'command_approval' | 'file_change_approval' | 'permission_approval' | 'user_input' | 'other';
export type CLIRuntimeRequestResolution =
  | {
      status: 'approved';
      [k: string]: unknown;
    }
  | {
      status: 'approved_for_session';
      [k: string]: unknown;
    }
  | {
      reason?: string | null;
      status: 'denied';
      [k: string]: unknown;
    }
  | {
      status: 'cancelled';
      [k: string]: unknown;
    }
  | {
      response?: unknown;
      status: 'answered';
      [k: string]: unknown;
    }
  | {
      status: 'expired';
      [k: string]: unknown;
    }
  | {
      message: string;
      status: 'error';
      [k: string]: unknown;
    };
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
export type GatewayThreadEpisodicVectorLocalModelStatus =
  'not_selected' | 'unknown' | 'missing' | 'downloading' | 'installed' | 'failed';
export type GatewayThreadEpisodicVectorRefillStatus =
  'disabled' | 'unknown' | 'required' | 'running' | 'complete' | 'failed';
export type GatewayVoiceInputProvider = 'local';
export type VoiceErrorKind =
  | 'model_unavailable'
  | 'microphone_permission_blocked'
  | 'device_unavailable'
  | 'invalid_session'
  | 'stale_chunk'
  | 'sequence_gap'
  | 'cancelled'
  | 'no_speech'
  | 'transcription_failed'
  | 'gateway_busy'
  | 'model_downloading'
  | 'unknown';
export type VoiceSessionOutcome = 'turn_started' | 'cancelled' | 'no_speech' | 'failed';

/**
 * Minimal notification telling an authenticated client to re-resolve access.
 */
export interface AccessChangedNotification {
  authorization_revision: number;
  change: AccessChangeKind;
  /**
   * Server-resolved result for this exact recipient and affected scope.
   */
  outcome: 'retained' | 'revoked';
  /**
   * Exact affected thread when the committed ACL mutation is thread-scoped.
   *
   * This is an opaque server-owned identifier, not protected thread
   * content. It is omitted for workspace-wide changes and lets clients
   * evict only the affected thread instead of discarding unrelated
   * workspace state.
   */
  thread_id?: string | null;
  workspace_id: string;
  [k: string]: unknown;
}
export interface AuthorizationProjectionChangedNotification {
  affected: AuthorizationChangeScope;
  change: AuthorizationChangeKind;
  policy_generation: PolicyGeneration;
  [k: string]: unknown;
}
export interface AuthSessionRevokedNotification {
  reason: AuthSessionTerminationReason;
  session_id: AuthSessionId;
  [k: string]: unknown;
}
export interface AuthAccessExpiringNotification {
  access_expires_at_unix: number;
  session_id: AuthSessionId;
  [k: string]: unknown;
}
export interface InvitationChangedNotification {
  invitation_id: InvitationId;
  revision: number;
  [k: string]: unknown;
}
export interface MemberChangedNotification {
  principal_id: PrincipalId;
  revision: number;
  [k: string]: unknown;
}
export interface WorkspaceMembersChangedNotification {
  revision: number;
  workspace_id: WorkspaceId;
  [k: string]: unknown;
}
export interface WorkspaceChangedNotification {
  kind: WorkspaceChangeKind;
  workspace: Workspace;
  [k: string]: unknown;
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
export interface ThreadStartedNotification {
  thread: Thread;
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
export interface ThreadClosedNotification {
  threadId: string;
  workspaceId: string;
  [k: string]: unknown;
}
export interface ThreadUpdatedNotification {
  placement?: ThreadPlacement | null;
  thread: Thread;
  [k: string]: unknown;
}
export interface ThreadPlacement {
  folder_id?: string | null;
  thread_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ThreadParticipantsChangedNotification {
  change: ThreadParticipantChangeKind;
  principal_id: PrincipalId;
  thread_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ThreadTreeChangedNotification {
  workspace_id: string;
  [k: string]: unknown;
}
export interface WorkspacePushNotification {
  epoch: string;
  inbox?: TaskInboxPatch | null;
  indicators: ThreadIndicatorPatch[];
  resyncRequired: boolean;
  revision: number;
  snapshot: boolean;
  threadSections?: ThreadSectionsPatch | null;
  /**
   * Compact metadata and indicators share one revision and atomic reduction.
   */
  threadSummaries?: ThreadMetadataPatch[];
  workspaceId: string;
  [k: string]: unknown;
}
export interface TaskInboxPatch {
  /**
   * Authoritative keyset frontier when snapshot or replace is true.
   */
  nextCursor?: string | null;
  removes: string[];
  /**
   * Authoritative inbox replacement, also used by a read-all mutation ack.
   */
  replace?: boolean;
  unreadCount: number;
  upserts: TaskCompletionInboxEntry[];
  [k: string]: unknown;
}
/**
 * One saved terminal run in the current user's workspace inbox. Contains no
 * execution-thread identity, raw failure, HTML, or full result payload.
 */
export interface TaskCompletionInboxEntry {
  completedAt: number;
  /**
   * Exact server keyset ordering key. Empty only for legacy servers.
   */
  completedKey?: string;
  error?: string | null;
  readAt?: number | null;
  runId: string;
  status: TaskRunStatus;
  summary?: string | null;
  taskId: string;
  threadId: string;
  threadTitle: string;
  title: string;
  workspaceId: string;
  [k: string]: unknown;
}
export interface ThreadIndicatorPatch {
  hasRunningTasks?: boolean | null;
  threadId: string;
  unreadCount?: number | null;
  [k: string]: unknown;
}
export interface ThreadSectionsPatch {
  /**
   * A committed activity change that leaves unread and Working membership intact.
   */
  recent_activity?: ThreadSectionRecentPatch[];
  /**
   * Completes the initial keyset pass, including an empty final page.
   */
  snapshot_end?: boolean;
  /**
   * Display metadata for rows the section projection already knows.
   */
  titles?: ThreadSectionTitlePatch[];
  upserts: ThreadSectionEntry[];
  /**
   * Present only on the first revision. Replaces prior workspace data.
   */
  window_hours?: number | null;
  [k: string]: unknown;
}
export interface ThreadSectionRecentPatch {
  last_activity_at: number;
  thread: Thread;
  [k: string]: unknown;
}
export interface ThreadSectionTitlePatch {
  name?: string | null;
  thread_id: string;
  updated_at: number;
  [k: string]: unknown;
}
export interface ThreadSectionEntry {
  has_running_tasks: boolean;
  last_activity_at?: number | null;
  thread: Thread;
  unread_count: number;
  [k: string]: unknown;
}
export interface ThreadMetadataPatch {
  /**
   * True only when directory projection actually shortened the preview.
   * A real shorter/empty edit is authoritative when this is false.
   */
  previewTruncated: boolean;
  thread: Thread1;
  [k: string]: unknown;
}
/**
 * Canonical thin directory metadata; never a full timeline/history snapshot.
 */
export interface Thread1 {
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
export interface ThreadAgentsDocChangedNotification {
  doc?: ThreadAgentsDocPayload | null;
  effective?: ThreadAgentsDocResolvedPayload | null;
  effective_changed: boolean;
  folder_id?: string | null;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ThreadAgentsDocPayload {
  content: string;
  content_sha256: string;
  created_at: number;
  folder_id?: string | null;
  id: string;
  status: ThreadAgentsDocStatus;
  title: string;
  updated_at: number;
  version: number;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ThreadAgentsDocResolvedPayload {
  doc: ThreadAgentsDocPayload;
  inherited: boolean;
  resolved_at: number;
  resolved_for_folder_id?: string | null;
  source_folder_id?: string | null;
  source_path?: string[];
  [k: string]: unknown;
}
export interface ThreadTimelineBlocksChangedNotification {
  afterCursor?: TimelineCursor | null;
  beforeCursor?: TimelineCursor | null;
  changedBlockIds?: string[];
  reason: TimelineChangeReason;
  removedBlockIds?: string[];
  threadId: string;
  /**
   * Revisioned removals prevent delayed pages or state notifications from
   * resurrecting a work row after its authoritative projection disappeared.
   */
  turnWorkTombstones?: TurnWorkTombstone[];
  workspaceId: string;
  [k: string]: unknown;
}
export interface TimelineCursor {
  value: string;
  [k: string]: unknown;
}
export interface TurnWorkTombstone {
  blockId: string;
  projectionUpdatedAtUnixMicros?: number;
  sourceHighWatermark?: number;
  turnId: string;
  [k: string]: unknown;
}
export interface ThreadReadCursorChangedNotification {
  cursor: ThreadReadCursor;
  thread_id: string;
  unread_count: number;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ThreadReadCursor {
  sort_key: string;
  through_turn_id: string;
  [k: string]: unknown;
}
export interface TurnStartedNotification {
  thread_id: string;
  turn: Turn;
  workspace_id: string;
  [k: string]: unknown;
}
export interface TurnCompletedNotification {
  thread_id: string;
  turn: Turn;
  workspace_id: string;
  [k: string]: unknown;
}
export interface TurnFailedNotification {
  thread_id: string;
  turn: Turn;
  workspace_id: string;
  [k: string]: unknown;
}
export interface TurnBlockedNotification {
  resume?: TurnBlockedResumeMetadata | null;
  thread_id: string;
  turn: Turn;
  workspace_id: string;
  [k: string]: unknown;
}
export interface TurnBlockedResumeMetadata {
  blocked_recovery_job_id?: string | null;
  can_resume_same_turn: boolean;
  human_message: string;
  latest_checkpoint_id?: string | null;
  reason_class: string;
  resume_command: string;
  resume_requirements: string[];
  [k: string]: unknown;
}
export interface TurnWorkItemsChangedNotification {
  afterCursor?: TimelineCursor | null;
  beforeCursor?: TimelineCursor | null;
  changedWorkItemIds?: string[];
  reason: TimelineChangeReason;
  removedWorkItemIds?: string[];
  threadId: string;
  turnId: string;
  workspaceId: string;
  [k: string]: unknown;
}
export interface TurnWorkStateChangedNotification {
  projectionUpdatedAtUnixMicros?: number;
  reason: TimelineChangeReason;
  sourceHighWatermark?: number;
  threadId: string;
  turnId: string;
  work: TurnWorkBlock;
  workspaceId: string;
  [k: string]: unknown;
}
export interface TurnWorkBlock {
  afterCursor?: TimelineCursor | null;
  /**
   * Server-owned aggregate state for the root Agent work graph bound to
   * this Turn. Descendant Turns do not repeat the graph projection.
   */
  agentWorkGraph?: AgentWorkGraphProjection | null;
  /**
   * Exact execution whose work this row presents. This is separate from
   * the Turn input author and is required for stable Agent attribution.
   */
  author?: TurnAuthorSnapshot | null;
  beforeCursor?: TimelineCursor | null;
  completedAtUnixMs?: number | null;
  elapsedMs?: number | null;
  firstWorkItemId?: string | null;
  hasMoreAfter: boolean;
  hasMoreBefore: boolean;
  hiddenWorkCount: number;
  htmlPublications?: HtmlPublication[];
  lastWorkItemId?: string | null;
  presentation: TurnWorkPresentation;
  startedAtUnixMs?: number | null;
  state: TurnWorkState;
  turnId: string;
  visibleWorkCount: number;
  workCount: number;
  [k: string]: unknown;
}
export interface AgentWorkGraphProjection {
  /**
   * Stable, bounded nodes in the exact root graph. No prompt, provider,
   * model, thread title, runtime path, or other private payload is exposed.
   */
  nodes: AgentWorkNodeProjection[];
  queuedCount: number;
  rootExecutionId: AgentExecutionId;
  runningCount: number;
  /**
   * True while one or more authorized nodes are durably queued for
   * server-owned capacity. This is resource state, not an authorization
   * failure and never implies that the whole graph is blocked.
   */
  saturated: boolean;
  terminalCount: number;
  /**
   * Monotonic persisted resource-state timestamp used only to reject stale
   * graph projections racing with live queue/promotion/finalization events.
   */
  updatedAtUnixMicros: number;
}
export interface AgentWorkNodeProjection {
  executionId: AgentExecutionId;
  progressLabel?: string | null;
  progressRevision: number;
  state: AgentWorkNodeState;
}
/**
 * An exact Gateway-created HTML publication. Generic HTML attachments never
 * acquire this descriptor based on MIME alone.
 */
export interface HtmlPublication {
  artifact: ArtifactRef;
  callId: string;
  threadId: string;
  title: string;
  turnId: string;
  workspaceId: string;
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
export interface TurnPermissionRequestOpenedNotification {
  request: TurnPermissionApprovalRequest;
  [k: string]: unknown;
}
export interface TurnPermissionApprovalRequest {
  action: TurnPermissionActionKind;
  details?: TurnPermissionApprovalRequestDetail[];
  reason: TurnPermissionDecisionReason;
  request_id: string;
  scope_hash: string;
  secret_fields?: SecretField[];
  summary?: string | null;
  thread_id: string;
  tool_name: string;
  turn_id: string;
  visible_thread_ids?: string[];
  workspace_id: string;
  [k: string]: unknown;
}
export interface TurnPermissionApprovalRequestDetail {
  label: string;
  monospace?: boolean;
  value: string;
  [k: string]: unknown;
}
export interface SecretField {
  account?: string | null;
  description: string;
  environment?: string | null;
  header?: string | null;
  /**
   * Optional constraints on the HTTP use the user confirms in the form.
   */
  method?: string | null;
  name: string;
  origin?: string | null;
  path?: string | null;
  /**
   * Display copy for this request only. Older pending forms omit it.
   */
  question?: string;
  [k: string]: unknown;
}
export interface TurnPermissionRequestResolvedNotification {
  request_id: string;
  resolution: TurnPermissionApprovalResolution;
  thread_id: string;
  turn_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface TurnExecutionWindowStartedNotification {
  started_at_unix_ms: number;
  status: ExecutionWindowStatus;
  thread_id: string;
  turn_id: string;
  window_id: string;
  window_index: number;
  workspace_id: string;
  [k: string]: unknown;
}
export interface TurnExecutionWindowExhaustedNotification {
  agent_round_count: number;
  exhausted_at_unix_ms: number;
  exhaustion_reason: ExecutionWindowExhaustionReason;
  limit: number;
  observed: number;
  provider_token_count?: number | null;
  reason: string;
  started_at_unix_ms: number;
  status: ExecutionWindowStatus;
  thread_id: string;
  tool_call_count: number;
  turn_id: string;
  window_id: string;
  window_index: number;
  workspace_id: string;
  [k: string]: unknown;
}
export interface TurnExecutionWindowCheckpointedNotification {
  checkpoint_id: string;
  checkpoint_kind: string;
  created_at_unix_ms: number;
  payload_bytes: number;
  status: ExecutionWindowStatus;
  thread_id: string;
  turn_id: string;
  window_id: string;
  window_index: number;
  workspace_id: string;
  [k: string]: unknown;
}
export interface TurnExecutionWindowContinuedNotification {
  checkpoint_id: string;
  continued_at_unix_ms: number;
  previous_window_id: string;
  previous_window_index: number;
  status: ExecutionWindowStatus;
  thread_id: string;
  turn_id: string;
  window_id: string;
  window_index: number;
  workspace_id: string;
  [k: string]: unknown;
}
export interface TurnExecutionWindowBlockedNotification {
  blocked_at_unix_ms: number;
  checkpoint_id?: string | null;
  exhaustion_reason?: ExecutionWindowExhaustionReason | null;
  reason: string;
  status: ExecutionWindowStatus;
  thread_id: string;
  total_tool_calls: number;
  total_windows: number;
  turn_id: string;
  window_id: string;
  window_index: number;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ItemStartedNotification {
  item: TurnItem;
  thread_id: string;
  turn_id: string;
  workspace_id: string;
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
export interface TurnSkillCapabilitySummary {
  label: string;
  owner?: string | null;
  pack?: TurnSkillPackPresentationSummary | null;
  skillId: SkillId;
  slug: string;
  sourceKind: string;
  [k: string]: unknown;
}
export interface TurnSkillPackPresentationSummary {
  label: string;
  packId: SkillPackId;
  [k: string]: unknown;
}
export interface TurnPluginCapabilitySummary {
  expectedRevision: number;
  icon?: ImageReference | null;
  label: string;
  pluginId: string;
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
export interface TurnAppCapabilitySummary {
  appId: string;
  darkIcon?: ImageReference | null;
  expectedRevision: number;
  icon?: ImageReference | null;
  label: string;
  [k: string]: unknown;
}
export interface TurnSkillPackCapabilitySummary {
  label: string;
  packId: SkillPackId;
  [k: string]: unknown;
}
export interface TurnMcpServerCapabilitySummary {
  id: string;
  label: string;
  name: string;
  scopeKind: McpScopeKind;
  [k: string]: unknown;
}
export interface TurnMcpToolCapabilitySummary {
  id: string;
  label: string;
  rawToolName: string;
  scopeKind: McpScopeKind;
  serverName: string;
  [k: string]: unknown;
}
export interface MarkdownDocument {
  blocks?: MarkdownBlock[];
  [k: string]: unknown;
}
export interface MarkdownInline {
  type: 'paragraph';
  [k: string]: unknown;
}
export interface MarkdownInline1 {
  marks?: MarkdownMark[];
  text: string;
  [k: string]: unknown;
}
export interface MarkdownMark {
  end: number;
  kind: MarkdownMarkKind;
  start: number;
  [k: string]: unknown;
}
export interface MarkdownList {
  type: 'list';
  [k: string]: unknown;
}
export interface LinkedTaskView {
  gatewayName: string;
  referenceId: string;
  runId?: string | null;
}
export interface ToolOutputSummary {
  kind: 'summary';
  [k: string]: unknown;
}
export interface ToolObservation {
  attemptId: number;
  eventSeq: number;
  monoNs: number;
  omittedPhaseBoundaries?: number;
  outputSizes?: ToolOutputMeasurements | null;
  parentOperationId?: string | null;
  phaseBoundaries?: ToolPhaseBoundary[];
  pipelineStage: string;
  processRunId?: string | null;
  toolCallId: string;
  traceId: string;
  tsUnixMs: number;
  turnId: string;
  [k: string]: unknown;
}
export interface ToolOutputMeasurements {
  basis: string;
  capturedTextBytes: number;
  modelProjectionTextBytes: number;
  /**
   * Prepared handler representation; persistence is a separate acknowledged fact.
   */
  preparedSourceBytes: number;
  [k: string]: unknown;
}
/**
 * Content-free source boundaries, bounded per invocation. All mono_ns values
 * belong to the enclosing observation's process_run_id.
 */
export interface ToolPhaseBoundary {
  attemptId: number;
  localSequence: number;
  monoNs: number;
  phase: string;
  tsUnixMs: number;
  [k: string]: unknown;
}
export interface ToolOutcome {
  errorClass?: ToolErrorClass | null;
  incomplete: boolean;
  incompleteReason?: string | null;
  retryHint?: string | null;
  shouldRetry: boolean;
  status: ToolOutcomeStatus;
  [k: string]: unknown;
}
export interface ToolOutputPolicySnapshot {
  deltas: DeltaOutputPolicy;
  llm: LlmOutputPolicy;
  llmRetention: LlmRetentionPolicy;
  recovery: RecoveryOutputPolicy;
  storage: StorageOutputPolicy;
  timeline: TimelineOutputPolicy;
  [k: string]: unknown;
}
export interface ToolRecoveryView {
  contentFingerprint?: string | null;
  continuation?: unknown;
  diagnosticExcerpt?: string | null;
  diagnosticSummary?: string | null;
  errorClass?: string | null;
  incompleteReason?: string | null;
  outputFingerprint?: string | null;
  retryHint?: string | null;
  wasTruncated: boolean;
  [k: string]: unknown;
}
export interface ToolRecoveryPolicySnapshot {
  baseBackoffSecs: number;
  canResume: boolean;
  idempotencyMode: ToolRecoveryIdempotencyMode;
  maxAttempts: number;
  maxWallClockSecs: number;
  noProgressLimit: number;
  resolvedAction: RecoveryAction;
  retryClass: ToolRecoveryRetryClass;
  [k: string]: unknown;
}
export interface ToolOutputSummary1 {
  kind: 'summary';
  [k: string]: unknown;
}
export interface WebSearchResultItem {
  publishedAt?: string | null;
  rank: number;
  snippet: string;
  source: string;
  title: string;
  url: string;
  [k: string]: unknown;
}
export interface WebFetchLink {
  text: string;
  url: string;
  [k: string]: unknown;
}
export interface ItemDeltaNotification {
  delta: string;
  item_id: string;
  markdown?: MarkdownDocument | null;
  markdown_version?: number | null;
  payload?: unknown;
  stream?: ItemDeltaStream | null;
  thread_id: string;
  turn_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ItemTimeoutDetectedNotification {
  attempt_number: number;
  item_id: string;
  item_type: TurnItemType;
  reason: TurnItemTimeoutReason;
  recovery_job_id?: string | null;
  thread_id: string;
  turn_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ItemRecoveryOpenedNotification {
  action: RecoveryAction;
  attempt_number: number;
  item_id: string;
  item_type: TurnItemType;
  recovery_job_id: string;
  thread_id: string;
  trigger: RecoveryTrigger;
  turn_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ItemRecoveryAttachedNotification {
  action: RecoveryAction;
  existing_status: RecoveryJobStatus;
  item_id: string;
  item_type: TurnItemType;
  next_attempt_number: number;
  recovery_item_id: string;
  recovery_item_type: TurnItemType;
  recovery_job_id: string;
  thread_id: string;
  trigger: RecoveryTrigger;
  turn_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ItemRetryScheduledNotification {
  attempt_number: number;
  item_id: string;
  item_type: TurnItemType;
  next_run_at_unix: number;
  reason?: string | null;
  recovery_job_id: string;
  thread_id: string;
  turn_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ItemRetryAttemptStartedNotification {
  attempt_number: number;
  item_id: string;
  item_type: TurnItemType;
  recovery_job_id: string;
  thread_id: string;
  turn_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ItemRecoverySucceededNotification {
  attempt_number: number;
  item_id: string;
  item_type: TurnItemType;
  recovery_job_id: string;
  thread_id: string;
  turn_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ItemRecoveryExhaustedNotification {
  attempt_number: number;
  error_message: string;
  item_id: string;
  item_type: TurnItemType;
  recovery_job_id: string;
  status: RecoveryJobStatus;
  thread_id: string;
  turn_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ItemToolRetryScheduledNotification {
  attempt_number: number;
  budgets?: ToolRetryBudgetUsage[];
  error_class: ToolRetryErrorClass;
  failure_signature_fingerprint: string;
  item_id: string;
  item_type: TurnItemType;
  reason: string;
  retry_hint: string;
  thread_id: string;
  tool_name: string;
  tool_retry_episode_id: string;
  turn_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ToolRetryBudgetUsage {
  kind: ToolRetryBudgetKind;
  limit: number;
  used: number;
  [k: string]: unknown;
}
export interface ItemToolRetryResolvedNotification {
  attempt_number: number;
  budgets?: ToolRetryBudgetUsage[];
  item_id: string;
  item_type: TurnItemType;
  reason: string;
  resolution: ToolRetryResolution;
  thread_id: string;
  tool_name: string;
  tool_retry_episode_id: string;
  turn_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ItemToolRetryExhaustedNotification {
  attempt_number: number;
  budgets?: ToolRetryBudgetUsage[];
  error_class: ToolRetryErrorClass;
  exhaustion_kind: ToolRetryExhaustionKind;
  failure_signature_fingerprint: string;
  item_id: string;
  item_type: TurnItemType;
  reason: string;
  thread_id: string;
  tool_name: string;
  tool_retry_episode_id: string;
  turn_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ItemCompletedNotification {
  item: TurnItem;
  thread_id: string;
  turn_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ItemUpdatedNotification {
  item: TurnItem;
  thread_id: string;
  turn_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface TurnToolLoopBudgetExceededNotification {
  action: ToolLoopBudgetAction;
  limit: number;
  limit_kind: ToolLoopBudgetLimitKind;
  observed: number;
  reason: string;
  thread_id: string;
  turn_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ContextCompressingNotification {
  message: string;
  thread_id: string;
  turn_id: string;
  [k: string]: unknown;
}
export interface ContextCompressedNotification {
  compressed_tokens: number;
  thread_id: string;
  turn_id: string;
  [k: string]: unknown;
}
export interface SkillsChangedNotification {
  changes?: SkillChangedItem[];
  created_at: number;
  pack_changes?: SkillPackChangedItem[];
  reason: string;
  snapshot_version: number;
  workspace_id: string;
  [k: string]: unknown;
}
export interface SkillChangedItem {
  change_type: string;
  fingerprint_after?: string | null;
  fingerprint_before?: string | null;
  owner?: string | null;
  skill_id: SkillId;
  slug: string;
  source_kind: string;
  [k: string]: unknown;
}
export interface SkillPackChangedItem {
  change_type: string;
  name_after?: string | null;
  name_before?: string | null;
  pack_id: SkillPackId;
  [k: string]: unknown;
}
export interface PluginsChangedNotification {
  plugin_id: string;
  revision: number;
  workspace_id: string;
  [k: string]: unknown;
}
export interface AppsChangedNotification {
  app_id: string;
  execution_id?: string | null;
  revision: number;
  runtime_only?: boolean;
  workspace_id: string;
  [k: string]: unknown;
}
export interface SkillsUploadChunkAckNotification {
  error?: string | null;
  len: number;
  next_offset: number;
  offset: number;
  received_bytes: number;
  upload_id: string;
  [k: string]: unknown;
}
export interface McpOAuthNotification {
  /**
   * Authorization URLs contain ephemeral state. Debug must redact them.
   */
  authorization_url?: string | null;
  diagnostic?: string | null;
  flow_id?: string | null;
  name: string;
  scope_kind: McpScopeKind;
  server_id: string;
  state: McpOAuthState;
  workspace_id: string;
  [k: string]: unknown;
}
export interface McpChangedNotification {
  changed?: McpChangedItem[];
  snapshot_version: number;
  workspace_id: string;
  [k: string]: unknown;
}
export interface McpChangedItem {
  action: McpChangedAction;
  name: string;
  source_kind: McpSourceKind;
  [k: string]: unknown;
}
export interface McpServerStatusChangedNotification {
  server: McpServerStatusItem;
  snapshot_version: number;
  workspace_id: string;
  [k: string]: unknown;
}
export interface McpServerStatusItem {
  id: string;
  name: string;
  runtime: McpRuntimeStatus;
  scope_kind: McpScopeKind;
  status: McpServerStatus;
  [k: string]: unknown;
}
export interface McpRuntimeStatus {
  last_seen_at?: number | null;
  live: boolean;
  state: McpRuntimeState;
  [k: string]: unknown;
}
export interface McpServerCatalogChangedNotification {
  catalog_version: string;
  name: string;
  prompts_count: number;
  resource_templates_count: number;
  resources_count: number;
  server_id: string;
  snapshot_version: number;
  tools_count: number;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ArtifactCreatedNotification {
  artifact: ArtifactSummary;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ArtifactSummary {
  artifact: ArtifactRef;
  bindings?: ArtifactBindingSummary[];
  created_at: number;
  created_by_actor_id?: string | null;
  created_by_kind: ArtifactCreatedByKind;
  metadata?: {
    [k: string]: unknown;
  };
  primary_thread_id?: string | null;
  updated_at: number;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ArtifactBindingSummary {
  binding_id: string;
  binding_kind: ArtifactBindingKind;
  created_at: number;
  direction: ArtifactBindingDirection;
  item_index?: number | null;
  message_id?: string | null;
  role?: ArtifactRole | null;
  task_id?: string | null;
  task_run_id?: string | null;
  thread_id?: string | null;
  tool_call_id?: string | null;
  turn_id?: string | null;
  turn_item_id?: string | null;
  version_id?: string | null;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ArtifactUpdatedNotification {
  artifact: ArtifactSummary;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ArtifactDeletedNotification {
  artifact_id: string;
  deleted_at: number;
  status: ArtifactStatus;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ThreadArtifactsChangedNotification {
  artifact_ids?: string[];
  generated_at: number;
  reason: string;
  thread_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ArtifactProjectionUpdatedNotification {
  artifact_id: string;
  projection_kind: ArtifactProjectionKind;
  status: ArtifactProjectionStatus;
  updated_at: number;
  version_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface ArtifactUploadProgressNotification {
  next_offset: number;
  received_bytes: number;
  total_size_bytes: number;
  upload_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface TaskCreatedNotification {
  context: TaskNotificationContext;
  task: Task;
  [k: string]: unknown;
}
export interface TaskNotificationContext {
  eventId: string;
  parentTaskId?: string | null;
  rootTaskId?: string | null;
  runId?: string | null;
  sequence: number;
  taskId: string;
  threadId?: string | null;
  turnId?: string | null;
  workspaceId: string;
  [k: string]: unknown;
}
export interface Task {
  completedAt?: number | null;
  concurrencyPolicy?: TaskConcurrencyPolicy | null;
  createdAt: number;
  createdByThreadId?: string | null;
  createdByTurnId?: string | null;
  deliveryPolicy?: TaskDeliveryPolicy | null;
  error?: TaskError | null;
  executorKind: TaskExecutorKind;
  goal: string;
  id: string;
  lifecyclePolicy?: TaskLifecyclePolicy | null;
  metadata?: TaskMetadata | null;
  ownerId?: string | null;
  ownerKind: TaskOwnerKind;
  parentTaskId?: string | null;
  priority: number;
  result?: TaskResult | null;
  retryPolicy?: TaskRetryPolicy | null;
  revision: number;
  rootTaskId?: string | null;
  status: TaskStatus;
  timeoutPolicy?: TaskTimeoutPolicy | null;
  title: string;
  updatedAt: number;
  workspaceId: string;
  [k: string]: unknown;
}
export interface TaskConcurrencyPolicy {
  key?: string | null;
  maxParallelRuns: number;
  onConflict: TaskConcurrencyConflictPolicy;
  [k: string]: unknown;
}
export interface TaskDeliveryPolicy {
  format: TaskDeliveryFormat;
  includeResult: boolean;
  mode: TaskDeliveryMode;
  /**
   * Canonical target persisted by Gateway. Callers provide this only for
   * `ExactThread`; for semantic targets it is server-owned output.
   */
  threadId?: string | null;
  /**
   * Required for `Thread` delivery. Gateway resolves semantic targets to a
   * canonical `thread_id` before persisting the Task.
   */
  threadTarget?: TaskDeliveryThreadTarget | null;
  webhookUrl?: string | null;
  [k: string]: unknown;
}
export interface TaskError {
  class: TaskErrorClass;
  code: string;
  details?: TaskValue | null;
  failedRunId?: string | null;
  message: string;
  recoveryDiagnostic?: RecoveryDiagnostic | null;
  [k: string]: unknown;
}
export interface RecoveryDiagnostic {
  lastFailure?: RecoveryProviderFailure | null;
  stopReason?: RecoveryStopReason | null;
}
export interface RecoveryProviderFailure {
  class: ProviderFailureClass;
  errorReason?: ProviderErrorReason | null;
  httpStatus?: number | null;
  rawResponse?: ProviderErrorResponse | null;
  requestId?: ProviderRequestId | null;
  retryAfterMs?: number | null;
  stage: ProviderFailureStage;
  transport: ProviderTransportKind;
}
/**
 * Original provider error response, bounded by the transport limit for local storage.
 * Debug output deliberately omits all payloads; public prose never uses them.
 */
export interface ProviderErrorResponse {
  body: string;
  processingError?: string | null;
  streamContext?: string | null;
  truncated: boolean;
}
export interface TaskLifecyclePolicy {
  attachment: TaskAttachmentMode;
  completion: TaskCompletionBehavior;
  onParentCancel: TaskParentTerminalAction;
  onParentFailure: TaskParentTerminalAction;
  [k: string]: unknown;
}
export interface TaskMetadata {
  composerWork?: TaskComposerWork | null;
  data?: TaskValue | null;
  /**
   * Server-owned durable decision to stop future runs.
   */
  finishRequest?: TaskFinishRequest | null;
  labels?: string[];
  [k: string]: unknown;
}
export interface TaskComposerWork {
  launch: TurnStartParams;
  version: number;
  [k: string]: unknown;
}
export interface TurnStartParams {
  /**
   * Explicit, bounded cross-capsule delegations requested for this root
   * Agent execution. These are authorization inputs, never prompt content.
   */
  agent_delegation_routes?: AgentRootDelegationRequest[];
  /**
   * Typed identity/profile intent for a root Agent Turn. When omitted, the
   * protected Pioneer identity is selected, or the exact CLI identity named
   * by `execution_backend` is used.
   */
  agent_launch?: AgentLaunchSelection | null;
  capabilities?: TurnCapability[];
  cli_runtime_options?: TurnCLIRuntimeOptions | null;
  context_authority?: string | null;
  /**
   * User-owned model choice; absent means Auto, not inheritance of a wider override.
   */
  context_window?: number | null;
  execution_backend?: AgentExecutionBackend | null;
  input?: UserInput[];
  mentioned_principal_ids?: PrincipalId[];
  mode?: ThreadMode | null;
  model?: string | null;
  model_provider?: string | null;
  permission_profile?: TurnPermissionProfileSelection | null;
  reasoning?: TurnReasoningSelection | null;
  reply_to_turn_id?: string | null;
  sandbox_policy?: SandboxPolicy | null;
  service_mode?: NativeServiceModeSelection | null;
  thread_id: string;
  turn_id: string;
  [k: string]: unknown;
}
/**
 * Optional typed extension accepted by `turn/start` for automatic,
 * short-lived root-execution delegation. It is deliberately separate from
 * the prompt and has no participant/role/ACL fields.
 */
export interface AgentRootDelegationRequest {
  allowedActions: AgentRouteAction[];
  destinationAgentIdentityId?: AgentIdentityId | null;
  destinationProfileId?: AgentExecutionProfileId | null;
  destinationThreadId: string;
  disclosure: AgentRouteDisclosurePolicy;
  expiresAt: number;
  idempotencyKey: string;
  returnRouteId?: AgentDelegationRouteId | null;
}
export interface AgentRouteDisclosurePolicy {
  /**
   * Exact, already-authorized artifact handles. Raw files and paths are
   * never represented by this flag.
   */
  artifacts?: boolean;
  /**
   * Bounded conversation excerpts or summaries selected by server policy.
   */
  context?: boolean;
  /**
   * Result return is a separate disclosure class: allowing ordinary text
   * must never imply that a full Task result can cross a capsule boundary.
   */
  resultReturn?: 'none' | 'summary_only' | 'full_result';
  /**
   * Explicit text authored for the routed operation.
   */
  text?: boolean;
  /**
   * Explicit user-provided Task inputs. This is deliberately independent
   * from Agent-authored text and inherited conversation context.
   */
  userInput?: boolean;
}
export interface AgentLaunchSelection {
  agent: AgentIdentitySelection;
  execution: AgentExecutionSelection;
}
export interface AgentExecutionSelection {
  mcpServerIds?: string[];
  permissionProfile?: TurnPermissionProfileSelection | null;
  profile: AgentExecutionProfileSelection;
  reasoning?: TurnReasoningSelection | null;
  /**
   * Exact normalized capabilities for a durable Task launch. Legacy launches
   * use skill_ids and mcp_server_ids when this field is empty.
   */
  selectedCapabilities?: TurnCapability[];
  skillIds?: SkillId[];
}
export interface TurnPermissionProfileSelection {
  mode: TurnPermissionMode;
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
export interface SandboxPolicy {
  mode: SandboxMode;
  [k: string]: unknown;
}
/**
 * A user-directed final soft stop; this is not evidence that the goal succeeded.
 */
export interface TaskFinishRequest {
  /**
   * Earliest admitted run whose real outcome contributes to the final state.
   */
  firstRunNumber: number;
  reason?: string | null;
  requestedAt: number;
  [k: string]: unknown;
}
export interface TaskResult {
  artifacts?: TaskArtifact[];
  completedByRunId?: string | null;
  data?: TaskValue | null;
  summary?: string | null;
  [k: string]: unknown;
}
export interface TaskArtifact {
  artifactId?: string | null;
  metadata?: TaskValue | null;
  mimeType?: string | null;
  path?: string | null;
  url?: string | null;
  versionId?: string | null;
  [k: string]: unknown;
}
export interface TaskRetryPolicy {
  backoff: TaskRetryBackoffKind;
  initialDelaySeconds?: number | null;
  maxAttempts: number;
  maxDelaySeconds?: number | null;
  retryOn?: TaskErrorClass[];
  [k: string]: unknown;
}
export interface TaskTimeoutPolicy {
  heartbeatTimeoutSeconds?: number | null;
  queueTimeoutSeconds?: number | null;
  runTimeoutSeconds?: number | null;
  [k: string]: unknown;
}
export interface TaskScheduledNotification {
  context: TaskNotificationContext;
  trigger: TaskTrigger;
  [k: string]: unknown;
}
export interface TaskTrigger {
  createdAt: number;
  id: string;
  lastFireAt?: number | null;
  nextFireAt?: number | null;
  spec: TaskTriggerSpec;
  status: TaskTriggerStatus;
  taskId: string;
  updatedAt: number;
  /**
   * Opaque keystore reference; the bearer secret is never persisted here.
   */
  webhookSecretRef?: string | null;
  [k: string]: unknown;
}
export interface TaskTriggerCatchUpPolicy {
  maxCount?: number | null;
  mode: TaskTriggerCatchUpMode;
  [k: string]: unknown;
}
export interface TaskExternalTriggerFilter {
  expression?: string | null;
  fields?: {
    [k: string]: TaskValue;
  };
  [k: string]: unknown;
}
export interface TaskDependencyTriggerPolicy {
  dependsOnTaskIds?: string[];
  events?: TaskSubscriptionEvent[];
  mode: TaskDependencyTriggerMode;
  schedule?: TaskSubscriptionSchedule | null;
  [k: string]: unknown;
}
export interface TaskQueuedNotification {
  context: TaskNotificationContext;
  run?: TaskRun | null;
  [k: string]: unknown;
}
export interface TaskRun {
  attemptNumber: number;
  completedAt?: number | null;
  createdAt: number;
  error?: TaskError | null;
  executorKind: TaskExecutorKind;
  heartbeatAt?: number | null;
  id: string;
  lockExpiresAt?: number | null;
  lockedBy?: string | null;
  parentRunId?: string | null;
  readyAt?: number | null;
  result?: TaskResult | null;
  retryOfRunId?: string | null;
  runGroupId: string;
  runNumber: number;
  startedAt?: number | null;
  status: TaskRunStatus;
  taskId: string;
  triggerId?: string | null;
  /**
   * External data accepted for this occurrence, preserved across retries.
   */
  triggerInput?: TaskRunTriggerInput | null;
  updatedAt: number;
  [k: string]: unknown;
}
export interface TaskRunTriggerInput {
  body: string;
  contentType?: string | null;
  encoding: TaskRunInputEncoding;
  scheduledAt?: number | null;
  taskEvent?: TaskSubscriptionSource | null;
  [k: string]: unknown;
}
export interface TaskSubscriptionSource {
  candidateId?: string | null;
  event: TaskSubscriptionEvent;
  eventId: string;
  runId: string;
  taskId: string;
  [k: string]: unknown;
}
export interface TaskRunCreatedNotification {
  context: TaskNotificationContext;
  run: TaskRun;
  [k: string]: unknown;
}
export interface TaskRunStartedNotification {
  context: TaskNotificationContext;
  run: TaskRun;
  [k: string]: unknown;
}
export interface TaskProgressNotification {
  context: TaskNotificationContext;
  details?: TaskProgressDetails | null;
  message: string;
  [k: string]: unknown;
}
export interface TaskProgressDetails {
  data?: TaskValue | null;
  percent?: number | null;
  stage?: string | null;
  [k: string]: unknown;
}
export interface TaskRunCompletedNotification {
  context: TaskNotificationContext;
  run: TaskRun;
  [k: string]: unknown;
}
export interface TaskRunFailedNotification {
  context: TaskNotificationContext;
  run: TaskRun;
  [k: string]: unknown;
}
export interface TaskCompletedNotification {
  context: TaskNotificationContext;
  task: Task;
  [k: string]: unknown;
}
export interface TaskFailedNotification {
  context: TaskNotificationContext;
  task: Task;
  [k: string]: unknown;
}
export interface TaskCancelledNotification {
  context: TaskNotificationContext;
  task: Task;
  [k: string]: unknown;
}
export interface TaskDetachedNotification {
  context: TaskNotificationContext;
  task: Task;
  [k: string]: unknown;
}
export interface TaskUpdatedNotification {
  agentSpec?: TaskAgentSpec | null;
  changedFields?: string[];
  context: TaskNotificationContext;
  task: Task;
  trigger?: TaskTrigger | null;
  [k: string]: unknown;
}
export interface TaskAgentSpec {
  agentNickname?: string | null;
  agentRole?: string | null;
  contextPolicy?: TaskAgentContextPolicy | null;
  createdAt: number;
  depth: number;
  id: string;
  maxDepth: number;
  model?: string | null;
  modelProvider?: string | null;
  permissionCap?: TurnPermissionProfileCap | null;
  prompt: TaskAgentPrompt;
  resultContract?: TaskAgentResultContract | null;
  reviewPolicy?: TaskAgentReviewPolicy | null;
  runId?: string | null;
  securityCap?: TaskAgentSecurityCap | null;
  taskId: string;
  toolPolicy?: TaskAgentToolPolicy | null;
  updatedAt: number;
  [k: string]: unknown;
}
export interface TaskAgentContextPolicy {
  customContext?: TaskAgentContext | null;
  includeArtifacts: boolean;
  includeParentSummary: boolean;
  maxTurns?: number | null;
  mode: TaskAgentContextMode;
  [k: string]: unknown;
}
export interface TaskAgentContext {
  attachments?: TaskAgentInputAttachment[];
  references?: TaskAgentInputReference[];
  text?: string | null;
  variables?: TaskAgentInputVariable[];
  [k: string]: unknown;
}
export interface TaskAgentInputAttachment {
  artifactId?: string | null;
  kind: TaskAgentInputAttachmentKind;
  mimeType?: string | null;
  name?: string | null;
  path?: string | null;
  url?: string | null;
  versionId?: string | null;
  [k: string]: unknown;
}
export interface TaskAgentInputReference {
  id: string;
  kind: TaskAgentInputReferenceKind;
  label?: string | null;
  versionId?: string | null;
  [k: string]: unknown;
}
export interface TaskAgentInputVariable {
  name: string;
  value: TaskValue;
  [k: string]: unknown;
}
export interface TurnPermissionProfileCap {
  effective_policy: ToolPermissionPolicySnapshot;
  mode: TurnPermissionMode;
  [k: string]: unknown;
}
export interface TaskAgentPrompt {
  goal: string;
  input?: TaskAgentInput | null;
  instructions?: string[];
  outputInstructions?: string | null;
  [k: string]: unknown;
}
export interface TaskAgentInput {
  attachments?: TaskAgentInputAttachment[];
  references?: TaskAgentInputReference[];
  text?: string | null;
  variables?: TaskAgentInputVariable[];
  [k: string]: unknown;
}
export interface TaskAgentResultContract {
  format: TaskAgentResultFormat;
  required: boolean;
  schema?: TaskSchema | null;
  [k: string]: unknown;
}
export interface TaskSchema {
  description?: string | null;
  name?: string | null;
  schema: TaskValue;
  [k: string]: unknown;
}
export interface TaskAgentReviewPolicy {
  /**
   * Mandatory-review marker: never resolve this policy through the legacy review timeout. Legacy records default to false.
   */
  disableTimeoutAcceptance?: boolean;
  /**
   * Configured cap for new occurrences. Unlimited uses u32::MAX for older clients.
   */
  maxRevisionRounds: number;
  mode: TaskAgentReviewMode;
  requireExplicitAcceptance: boolean;
  resolutionStrategy: TaskResultReviewResolutionStrategy;
  reviewers?: TaskResultReviewerSpec[];
  /**
   * Server-owned override for this occurrence only.
   */
  runRevisionBudget?: TaskRevisionBudget | null;
  /**
   * True when the configured cap is unlimited. A run override takes precedence.
   */
  unlimitedRevisionRounds?: boolean;
  [k: string]: unknown;
}
export interface TaskResultReviewerSpec {
  agentNickname?: string | null;
  agentRole?: string | null;
  required: boolean;
  reviewerKind: TaskResultReviewerKind;
  weight?: number | null;
  [k: string]: unknown;
}
export interface TaskRevisionBudget {
  /**
   * Required. A non-negative integer sets the cap. Null removes the cap.
   */
  maxRevisionRounds: number | null;
}
export interface TaskAgentSecurityCap {
  maxFilesystemEntries?: TurnFilesystemSandboxEntry[];
  /**
   * Distinguishes a restricted cap with zero roots from an unrestricted
   * cap, whose bounded-root list is also empty. Legacy records omit this
   * field and are interpreted conservatively by the Gateway.
   */
  maxFilesystemKind?: TurnFilesystemSandboxKind | null;
  maxNetworkPolicy: TurnNetworkPolicySnapshot;
  maxPermissionProfile: TurnPermissionProfileCap;
  maxProcessPolicy: TurnProcessPolicySnapshot;
  maxSandboxMode: TurnSandboxMode;
  [k: string]: unknown;
}
export interface TurnFilesystemSandboxEntry {
  access: TurnFilesystemAccess;
  path: TurnFilesystemSandboxPath;
  provenance: TurnSecurityRuleProvenance;
  resolved_path?: string | null;
  [k: string]: unknown;
}
export interface TurnNetworkPolicySnapshot {
  allow_localhost: boolean;
  allow_unix_sockets: boolean;
  allowed_domains?: string[];
  denied_domains?: string[];
  mode: TurnNetworkMode;
  [k: string]: unknown;
}
export interface TurnProcessPolicySnapshot {
  command_risk: TurnCommandRiskPolicy;
  environment: TurnEnvironmentPolicy;
  shell: TurnShellPolicy;
  timeout: TurnProcessTimeoutPolicy;
  [k: string]: unknown;
}
export interface TurnCommandRiskPolicy {
  allowed_command_families?: string[];
  denied_commands?: string[];
  [k: string]: unknown;
}
export interface TurnEnvironmentPolicy {
  allowed_vars?: string[];
  denied_patterns?: string[];
  inherit: boolean;
  [k: string]: unknown;
}
export interface TurnShellPolicy {
  allow_session_inheritance: boolean;
  allow_stdin: boolean;
  enabled: boolean;
  [k: string]: unknown;
}
export interface TurnProcessTimeoutPolicy {
  max_duration_ms: number;
  [k: string]: unknown;
}
export interface TaskAgentToolPolicy {
  allowedPaths?: string[];
  allowedTools?: string[];
  deniedTools?: string[];
  networkAccess: boolean;
  writeMode: TaskAgentWriteMode;
  [k: string]: unknown;
}
export interface TaskRescheduledNotification {
  context: TaskNotificationContext;
  reason: TaskRescheduleReason;
  trigger: TaskTrigger;
  [k: string]: unknown;
}
export interface TaskPausedNotification {
  context: TaskNotificationContext;
  reason?: string | null;
  task: Task;
  triggers?: TaskTrigger[];
  [k: string]: unknown;
}
export interface TaskResumedNotification {
  context: TaskNotificationContext;
  reason?: string | null;
  task: Task;
  triggers?: TaskTrigger[];
  [k: string]: unknown;
}
export interface TaskDeliveryQueuedNotification {
  childThreadId?: string | null;
  childTurnId?: string | null;
  context: TaskNotificationContext;
  delivery: TaskDelivery;
  errorPreview?: string | null;
  summary?: string | null;
  [k: string]: unknown;
}
export interface TaskDelivery {
  attemptCount: number;
  createdAt: number;
  deliveredAt?: number | null;
  deliveredNotificationId?: string | null;
  deliveredTurnId?: string | null;
  deliveryKey: string;
  errorSnapshot?: TaskError | null;
  id: string;
  lastError?: string | null;
  maxAttempts: number;
  mode: TaskDeliveryMode;
  nextAttemptAt?: number | null;
  resultSnapshot?: TaskResult | null;
  runId: string;
  status: TaskDeliveryStatus;
  targetThreadId?: string | null;
  targetUserId?: string | null;
  taskId: string;
  /**
   * Immutable semantic target captured when a thread delivery is created.
   */
  threadTarget?: TaskDeliveryThreadTarget | null;
  updatedAt: number;
  webhookUrl?: string | null;
  webhookUrlFingerprint?: string | null;
  workspaceId: string;
  [k: string]: unknown;
}
export interface TaskDeliveryStartedNotification {
  attempt: TaskDeliveryAttempt;
  context: TaskNotificationContext;
  delivery: TaskDelivery;
  [k: string]: unknown;
}
export interface TaskDeliveryAttempt {
  attemptNumber: number;
  completedAt?: number | null;
  deliveryId: string;
  error?: string | null;
  httpStatus?: number | null;
  id: string;
  responseFingerprint?: string | null;
  startedAt: number;
  status: TaskDeliveryAttemptStatus;
  [k: string]: unknown;
}
export interface TaskDeliveryDeliveredNotification {
  attempt: TaskDeliveryAttempt;
  context: TaskNotificationContext;
  delivery: TaskDelivery;
  [k: string]: unknown;
}
export interface TaskDeliveryFailedNotification {
  attempt: TaskDeliveryAttempt;
  context: TaskNotificationContext;
  delivery: TaskDelivery;
  [k: string]: unknown;
}
export interface TaskDeliveryCancelledNotification {
  context: TaskNotificationContext;
  delivery: TaskDelivery;
  reason?: string | null;
  [k: string]: unknown;
}
export interface TaskUserNotificationDeliveredNotification {
  /**
   * Exact immutable author of an agent-produced result. Scheduler/system
   * diagnostics leave this absent.
   */
  author?: AgentPresentationSnapshot | null;
  createdAt: number;
  /**
   * Canonical delivery receipt committed with the exact-recipient inbox
   * row. It is opaque to clients but preserves reconnect-safe provenance.
   */
  deliveryActionReceiptId?: string | null;
  deliveryId: string;
  error?: PublicTaskFailure | null;
  notificationId: string;
  recipientPrincipalId: string;
  result?: PublicTaskResult | null;
  runId: string;
  taskId: string;
  workspaceId: string;
  [k: string]: unknown;
}
export interface PublicTaskFailure {
  class: TaskErrorClass;
  error: PublicError;
  recoveryDiagnostic?: RecoveryDiagnostic | null;
  [k: string]: unknown;
}
/**
 * Stable, bounded failure presentation shared by RPC, voice and task
 * execution surfaces. Raw source chains are never part of this type.
 */
export interface PublicError {
  code: PublicErrorCode;
  correlation_id: string;
  message: string;
  retry_after_ms?: number | null;
  retryable: boolean;
  stage: PublicErrorStage;
  version: number;
  [k: string]: unknown;
}
export interface PublicTaskResult {
  artifacts?: PublicTaskArtifact[];
  summary?: string | null;
  [k: string]: unknown;
}
export interface PublicTaskArtifact {
  artifactId?: string | null;
  mimeType?: string | null;
  versionId?: string | null;
  [k: string]: unknown;
}
/**
 * An invalidation only: clients reload authoritative rows and count.
 */
export interface TaskCompletionInboxChangedNotification {
  workspaceId: string;
  [k: string]: unknown;
}
export interface TaskTreeChangedNotification {
  context: TaskNotificationContext;
  [k: string]: unknown;
}
export interface TaskRecoveredNotification {
  context: TaskNotificationContext;
  recoveredAt: number;
  [k: string]: unknown;
}
export interface MemoryChangedNotification {
  change_kind: MemoryChangeKind;
  memory_id: string;
  record?: MemoryRecord | null;
  scope: MemoryScope;
  [k: string]: unknown;
}
export interface MemoryRecord {
  access_count?: number;
  category: MemoryCategory;
  confidence: number;
  content: string;
  created_at: number;
  delete_reason?: string | null;
  deleted_at?: number | null;
  expires_at?: number | null;
  id: string;
  importance: number;
  key?: string | null;
  last_accessed_at?: number | null;
  metadata?: {
    [k: string]: unknown;
  };
  namespace?: string | null;
  provenance: MemoryProvenance;
  /**
   * Response-only assessment for this read; absence means not assessed.
   */
  recall_eligibility?: MemoryRecallEligibility | null;
  scope: MemoryScope;
  sensitivity: MemorySensitivity;
  source_context_kind?: MemorySourceContextKind | null;
  status: MemoryStatus;
  superseded_by?: string | null;
  updated_at: number;
  [k: string]: unknown;
}
export interface MemoryProvenance {
  created_by?: MemoryActor | null;
  source_item_id?: string | null;
  source_thread_id?: string | null;
  source_turn_id?: string | null;
  [k: string]: unknown;
}
export interface MemoryActor {
  id?: string | null;
  kind: MemoryActorKind;
  [k: string]: unknown;
}
export interface MemoryRecallEligibility {
  eligible: boolean;
  /**
   * Low-cardinality policy reason, never a payload or identifier.
   */
  reason: string;
  [k: string]: unknown;
}
export interface MemoryScope {
  key: string;
  kind: MemoryScopeKind;
  [k: string]: unknown;
}
export interface MemoryCandidateCreatedNotification {
  candidate: MemoryCandidate;
  [k: string]: unknown;
}
export interface MemoryCandidate {
  candidate_text: string;
  category: MemoryCategory;
  confidence: number;
  created_at: number;
  decided_at?: number | null;
  decision_reason?: string | null;
  id: string;
  key?: string | null;
  metadata?: {
    [k: string]: unknown;
  };
  provenance: MemoryProvenance;
  reason: string;
  scope: MemoryScope;
  source_context_kind?: MemorySourceContextKind | null;
  status: MemoryCandidateStatus;
  [k: string]: unknown;
}
export interface MemoryForgottenNotification {
  memory_ids?: string[];
  reason?: string | null;
  [k: string]: unknown;
}
export interface CLIRuntimeStatusChangedNotification {
  /**
   * Removes `runtime` from the client snapshot. The runtime payload remains
   * present so older clients safely render it as disabled instead of
   * retaining a stale ready entry.
   */
  removed?: boolean;
  /**
   * Monotonic workspace change revision. Every emitted delta has a distinct
   * revision, so clients can detect a dropped notification and reload the
   * complete authoritative snapshot.
   */
  revision?: number;
  runtime: RuntimeSummary;
  workspace_id: string;
  [k: string]: unknown;
}
export interface RuntimeSummary {
  account?: RuntimeAccountSnapshot | null;
  binary_path?: string | null;
  capabilities: RuntimeCapabilities;
  debug_native_events_enabled?: boolean;
  diagnostics?: RuntimeDiagnostic[];
  display_name: string;
  enabled: boolean;
  home_path?: string | null;
  kind: CLIAgentRuntimeKind;
  models_refreshed_at_unix_ms?: number | null;
  proxy_url?: string | null;
  recent_stderr?: string[];
  runtime_id: string;
  shadow_home_path?: string | null;
  status: RuntimeStatus;
  version?: string | null;
  [k: string]: unknown;
}
export interface RuntimeAccountSnapshot {
  account_id?: string | null;
  auth_method?: string | null;
  authenticated: boolean;
  display_name?: string | null;
  email?: string | null;
  plan?: string | null;
  [k: string]: unknown;
}
export interface RuntimeCapabilities {
  supports_approvals: boolean;
  supports_apps: boolean;
  supports_auth_management: boolean;
  supports_command_approvals: boolean;
  supports_compaction: boolean;
  supports_diff_updates: boolean;
  supports_file_change_approvals: boolean;
  supports_fork: boolean;
  supports_generated_schema_probe: boolean;
  supports_goal: boolean;
  supports_history_read: boolean;
  supports_interrupt: boolean;
  supports_mcp_tools?: boolean;
  supports_model_list: boolean;
  supports_resume: boolean;
  supports_review: boolean;
  supports_skills?: boolean;
  supports_steer: boolean;
  supports_thread_archive: boolean;
  supports_threads: boolean;
  supports_user_input_requests: boolean;
  [k: string]: unknown;
}
export interface RuntimeDiagnostic {
  code: string;
  level: RuntimeDiagnosticLevel;
  message: string;
  [k: string]: unknown;
}
export interface CLIRuntimeAccountUpdatedNotification {
  account?: RuntimeAccountSnapshot | null;
  kind?: CLIAgentRuntimeKind | null;
  runtime_id: string;
  status: RuntimeStatus;
  workspace_id: string;
  [k: string]: unknown;
}
export interface CLIRuntimeRequestOpenedNotification {
  item_id?: string | null;
  request: CLIRuntimePendingRequest;
  request_id: string;
  runtime_id: string;
  thread_id?: string | null;
  turn_id?: string | null;
  /**
   * Additional ancestor Thread capsules in which this child execution
   * request is intentionally visible and actionable.
   */
  visible_thread_ids?: string[];
  workspace_id: string;
  [k: string]: unknown;
}
export interface CLIRuntimePendingRequest {
  kind: CLIRuntimeRequestKind;
  message?: string | null;
  native_request_id?: string | null;
  payload?: unknown;
  title?: string | null;
  [k: string]: unknown;
}
export interface CLIRuntimeRequestResolvedNotification {
  item_id?: string | null;
  request_id: string;
  resolution: CLIRuntimeRequestResolution;
  runtime_id: string;
  thread_id?: string | null;
  turn_id?: string | null;
  /**
   * Mirrors the opened notification so clients can remove an ancestor-
   * projected request without waiting for a separate timeline refresh.
   */
  visible_thread_ids?: string[];
  workspace_id: string;
  [k: string]: unknown;
}
export interface CLIRuntimeAppsChangedNotification {
  apps: RuntimeAppInfo[];
  refreshed_at_unix_ms?: number | null;
  runtime_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
export interface RuntimeAppInfo {
  account_label?: string | null;
  description?: string | null;
  enabled?: boolean;
  id: string;
  name: string;
  payload?: unknown;
  status?: string | null;
  [k: string]: unknown;
}
export interface GatewayRemoteAccessStatusChangedNotification {
  status: GatewayRemoteAccessStatusSnapshot;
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
export interface GatewayThreadEpisodicVectorRefillStatusChangedNotification {
  downloaded_bytes?: number | null;
  local_model_status?: GatewayThreadEpisodicVectorLocalModelStatus | null;
  status: GatewayThreadEpisodicVectorRefillStatus;
  total_bytes?: number | null;
  workspace_id: string;
  [k: string]: unknown;
}
export interface GatewayVoiceInputStatusChangedNotification {
  settings: GatewayVoiceInputSettings;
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
/**
 * Voice session terminal notification.
 *
 * This never carries transcript text. Successful user-message rendering comes
 * from the normal `turn/started` and timeline notifications.
 */
export interface VoiceSessionResultNotification {
  error?: VoiceError | null;
  outcome: VoiceSessionOutcome;
  session_id: string;
  turn_id?: string | null;
  [k: string]: unknown;
}
export interface VoiceError {
  kind: VoiceErrorKind;
  message: string;
  public_error?: PublicError | null;
  [k: string]: unknown;
}
export interface UnknownGatewayNotification {
  item_id?: string | null;
  method: string;
  params: unknown;
  thread_id?: string | null;
  turn_id?: string | null;
  workspace_id?: string | null;
  [k: string]: unknown;
}
