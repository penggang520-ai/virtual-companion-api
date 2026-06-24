import { prisma } from './prisma.js';

type MemoryKey = `${string}:${string}`;

export type CompanionMemory = {
  nickname?: string;
  user_avatar_url?: string;
  preferred_language?: string;
  preferred_names: string[];
  likes: string[];
  boundaries: string[];
  relationship_state: {
    familiarity_level: number;
    intimacy_preference?: string;
    last_seen_at?: string;
  };
  important_events: string[];
};

function defaultMemory(): CompanionMemory {
  return {
    preferred_names: [],
    likes: [],
    boundaries: [],
    relationship_state: {
      familiarity_level: 0
    },
    important_events: []
  };
}

function toMemoryRecord(memory: Awaited<ReturnType<typeof prisma.userCharacterMemory.findUnique>>): CompanionMemory {
  if (!memory) return defaultMemory();

  return {
    nickname: memory.nickname ?? undefined,
    user_avatar_url: memory.userAvatarUrl ?? undefined,
    preferred_language: memory.preferredLanguage ?? undefined,
    preferred_names: memory.preferredNames as string[],
    likes: memory.likes as string[],
    boundaries: memory.boundaries as string[],
    relationship_state: memory.relationshipState as CompanionMemory['relationship_state'],
    important_events: memory.importantEvents as string[]
  };
}

export class MemoryService {
  async get(userId: string, characterId: string): Promise<CompanionMemory> {
    const memory = await prisma.userCharacterMemory.findUnique({
      where: {
        externalUserId_characterId: {
          externalUserId: userId,
          characterId
        }
      }
    });

    return toMemoryRecord(memory);
  }

  async updateAfterMessage(params: {
    userId: string;
    characterId: string;
    locale: string;
    localTime: string;
    userMessage: string;
    nickname?: string;
    userAvatarUrl?: string;
  }): Promise<CompanionMemory> {
    const memory = await this.get(params.userId, params.characterId);
    memory.preferred_language = params.locale;
    memory.user_avatar_url = params.userAvatarUrl ?? memory.user_avatar_url;
    memory.relationship_state.last_seen_at = params.localTime;
    memory.relationship_state.familiarity_level = Math.min(
      10,
      memory.relationship_state.familiarity_level + 1
    );

    const nameMatch = params.userMessage.match(/\b(?:call me|my name is|i am|i'm)\s+([A-Za-z][A-Za-z'-]{1,24})\b/i);
    if (nameMatch?.[1]) {
      memory.nickname = nameMatch[1];
    }
    if (params.nickname) {
      memory.nickname = params.nickname;
    }

    await prisma.userCharacterMemory.upsert({
      where: {
        externalUserId_characterId: {
          externalUserId: params.userId,
          characterId: params.characterId
        }
      },
      create: {
        externalUserId: params.userId,
        characterId: params.characterId,
        nickname: memory.nickname,
        userAvatarUrl: memory.user_avatar_url,
        preferredLanguage: memory.preferred_language,
        preferredNames: memory.preferred_names,
        likes: memory.likes,
        boundaries: memory.boundaries,
        relationshipState: memory.relationship_state,
        importantEvents: memory.important_events
      },
      update: {
        nickname: memory.nickname,
        userAvatarUrl: memory.user_avatar_url,
        preferredLanguage: memory.preferred_language,
        preferredNames: memory.preferred_names,
        likes: memory.likes,
        boundaries: memory.boundaries,
        relationshipState: memory.relationship_state,
        importantEvents: memory.important_events
      }
    });

    return memory;
  }
}

export const memoryService = new MemoryService();
