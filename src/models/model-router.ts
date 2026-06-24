import { env } from '../config/env.js';
import type { ModelClient } from './model-client.js';
import { MiniMaxClient } from './minimax-client.js';
import { MockClient } from './mock-client.js';

export function createModelClient(): ModelClient {
  if (env.DEFAULT_MODEL_PROVIDER === 'mock') {
    return new MockClient();
  }

  return new MiniMaxClient();
}

export const modelClient = createModelClient();
