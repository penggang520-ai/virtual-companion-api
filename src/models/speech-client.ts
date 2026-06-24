import { env } from '../config/env.js';

export type SpeechGenerateInput = {
  text: string;
  model?: string;
  voiceId?: string;
  speed: number;
  vol: number;
  pitch: number;
  emotion?: string;
  languageBoost?: string;
  format: 'mp3' | 'wav' | 'flac';
};

export type SpeechGenerateResult = {
  provider: string;
  model: string;
  audioUrl: string;
  mimeType: string;
  durationMs?: number;
  sizeBytes?: number;
  traceId?: string;
  billableCharacters: number;
  latencyMs: number;
  raw?: unknown;
};

export interface SpeechClient {
  generate(input: SpeechGenerateInput): Promise<SpeechGenerateResult>;
}

function createMockWav() {
  const sampleRate = 16000;
  const durationSeconds = 0.35;
  const sampleCount = Math.floor(sampleRate * durationSeconds);
  const dataSize = sampleCount * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let index = 0; index < sampleCount; index += 1) {
    const envelope = 1 - index / sampleCount;
    const sample = Math.sin((2 * Math.PI * 440 * index) / sampleRate) * 0.22 * envelope;
    buffer.writeInt16LE(Math.floor(sample * 32767), 44 + index * 2);
  }

  return {
    dataUrl: `data:audio/wav;base64,${buffer.toString('base64')}`,
    durationMs: Math.round(durationSeconds * 1000),
    sizeBytes: buffer.byteLength
  };
}

export class MockSpeechClient implements SpeechClient {
  async generate(input: SpeechGenerateInput): Promise<SpeechGenerateResult> {
    const audio = createMockWav();
    return {
      provider: 'mock',
      model: input.model ?? 'mock-speech',
      audioUrl: audio.dataUrl,
      mimeType: 'audio/wav',
      durationMs: audio.durationMs,
      sizeBytes: audio.sizeBytes,
      billableCharacters: input.text.length,
      latencyMs: 0
    };
  }
}

function hexToDataUrl(hex: string, format: string) {
  const bytes = Buffer.from(hex, 'hex');
  return `data:audio/${format};base64,${bytes.toString('base64')}`;
}

export class MiniMaxSpeechClient implements SpeechClient {
  async generate(input: SpeechGenerateInput): Promise<SpeechGenerateResult> {
    const apiKey = env.MINIMAX_SPEECH_API_KEY ?? env.MINIMAX_API_KEY;
    if (!apiKey) {
      throw new Error('MINIMAX_SPEECH_API_KEY or MINIMAX_API_KEY is required when SPEECH_PROVIDER=minimax.');
    }

    const started = Date.now();
    const model = input.model ?? env.MINIMAX_SPEECH_MODEL;
    const outputFormat = env.MINIMAX_SPEECH_OUTPUT_FORMAT;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), env.SPEECH_REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(env.MINIMAX_SPEECH_API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model,
          text: input.text,
          stream: false,
          voice_setting: {
            voice_id: input.voiceId ?? env.MINIMAX_SPEECH_VOICE_ID,
            speed: input.speed,
            vol: input.vol,
            pitch: input.pitch,
            emotion: input.emotion
          },
          audio_setting: {
            sample_rate: 32000,
            bitrate: 128000,
            format: input.format,
            channel: 1
          },
          language_boost: input.languageBoost ?? 'auto',
          subtitle_enable: false,
          output_format: outputFormat
        }),
        signal: controller.signal
      });

      const text = await response.text();
      if (!response.ok) {
        throw new Error(`MiniMax speech error ${response.status}: ${text.slice(0, 500)}`);
      }

      const data = JSON.parse(text) as {
        data?: { audio?: string; status?: number };
        extra_info?: {
          audio_length?: number;
          audio_size?: number;
          usage_characters?: number;
          audio_format?: string;
        };
        trace_id?: string;
        base_resp?: { status_code?: number; status_msg?: string };
      };

      if (data.base_resp?.status_code && data.base_resp.status_code !== 0) {
        throw new Error(`MiniMax speech error ${data.base_resp.status_code}: ${data.base_resp.status_msg ?? 'unknown'}`);
      }

      const audio = data.data?.audio;
      if (!audio) {
        throw new Error('MiniMax speech response did not include audio.');
      }

      return {
        provider: 'minimax',
        model,
        audioUrl: outputFormat === 'hex' ? hexToDataUrl(audio, input.format) : audio,
        mimeType: `audio/${input.format}`,
        durationMs: data.extra_info?.audio_length,
        sizeBytes: data.extra_info?.audio_size,
        traceId: data.trace_id,
        billableCharacters: data.extra_info?.usage_characters ?? input.text.length,
        latencyMs: Date.now() - started,
        raw: data
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

export const speechClient: SpeechClient =
  env.SPEECH_PROVIDER === 'minimax' ? new MiniMaxSpeechClient() : new MockSpeechClient();
