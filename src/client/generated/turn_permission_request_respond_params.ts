/* eslint-disable */

export type TurnPermissionApprovalResolution = 'allow_once' | 'allow_for_turn' | 'deny' | 'cancelled' | 'expired';

export interface TurnPermissionRequestRespondParams {
  request_id: string;
  resolution: TurnPermissionApprovalResolution;
  secret_values?: SecretValues | null;
  [k: string]: unknown;
}
/**
 * Sent only in a single response RPC. Never part of a stored resolution.
 */
export interface SecretValues {
  [k: string]: string;
}
