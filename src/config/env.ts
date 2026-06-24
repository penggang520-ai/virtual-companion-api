import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3100),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().optional(),
  API_KEYS: z.string().min(1),
  DEFAULT_MODEL_PROVIDER: z.enum(['minimax', 'mock']).default('minimax'),
  MINIMAX_API_KEY: z.string().optional(),
  MINIMAX_API_URL: z.string().url().default('https://api.minimaxi.com/v1/text/chatcompletion_v2'),
  MINIMAX_DEFAULT_MODEL: z.string().default('M2-her'),
  MODEL_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(90000),
  SPEECH_PROVIDER: z.enum(['minimax', 'mock']).default('mock'),
  MINIMAX_SPEECH_API_KEY: z.string().optional(),
  MINIMAX_SPEECH_API_URL: z.string().url().default('https://api.minimaxi.com/v1/t2a_v2'),
  MINIMAX_SPEECH_MODEL: z.string().default('speech-2.8-turbo'),
  MINIMAX_SPEECH_VOICE_ID: z.string().default('female-shaonv'),
  MINIMAX_SPEECH_OUTPUT_FORMAT: z.enum(['url', 'hex']).default('url'),
  SPEECH_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(90000)
});

export const env = envSchema.parse(process.env);

export const apiKeys = new Set(
  env.API_KEYS.split(',')
    .map((key) => key.trim())
    .filter(Boolean)
);
