import { z } from 'zod';

export const chatRequestSchema = z.object({
  user_id: z.string().min(1),
  character_id: z.string().min(1),
  conversation_id: z.string().min(1).optional(),
  variant_id: z.string().min(1),
  message: z.string().min(1).max(8000),
  locale: z.string().min(2).default('en-US'),
  user_timezone: z.string().min(1),
  local_time: z.string().datetime({ offset: true }),
  user_profile: z
    .object({
      nickname: z.string().min(1).max(80).optional(),
      avatar_url: z.string().url().optional()
    })
    .default({}),
  client_context: z
    .object({
      is_new_user: z.boolean().default(false),
      frontend_age_gate_passed: z.boolean().default(false)
    })
    .default({ is_new_user: false, frontend_age_gate_passed: false })
});

export const switchVariantSchema = z.object({
  user_id: z.string().min(1),
  character_id: z.string().min(1),
  conversation_id: z.string().min(1),
  variant_id: z.string().min(1),
  switch_reason: z.string().optional()
});

export const proactiveEventSchema = z.object({
  user_id: z.string().min(1),
  character_id: z.string().min(1),
  conversation_id: z.string().min(1),
  variant_id: z.string().min(1),
  event_type: z.enum(['page_enter', 'idle']).default('idle'),
  locale: z.string().min(2).default('en-US'),
  user_timezone: z.string().min(1),
  local_time: z.string().datetime({ offset: true }),
  idle_seconds: z.number().int().nonnegative().default(0),
  user_profile: z
    .object({
      nickname: z.string().min(1).max(80).optional(),
      avatar_url: z.string().url().optional()
    })
    .default({})
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type SwitchVariantRequest = z.infer<typeof switchVariantSchema>;
export type ProactiveEventRequest = z.infer<typeof proactiveEventSchema>;

export type ChatResponse = {
  conversation_id: string;
  messages: Array<{
    message_id: string;
    type: 'text';
    content: string;
    created_at: string;
    delay_ms: number;
  }>;
  delivery_behavior: {
    read_receipt_delay_ms: number;
    typing_start_delay_ms: number;
    typing_duration_ms: number;
  };
  presence: {
    default_state: 'online_idle';
    busy_state: 'online_busy';
    chatting_state: 'online_chatting';
    labels: {
      online_idle: string;
      online_busy: string;
      online_chatting: string;
    };
  };
  billing: {
    credits_to_charge: number;
    credit_multiplier: number;
    variant_id: string;
  };
  memory: {
    updated: boolean;
  };
  presentation: {
    character_name: string;
    character_avatar_url?: string;
    character_image_url?: string;
    chat_background_url?: string;
    user_nickname?: string;
    user_avatar_url?: string;
  };
  mode_suggestion: null | {
    suggested_variant_id: string;
    requires_user_confirm: true;
    reason: string;
  };
  proactive?: {
    next_idle_check_seconds: number;
  };
};
