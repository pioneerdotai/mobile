/* eslint-disable */

export interface CLIRuntimeListModelsParams {
  /**
   * Resolve session controls for this selected, already advertised ACP model.
   */
  model_id?: string | null;
  runtime_id: string;
  workspace_id: string;
  [k: string]: unknown;
}
