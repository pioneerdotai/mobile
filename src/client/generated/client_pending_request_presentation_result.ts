/* eslint-disable */

export type PendingRequestActionKind =
  'cancel_turn' | 'deny' | 'allow' | 'allow_for_turn' | 'allow_for_session' | 'answer';
export type PendingRequestResolution =
  | {
      resolution: 'save_secrets';
      values: SecretValues;
      [k: string]: unknown;
    }
  | {
      resolution: 'allow';
      [k: string]: unknown;
    }
  | {
      resolution: 'allow_for_turn';
      [k: string]: unknown;
    }
  | {
      resolution: 'allow_for_session';
      [k: string]: unknown;
    }
  | {
      reason?: string | null;
      resolution: 'deny';
      [k: string]: unknown;
    }
  | {
      resolution: 'cancel';
      [k: string]: unknown;
    }
  | {
      resolution: 'answered';
      response?: unknown;
      [k: string]: unknown;
    }
  | {
      resolution: 'expired';
      [k: string]: unknown;
    };
export type PendingRequestDetailStyle = 'field' | 'diff';

export interface ClientPendingRequestPresentationResult {
  presentation: PendingRequestPresentation;
  [k: string]: unknown;
}
export interface PendingRequestPresentation {
  actions: PendingRequestAvailableAction[];
  details: PendingRequestDetailRow[];
  kind_label: string;
  message?: string | null;
  origin_label: string;
  title: string;
  user_input_questions: PendingRequestUserInputQuestion[];
  [k: string]: unknown;
}
export interface PendingRequestAvailableAction {
  kind: PendingRequestActionKind;
  resolution?: PendingRequestResolution | null;
  [k: string]: unknown;
}
/**
 * Sent only in a single response RPC. Never part of a stored resolution.
 */
export interface SecretValues {
  [k: string]: string;
}
export interface PendingRequestDetailRow {
  label: string;
  monospace: boolean;
  style: PendingRequestDetailStyle;
  value: string;
  [k: string]: unknown;
}
export interface PendingRequestUserInputQuestion {
  allow_custom?: boolean;
  description?: string | null;
  header?: string | null;
  id: string;
  is_secret: boolean;
  multiple?: boolean;
  options: PendingRequestUserInputOption[];
  question: string;
  [k: string]: unknown;
}
export interface PendingRequestUserInputOption {
  description?: string | null;
  label: string;
  [k: string]: unknown;
}
