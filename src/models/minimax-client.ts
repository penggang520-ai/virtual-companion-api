import { env } from '../config/env.js';
import type { ModelChatMessage, ModelChatResult, ModelClient } from './model-client.js';

function extractContent(data: unknown): string {
  const body = data as {
    choices?: Array<{
      message?: { content?: string | Array<{ text?: string; content?: string }> };
      text?: string;
    }>;
    content?: string | Array<{ text?: string; content?: string }>;
  };

  const choice = body.choices?.[0];
  const messageContent = choice?.message?.content ?? choice?.text;
  if (Array.isArray(messageContent)) {
    return messageContent.map((part) => part.text ?? part.content ?? '').join('');
  }
  if (typeof messageContent === 'string') return messageContent;

  if (Array.isArray(body.content)) {
    return body.content.map((part) => part.text ?? part.content ?? '').join('');
  }
  if (typeof body.content === 'string') return body.content;

  return '';
}

export class MiniMaxClient implements ModelClient {
  async complete(messages: ModelChatMessage[]): Promise<ModelChatResult> {
    if (!env.MINIMAX_API_KEY) {
      throw new Error('MINIMAX_API_KEY is required when DEFAULT_MODEL_PROVIDER=minimax.');
    }

    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), env.MODEL_REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(env.MINIMAX_API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.MINIMAX_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: env.MINIMAX_DEFAULT_MODEL,
          messages,
          stream: false,
          temperature: 1,
          top_p: 0.95,
          max_completion_tokens: 2048
        }),
        signal: controller.signal
      });

      const text = await response.text();
      if (!response.ok) {
        throw new Error(`MiniMax error ${response.status}: ${text.slice(0, 500)}`);
      }

      const data = JSON.parse(text) as unknown;
      return {
        content: extractContent(data).trim(),
        provider: 'minimax',
        model: env.MINIMAX_DEFAULT_MODEL,
        latency_ms: Date.now() - started
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
