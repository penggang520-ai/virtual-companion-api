import { nanoid } from 'nanoid';
import { buildChatPrompt, buildProactivePrompt } from '../prompt/prompt-engine.js';
import type { ChatRequest, ChatResponse, ProactiveEventRequest, SwitchVariantRequest } from '../schemas/chat.js';
import type { CharacterRecord, CharacterVariant } from '../schemas/character.js';
import type { ModelClient } from '../models/model-client.js';
import { modelClient } from '../models/model-router.js';
import { characterService } from './character-service.js';
import { memoryService } from './memory-service.js';
import { prisma } from './prisma.js';

function findVariant(character: CharacterRecord, variantId: string): CharacterVariant {
  return character.variants.find((variant) => variant.variant_id === variantId) ?? character.variants[0];
}

function shouldSuggestWild(message: string, currentVariant: CharacterVariant, character: CharacterRecord) {
  if (currentVariant.intensity === 'bold') return null;
  const hasWild = character.variants.find((variant) => variant.intensity === 'bold');
  if (!hasWild) return null;

  const normalized = message.toLowerCase();
  const wantsMore = [
    'more intense',
    'wilder',
    'be wilder',
    'go wild',
    'wild mode',
    'be bolder',
    'more bold',
    'not enough',
    'too tame',
    'spicier',
    'more spicy',
    '更大胆',
    '更刺激',
    '狂野',
    '奔放',
    '不够劲'
  ].some((phrase) => normalized.includes(phrase));

  if (!wantsMore) return null;

  return {
    suggested_variant_id: hasWild.variant_id,
    requires_user_confirm: true,
    reason: 'User expressed interest in a higher-intensity interaction.'
  } as const;
}

type ModelReply = {
  messages?: Array<{ content?: string }>;
  memory_updates?: {
    nickname?: string | null;
    likes?: string[];
    important_events?: string[];
  };
  mode_suggestion?: null | {
    suggested_variant_id?: string;
    reason?: string;
  };
};

function parseModelReply(raw: string): ModelReply {
  const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  const jsonText = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;

  try {
    return JSON.parse(jsonText) as ModelReply;
  } catch {
    return {
      messages: [{ content: cleaned }]
    };
  }
}

function normalizeMessages(reply: ModelReply) {
  const contents = (reply.messages ?? [])
    .map((message) => message.content?.trim())
    .filter((content): content is string => Boolean(content));

  return (contents.length ? contents : ['I am here with you.']).slice(0, 3);
}

function presencePayload(): ChatResponse['presence'] {
  return {
    default_state: 'online_idle',
    busy_state: 'online_busy',
    chatting_state: 'online_chatting',
    labels: {
      online_idle: 'Online · Idle',
      online_busy: 'Online · Busy',
      online_chatting: 'Online · Chatting with you'
    }
  };
}

function randomIdleSeconds() {
  return 30 + Math.floor(Math.random() * 91);
}

export class ChatService {
  constructor(private readonly model: ModelClient = modelClient) {}

  async listMessages(conversationId: string) {
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        character: true,
        messages: {
          orderBy: { createdAt: 'asc' },
          include: {
            mediaAssets: {
              where: { status: 'completed' },
              orderBy: { createdAt: 'desc' }
            }
          }
        }
      }
    });

    if (!conversation) return null;

    const mediaAssets = conversation.character.mediaAssets as {
      avatar_url?: string;
      character_image_url?: string;
      chat_background_url?: string;
      default_chat_background_url?: string;
    };

    return {
      conversation_id: conversation.id,
      presentation: {
        character_name: conversation.character.name,
        character_avatar_url: mediaAssets.avatar_url,
        character_image_url: mediaAssets.character_image_url,
        chat_background_url: mediaAssets.chat_background_url ?? mediaAssets.default_chat_background_url
      },
      messages: conversation.messages.map((message) => ({
        message_id: message.id,
        role: message.role,
        type: 'text' as const,
        content: message.content,
        created_at: message.createdAt.toISOString(),
        media_assets: message.mediaAssets.map((asset) => ({
          id: asset.id,
          type: asset.type,
          url: asset.url,
          mime_type: asset.mimeType,
          duration_ms: asset.durationMs
        }))
      }))
    };
  }

  async clearMessages(conversationId: string) {
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { id: true }
    });

    if (!conversation) return null;

    const deleted = await prisma.message.deleteMany({
      where: { conversationId }
    });

    return {
      conversation_id: conversationId,
      deleted_messages: deleted.count,
      cleared_at: new Date().toISOString()
    };
  }

  async respond(input: ChatRequest): Promise<ChatResponse | null> {
    const character = await characterService.get(input.character_id);
    if (!character) return null;

    const variant = findVariant(character, input.variant_id);
    const memory = await memoryService.updateAfterMessage({
      userId: input.user_id,
      characterId: input.character_id,
      locale: input.locale,
      localTime: input.local_time,
      userMessage: input.message,
      nickname: input.user_profile.nickname,
      userAvatarUrl: input.user_profile.avatar_url
    });

    const prompt = buildChatPrompt({ character, variant, memory, input });
    const conversation = input.conversation_id
      ? await prisma.conversation.upsert({
          where: { id: input.conversation_id },
          create: {
            id: input.conversation_id,
            externalUserId: input.user_id,
            characterId: character.id,
            activeVariantId: variant.variant_id,
            locale: input.locale,
            userTimezone: input.user_timezone
          },
          update: {
            activeVariantId: variant.variant_id,
            locale: input.locale,
            userTimezone: input.user_timezone
          }
        })
      : await prisma.conversation.create({
          data: {
            id: nanoid(14),
            externalUserId: input.user_id,
            characterId: character.id,
            activeVariantId: variant.variant_id,
            locale: input.locale,
            userTimezone: input.user_timezone
          }
        });

    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: 'user',
        content: input.message,
        metadata: {
          locale: input.locale,
          local_time: input.local_time,
          user_profile: input.user_profile
        }
      }
    });

    const modelStarted = Date.now();
    let modelResult;
    try {
      modelResult = await this.model.complete([
        { role: 'system', content: prompt.system },
        { role: 'user', content: prompt.user }
      ]);
      await prisma.modelCallLog.create({
        data: {
          provider: modelResult.provider,
          model: modelResult.model,
          purpose: 'chat',
          latencyMs: modelResult.latency_ms,
          promptTokens: modelResult.usage?.prompt_tokens,
          completionTokens: modelResult.usage?.completion_tokens,
          totalTokens: modelResult.usage?.total_tokens,
          status: 'success'
        }
      });
    } catch (error) {
      await prisma.modelCallLog.create({
        data: {
          provider: 'unknown',
          model: 'unknown',
          purpose: 'chat',
          latencyMs: Date.now() - modelStarted,
          status: 'error',
          errorMessage: error instanceof Error ? error.message : String(error)
        }
      });
      throw error;
    }

    const modelReply = parseModelReply(modelResult.content);
    const parts = normalizeMessages(modelReply);
    const typingDuration = Math.min(5200, 1400 + parts.join(' ').length * 28);
    const fallbackSuggestion = shouldSuggestWild(input.message, variant, character);
    const modelSuggestion = modelReply.mode_suggestion?.suggested_variant_id
      ? {
          suggested_variant_id: modelReply.mode_suggestion.suggested_variant_id,
          requires_user_confirm: true,
          reason: modelReply.mode_suggestion.reason ?? 'Model suggested a higher-intensity interaction.'
        } as const
      : null;

    const assistantMessages = await Promise.all(
      parts.map((content) =>
        prisma.message.create({
          data: {
            conversationId: conversation.id,
            role: 'assistant',
            content,
            metadata: {
              provider: modelResult.provider,
              model: modelResult.model,
              variant_id: variant.variant_id
            }
          }
        })
      )
    );

    return {
      conversation_id: conversation.id,
      messages: assistantMessages.map((message, index) => ({
        message_id: message.id,
        type: 'text',
        content: message.content,
        created_at: message.createdAt.toISOString(),
        delay_ms: 900 + index * 1100
      })),
      delivery_behavior: {
        read_receipt_delay_ms: 700 + Math.floor(Math.random() * 1000),
        typing_start_delay_ms: 500 + Math.floor(Math.random() * 700),
        typing_duration_ms: typingDuration
      },
      presence: presencePayload(),
      billing: {
        credits_to_charge: variant.credit_multiplier,
        credit_multiplier: variant.credit_multiplier,
        variant_id: variant.variant_id
      },
      memory: {
        updated: true
      },
      presentation: {
        character_name: character.name,
        character_avatar_url: character.media_assets.avatar_url,
        character_image_url: character.media_assets.character_image_url,
        chat_background_url: character.media_assets.chat_background_url ?? character.media_assets.default_chat_background_url,
        user_nickname: input.user_profile.nickname ?? memory.nickname,
        user_avatar_url: input.user_profile.avatar_url ?? memory.user_avatar_url
      },
      mode_suggestion: modelSuggestion ?? fallbackSuggestion
    };
  }

  async switchVariant(input: SwitchVariantRequest) {
    const character = await characterService.get(input.character_id);
    if (!character) return null;

    const variant = findVariant(character, input.variant_id);
    const conversation = await prisma.conversation.upsert({
      where: { id: input.conversation_id },
      create: {
        id: input.conversation_id,
        externalUserId: input.user_id,
        characterId: character.id,
        activeVariantId: variant.variant_id,
        locale: character.target_locale,
        userTimezone: 'unknown'
      },
      update: {
        activeVariantId: variant.variant_id
      }
    });

    await prisma.modeSwitchEvent.create({
      data: {
        conversationId: conversation.id,
        toVariantId: variant.variant_id,
        reason: input.switch_reason ?? 'frontend_confirmed'
      }
    });

    return {
      conversation_id: input.conversation_id,
      character_id: character.id,
      variant_id: variant.variant_id,
      credit_multiplier: variant.credit_multiplier,
      switch_reason: input.switch_reason ?? 'frontend_confirmed',
      switched_at: new Date().toISOString()
    };
  }

  async proactive(input: ProactiveEventRequest): Promise<ChatResponse | null> {
    const character = await characterService.get(input.character_id);
    if (!character) return null;

    const variant = findVariant(character, input.variant_id);
    const memory = await memoryService.updateAfterMessage({
      userId: input.user_id,
      characterId: input.character_id,
      locale: input.locale,
      localTime: input.local_time,
      userMessage: '',
      nickname: input.user_profile.nickname,
      userAvatarUrl: input.user_profile.avatar_url
    });

    const conversation = await prisma.conversation.upsert({
      where: { id: input.conversation_id },
      create: {
        id: input.conversation_id,
        externalUserId: input.user_id,
        characterId: character.id,
        activeVariantId: variant.variant_id,
        locale: input.locale,
        userTimezone: input.user_timezone
      },
      update: {
        activeVariantId: variant.variant_id,
        locale: input.locale,
        userTimezone: input.user_timezone
      }
    });

    const prompt = buildProactivePrompt({
      character,
      variant,
      memory,
      eventType: input.event_type,
      locale: input.locale,
      userTimezone: input.user_timezone,
      localTime: input.local_time,
      idleSeconds: input.idle_seconds,
      nickname: input.user_profile.nickname
    });

    const modelResult = await this.model.complete([
      { role: 'system', content: prompt.system },
      { role: 'user', content: prompt.user }
    ]);
    const modelReply = parseModelReply(modelResult.content);
    const parts = normalizeMessages(modelReply).slice(0, 2);

    const assistantMessages = await Promise.all(
      parts.map((content) =>
        prisma.message.create({
          data: {
            conversationId: conversation.id,
            role: 'assistant',
            content,
            metadata: {
              event: `proactive_${input.event_type}`,
              idle_seconds: input.idle_seconds,
              provider: modelResult.provider,
              model: modelResult.model,
              variant_id: variant.variant_id
            }
          }
        })
      )
    );

    await prisma.modelCallLog.create({
      data: {
        provider: modelResult.provider,
        model: modelResult.model,
        purpose: `proactive_${input.event_type}`,
        latencyMs: modelResult.latency_ms,
        status: 'success'
      }
    });

    const nextIdleSeconds = randomIdleSeconds();

    return {
      conversation_id: conversation.id,
      messages: assistantMessages.map((message, index) => ({
        message_id: message.id,
        type: 'text',
        content: message.content,
        created_at: message.createdAt.toISOString(),
        delay_ms: 700 + index * 900
      })),
      delivery_behavior: {
        read_receipt_delay_ms: 0,
        typing_start_delay_ms: 400 + Math.floor(Math.random() * 600),
        typing_duration_ms: Math.min(4200, 1200 + parts.join(' ').length * 25)
      },
      presence: presencePayload(),
      billing: {
        credits_to_charge: 0,
        credit_multiplier: variant.credit_multiplier,
        variant_id: variant.variant_id
      },
      memory: {
        updated: true
      },
      presentation: {
        character_name: character.name,
        character_avatar_url: character.media_assets.avatar_url,
        character_image_url: character.media_assets.character_image_url,
        chat_background_url: character.media_assets.chat_background_url ?? character.media_assets.default_chat_background_url,
        user_nickname: input.user_profile.nickname ?? memory.nickname,
        user_avatar_url: input.user_profile.avatar_url ?? memory.user_avatar_url
      },
      mode_suggestion: null,
      proactive: {
        next_idle_check_seconds: nextIdleSeconds
      }
    } as ChatResponse & { proactive: { next_idle_check_seconds: number } };
  }
}

export const chatService = new ChatService();
