/* eslint-disable */

export type ModelPurpose = 'chat' | 'image' | 'embeddings' | 'transcription';

export interface ProviderListModelsParams {
  provider: string;
  purpose?: ModelPurpose;
  workspace_id: string;
  [k: string]: unknown;
}
