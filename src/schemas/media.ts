import { z } from 'zod';

export const speechRequestSchema = z.object({
  voice_id: z.string().min(1).optional(),
  model: z.string().min(1).optional(),
  speed: z.number().min(0.5).max(2).default(1),
  vol: z.number().min(0.1).max(10).default(1),
  pitch: z.number().min(-12).max(12).default(0),
  emotion: z
    .enum(['happy', 'sad', 'angry', 'fearful', 'disgusted', 'surprised', 'neutral'])
    .optional(),
  language_boost: z.string().min(1).optional(),
  format: z.enum(['mp3', 'wav', 'flac']).default('mp3'),
  text_override: z.string().min(1).max(10000).optional()
});

export type SpeechRequest = z.infer<typeof speechRequestSchema>;

export type SpeechResponse = {
  asset: {
    id: string;
    type: 'audio';
    status: 'completed' | 'failed';
    source_message_id: string;
    provider: string;
    model: string;
    audio_url?: string;
    mime_type?: string;
    duration_ms?: number;
    size_bytes?: number;
    trace_id?: string;
  };
  billing: {
    billable_characters: number;
  };
};
