import type { ModelChatMessage, ModelChatResult, ModelClient } from './model-client.js';

export class MockClient implements ModelClient {
  async complete(messages: ModelChatMessage[]): Promise<ModelChatResult> {
    const user = [...messages].reverse().find((message: ModelChatMessage) => message.role === 'user')?.content ?? '';
    const asksName = user.includes('New user: true');
    const wantsWild = /wilder|more intense|更大胆|更刺激/i.test(user);

    return {
      provider: 'mock',
      model: 'mock-companion',
      latency_ms: 1,
      content: JSON.stringify({
        messages: [
          {
            content: asksName
              ? "Hey, I'm Luna 😘 What should I call you?"
              : "There you are. I was hoping you'd come back."
          }
        ],
        memory_updates: {
          nickname: null,
          likes: [],
          important_events: []
        },
        mode_suggestion: wantsWild
          ? {
              suggested_variant_id: 'wild',
              reason: 'User expressed interest in a higher-intensity interaction.'
            }
          : null
      })
    };
  }
}
