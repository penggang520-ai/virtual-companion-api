import { describe, expect, it } from 'vitest';
import { MockClient } from '../src/models/mock-client.js';
import { buildChatPrompt } from '../src/prompt/prompt-engine.js';
import type { CharacterRecord } from '../src/schemas/character.js';

const character: CharacterRecord = {
  id: 'char_1',
  name: 'Luna',
  creator_type: 'platform_admin',
  visibility: 'private',
  relationship_type: 'virtual_girlfriend',
  gender_identity: 'female',
  target_locale: 'en-US',
  description_cn: '热情、调皮、有点占有欲的虚拟女友。',
  personality_cn: ['热情', '调皮', '主动'],
  speaking_style_cn: '短句，真实聊天感，适度 emoji。',
  profile_cn: {
    age: '25',
    city: 'Los Angeles',
    living_style: '靠近海边的小公寓',
    job: '自由造型师',
    hobbies: ['咖啡', '音乐']
  },
  media_assets: {
    avatar_url: 'https://example.com/luna-avatar.png',
    chat_background_url: 'https://example.com/bg.png'
  },
  memory_enabled: true,
  variants: [
    {
      variant_id: 'normal',
      name_cn: '普通陪伴版',
      credit_multiplier: 1,
      intensity: 'warm'
    },
    {
      variant_id: 'wild',
      name_cn: '狂野奔放版',
      credit_multiplier: 3,
      intensity: 'bold'
    }
  ],
  status: 'compiled',
  runtime_card: {
    locale: 'en-US',
    persona: 'Luna is a playful virtual girlfriend.',
    style: 'Casual American texting style.',
    fictional_profile: {
      city: 'Los Angeles'
    }
  },
  created_at: '2026-06-23T00:00:00.000Z',
  updated_at: '2026-06-23T00:00:00.000Z'
};

describe('prompt and model helpers', () => {
  it('builds a prompt with locale, media, memory, and nickname context', () => {
    const prompt = buildChatPrompt({
      character,
      variant: character.variants[0],
      memory: {
        nickname: 'Alex',
        user_avatar_url: 'https://example.com/alex.png',
        preferred_language: 'en-US',
        preferred_names: ['babe'],
        likes: ['playful teasing'],
        boundaries: [],
        relationship_state: {
          familiarity_level: 3
        },
        important_events: ['Alex had a stressful day at work.']
      },
      input: {
        user_id: 'user_1',
        character_id: character.id,
        variant_id: 'normal',
        message: 'I missed you',
        locale: 'en-US',
        user_timezone: 'America/Los_Angeles',
        local_time: '2026-06-23T21:30:00-07:00',
        user_profile: {
          nickname: 'Alex',
          avatar_url: 'https://example.com/alex.png'
        },
        client_context: {
          is_new_user: false,
          frontend_age_gate_passed: true
        }
      }
    });

    expect(prompt.system).toContain('Luna');
    expect(prompt.system).toContain('Alex');
    expect(prompt.system).toContain('Media assets are presentation-only');
    expect(prompt.user).toContain('America/Los_Angeles');
  });

  it('mock model suggests wild mode when user asks for more intensity', async () => {
    const client = new MockClient();
    const result = await client.complete([
      { role: 'system', content: 'Return JSON.' },
      { role: 'user', content: 'Message: Can you be wilder?' }
    ]);

    expect(result.provider).toBe('mock');
    expect(result.content).toContain('wild');
  });
});
