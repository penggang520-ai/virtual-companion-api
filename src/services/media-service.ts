import type { SpeechRequest, SpeechResponse } from '../schemas/media.js';
import { speechClient, type SpeechClient } from '../models/speech-client.js';
import { prisma } from './prisma.js';

export class MediaService {
  constructor(private readonly speech: SpeechClient = speechClient) {}

  async generateSpeech(messageId: string, input: SpeechRequest): Promise<SpeechResponse | null> {
    const message = await prisma.message.findUnique({
      where: { id: messageId }
    });

    if (!message || message.role !== 'assistant') return null;

    const text = input.text_override ?? message.content;
    const pending = await prisma.messageMediaAsset.create({
      data: {
        messageId,
        type: 'audio',
        status: 'pending',
        provider: 'pending',
        model: input.model ?? 'pending',
        metadata: {
          requested_format: input.format,
          voice_id: input.voice_id,
          speed: input.speed,
          vol: input.vol,
          pitch: input.pitch,
          emotion: input.emotion,
          language_boost: input.language_boost
        }
      }
    });

    try {
      const result = await this.speech.generate({
        text,
        model: input.model,
        voiceId: input.voice_id,
        speed: input.speed,
        vol: input.vol,
        pitch: input.pitch,
        emotion: input.emotion,
        languageBoost: input.language_boost,
        format: input.format
      });

      const asset = await prisma.messageMediaAsset.update({
        where: { id: pending.id },
        data: {
          status: 'completed',
          provider: result.provider,
          model: result.model,
          url: result.audioUrl,
          mimeType: result.mimeType,
          durationMs: result.durationMs,
          sizeBytes: result.sizeBytes,
          metadata: {
            trace_id: result.traceId,
            billable_characters: result.billableCharacters,
            latency_ms: result.latencyMs
          }
        }
      });

      await prisma.modelCallLog.create({
        data: {
          provider: result.provider,
          model: result.model,
          purpose: 'speech',
          latencyMs: result.latencyMs,
          status: 'success'
        }
      });

      return {
        asset: {
          id: asset.id,
          type: 'audio',
          status: 'completed',
          source_message_id: messageId,
          provider: result.provider,
          model: result.model,
          audio_url: result.audioUrl,
          mime_type: result.mimeType,
          duration_ms: result.durationMs,
          size_bytes: result.sizeBytes,
          trace_id: result.traceId
        },
        billing: {
          billable_characters: result.billableCharacters
        }
      };
    } catch (error) {
      const messageText = error instanceof Error ? error.message : String(error);
      await prisma.messageMediaAsset.update({
        where: { id: pending.id },
        data: {
          status: 'failed',
          provider: 'unknown',
          model: input.model ?? 'unknown',
          errorMessage: messageText
        }
      });
      await prisma.modelCallLog.create({
        data: {
          provider: 'unknown',
          model: input.model ?? 'unknown',
          purpose: 'speech',
          status: 'error',
          errorMessage: messageText
        }
      });
      throw error;
    }
  }
}

export const mediaService = new MediaService();
