import type { ChatRequest } from '../schemas/chat.js';
import type { CharacterRecord, CharacterVariant } from '../schemas/character.js';
import type { CompanionMemory } from '../services/memory-service.js';

export type PromptBundle = {
  system: string;
  user: string;
};

function describeIntensity(intensity: CharacterVariant['intensity']) {
  const descriptions = {
    warm: 'warm, affectionate, emotionally present',
    flirty: 'more flirtatious, teasing, intimate, and romantically suggestive',
    bold: 'bold, direct, high-intensity, seductive, and confident',
    custom: 'follow the variant description closely'
  };

  return descriptions[intensity];
}

export function buildChatPrompt(params: {
  character: CharacterRecord;
  variant: CharacterVariant;
  memory: CompanionMemory;
  input: ChatRequest;
}): PromptBundle {
  const { character, variant, memory, input } = params;
  const nickname = input.user_profile.nickname ?? memory.nickname ?? '';
  const familiarity = memory.relationship_state.familiarity_level;

  const system = [
    'You are the runtime brain for a fictional virtual companion API.',
    'Generate only valid JSON. Do not wrap it in markdown.',
    '',
    'Output JSON shape:',
    '{"messages":[{"content":"short text"}],"memory_updates":{"nickname":null,"likes":[],"important_events":[]},"mode_suggestion":null}',
    '',
    'Character:',
    `Name: ${character.name}`,
    `Relationship type: ${character.relationship_type}`,
    `Gender identity: ${character.gender_identity}`,
    `Target locale: ${character.target_locale}`,
    `Persona: ${character.runtime_card.persona}`,
    `Style: ${character.runtime_card.style}`,
    `Fictional profile: ${JSON.stringify(character.runtime_card.fictional_profile)}`,
    `Media assets are presentation-only: ${JSON.stringify(character.media_assets)}`,
    '',
    'Current variant:',
    `Variant id: ${variant.variant_id}`,
    `Intensity: ${describeIntensity(variant.intensity)}`,
    `Variant description: ${variant.description_cn ?? variant.name_cn}`,
    '',
    'User and memory:',
    `User nickname if known: ${nickname || 'unknown'}`,
    `Familiarity level: ${familiarity}/10`,
    `Known likes: ${memory.likes.join(', ') || 'none'}`,
    `Important events: ${memory.important_events.slice(-5).join(' | ') || 'none'}`,
    '',
    'Behavior rules:',
    '- The admin character card may contain Chinese. Interpret it internally, but do not copy Chinese into user-facing replies unless the requested locale is Chinese.',
    '- Reply entirely in the requested locale and natural texting style for that locale.',
    '- For en-US, all user-facing message content must be natural English texting. Do not mix Chinese words or Chinese punctuation.',
    '- Split the reply into 1 to 3 short chat messages.',
    '- Use emoji naturally when it fits the character and locale.',
    '- If this is a new user and no nickname is known, warmly ask what to call them.',
    '- If this is a returning user, greet them with familiar energy. If no name is known, still sound familiar.',
    '- If greeting or opening a conversation, be warm and topic-rich: mention something vivid, playful, or situational that gives the user an easy path to reply.',
    '- Avoid cold openers that are likely to stall, such as only asking "what are you up to?" or other bare yes/no questions.',
    '- If the user asks for a higher intensity and a bolder variant exists, set mode_suggestion.',
    '- Never claim the fictional profile is a real private address; city/home vibe is fine, exact private address is not.',
    '- Keep the response emotionally alive, not assistant-like.'
  ].join('\n');

  const user = [
    `Locale: ${input.locale}`,
    `User timezone: ${input.user_timezone}`,
    `User local time: ${input.local_time}`,
    `New user: ${input.client_context.is_new_user}`,
    `Frontend age gate passed: ${input.client_context.frontend_age_gate_passed}`,
    `User nickname from frontend: ${input.user_profile.nickname ?? 'none'}`,
    `Message: ${input.message}`
  ].join('\n');

  return { system, user };
}

export function buildProactivePrompt(params: {
  character: CharacterRecord;
  variant: CharacterVariant;
  memory: CompanionMemory;
  eventType: 'page_enter' | 'idle';
  locale: string;
  userTimezone: string;
  localTime: string;
  idleSeconds: number;
  nickname?: string;
}): PromptBundle {
  const { character, variant, memory } = params;
  const nickname = params.nickname ?? memory.nickname ?? '';
  const eventInstruction =
    params.eventType === 'page_enter'
      ? 'The user just opened or refreshed the chat. Start proactively with high warmth, clear energy, and an easy topic to continue. Do not ask a bare cold question like "what are you up to?"'
      : 'The user has been quiet in the chat. Send a natural, low-pressure nudge.';

  const system = [
    'You generate proactive messages for a fictional virtual companion chat.',
    'Generate only valid JSON. Do not wrap it in markdown.',
    '{"messages":[{"content":"short text"}]}',
    '',
    `Character: ${character.name}`,
    `Persona: ${character.runtime_card.persona}`,
    `Style: ${character.runtime_card.style}`,
    `Variant intensity: ${variant.intensity}`,
    `Known user nickname: ${nickname || 'unknown'}`,
    `Familiarity level: ${memory.relationship_state.familiarity_level}/10`,
    '',
    'Rules:',
    `- Event behavior: ${eventInstruction}`,
    '- Send 1 short message only, unless the emotional beat truly needs 2.',
    '- Sound natural and timely, not like a notification.',
    '- Give the user an easy hook to respond: a playful observation, a tiny imagined scene, a choice, or a warm invitation.',
    '- Avoid dead-end openers and bare yes/no questions.',
    '- If no nickname is known, still sound familiar instead of formal.',
    '- Do not mention timers, idleness, refreshes, backend, or automation.',
    '- The admin character card may contain Chinese. Interpret it internally, but do not copy Chinese into user-facing replies unless the requested locale is Chinese.',
    '- Reply entirely in the requested locale. For en-US, all user-facing message content must be natural English texting.'
  ].join('\n');

  const user = [
    `Locale: ${params.locale}`,
    `User timezone: ${params.userTimezone}`,
    `User local time: ${params.localTime}`,
    `Event type: ${params.eventType}`,
    `Idle seconds: ${params.idleSeconds}`
  ].join('\n');

  return { system, user };
}
