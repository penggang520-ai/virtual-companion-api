import type { Prisma } from '@prisma/client';
import { nanoid } from 'nanoid';
import type { CharacterRecord, CreateCharacterInput } from '../schemas/character.js';
import { prisma } from './prisma.js';

function compileRuntimeCard(input: CreateCharacterInput): CharacterRecord['runtime_card'] {
  return {
    locale: input.target_locale,
    persona: `${input.name} is a ${input.personality_cn.join(', ')} ${input.relationship_type.replaceAll('_', ' ')}.`,
    style: input.speaking_style_cn,
    fictional_profile: {
      ...input.profile_cn,
      note: 'Fictional character profile. Never claim a real private address.'
    }
  };
}

function toCharacterRecord(character: Awaited<ReturnType<typeof prisma.character.findUnique>> & { variants?: unknown[] }): CharacterRecord {
  if (!character) {
    throw new Error('Cannot map empty character.');
  }

  return {
    id: character.id,
    name: character.name,
    creator_type: character.creatorType as CharacterRecord['creator_type'],
    visibility: character.visibility as CharacterRecord['visibility'],
    created_by_external_user_id: character.createdByExternalUserId ?? undefined,
    relationship_type: character.relationshipType as CharacterRecord['relationship_type'],
    gender_identity: character.genderIdentity as CharacterRecord['gender_identity'],
    target_locale: character.targetLocale,
    description_cn: character.descriptionCn,
    personality_cn: character.personalityCn as CharacterRecord['personality_cn'],
    speaking_style_cn: character.speakingStyleCn,
    profile_cn: character.profileCn as CharacterRecord['profile_cn'],
    media_assets: character.mediaAssets as CharacterRecord['media_assets'],
    memory_enabled: character.memoryEnabled,
    variants: (character.variants ?? []).map((variant) => {
      const item = variant as {
        variantId: string;
        nameCn: string;
        creditMultiplier: { toNumber?: () => number } | number;
        intensity: string;
        descriptionCn: string | null;
      };
      const multiplier = typeof item.creditMultiplier === 'number'
        ? item.creditMultiplier
        : item.creditMultiplier.toNumber?.() ?? Number(item.creditMultiplier);

      return {
        variant_id: item.variantId,
        name_cn: item.nameCn,
        credit_multiplier: multiplier,
        intensity: item.intensity as CharacterRecord['variants'][number]['intensity'],
        description_cn: item.descriptionCn ?? undefined
      };
    }),
    status: character.status as CharacterRecord['status'],
    runtime_card: character.runtimeCard as CharacterRecord['runtime_card'],
    created_at: character.createdAt.toISOString(),
    updated_at: character.updatedAt.toISOString()
  };
}

export class CharacterService {
  async create(input: CreateCharacterInput): Promise<CharacterRecord> {
    const character = await prisma.character.create({
      data: {
        id: nanoid(12),
        name: input.name,
        creatorType: input.creator_type,
        visibility: input.visibility,
        createdByExternalUserId: input.created_by_external_user_id,
        relationshipType: input.relationship_type,
        genderIdentity: input.gender_identity,
        targetLocale: input.target_locale,
        descriptionCn: input.description_cn,
        personalityCn: input.personality_cn,
        speakingStyleCn: input.speaking_style_cn,
        profileCn: input.profile_cn,
        mediaAssets: input.media_assets,
        memoryEnabled: input.memory_enabled,
        status: 'compiled',
        runtimeCard: compileRuntimeCard(input) as Prisma.InputJsonValue,
        variants: {
          create: input.variants.map((variant) => ({
            variantId: variant.variant_id,
            nameCn: variant.name_cn,
            creditMultiplier: variant.credit_multiplier,
            intensity: variant.intensity,
            descriptionCn: variant.description_cn
          }))
        }
      },
      include: {
        variants: true
      }
    });

    return toCharacterRecord(character);
  }

  async get(id: string): Promise<CharacterRecord | null> {
    const character = await prisma.character.findUnique({
      where: { id },
      include: { variants: true }
    });

    return character ? toCharacterRecord(character) : null;
  }

  async list(): Promise<CharacterRecord[]> {
    const characters = await prisma.character.findMany({
      include: { variants: true },
      orderBy: { createdAt: 'desc' }
    });

    return characters.map((character) => toCharacterRecord(character));
  }
}

export const characterService = new CharacterService();
