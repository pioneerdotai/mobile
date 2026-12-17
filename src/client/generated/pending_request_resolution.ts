/* eslint-disable */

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

/**
 * Sent only in a single response RPC. Never part of a stored resolution.
 */
export interface SecretValues {
  [k: string]: string;
}
