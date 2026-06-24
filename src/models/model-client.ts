export type ModelChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type ModelChatResult = {
  content: string;
  provider: string;
  model: string;
  latency_ms: number;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
};

export interface ModelClient {
  complete(messages: ModelChatMessage[]): Promise<ModelChatResult>;
}
