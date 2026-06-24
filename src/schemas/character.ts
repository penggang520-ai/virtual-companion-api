import { z } from 'zod';

export const relationshipTypeSchema = z.enum([
  'virtual_girlfriend',
  'virtual_boyfriend',
  'romantic_partner',
  'flirty_companion',
  'custom'
]);

export const genderIdentitySchema = z.enum(['female', 'male', 'non_binary', 'custom']);

export const characterVariantSchema = z.object({
  variant_id: z.string().min(1),
  name_cn: z.string().min(1),
  credit_multiplier: z.number().positive(),
  intensity: z.enum(['warm', 'flirty', 'bold', 'custom']),
  description_cn: z.string().optional()
});

export const mediaAssetsSchema = z
  .object({
    character_image_url: z.string().url().optional(),
    avatar_url: z.string().url().optional(),
    chat_background_url: z.string().url().optional(),
    default_chat_background_url: z.string().url().optional()
  })
  .default({});

export const createCharacterSchema = z.object({
  name: z.string().min(1),
  creator_type: z.enum(['platform_admin', 'end_user']).default('platform_admin'),
  visibility: z.enum(['private', 'unlisted', 'public']).default('private'),
  created_by_external_user_id: z.string().optional(),
  relationship_type: relationshipTypeSchema,
  gender_identity: genderIdentitySchema,
  target_locale: z.string().min(2).default('en-US'),
  description_cn: z.string().min(1),
  personality_cn: z.array(z.string().min(1)).min(1),
  speaking_style_cn: z.string().min(1),
  profile_cn: z
    .object({
      age: z.string().optional(),
      city: z.string().optional(),
      living_style: z.string().optional(),
      job: z.string().optional(),
      hobbies: z.array(z.string()).default([])
    })
    .default({ hobbies: [] }),
  media_assets: mediaAssetsSchema,
  memory_enabled: z.boolean().default(true),
  variants: z.array(characterVariantSchema).min(1)
});

export type CreateCharacterInput = z.infer<typeof createCharacterSchema>;
export type CharacterVariant = z.infer<typeof characterVariantSchema>;

export type CharacterRecord = CreateCharacterInput & {
  id: string;
  status: 'draft' | 'compiled' | 'testing' | 'published' | 'disabled';
  runtime_card: {
    locale: string;
    persona: string;
    style: string;
    fictional_profile: Record<string, unknown>;
  };
  created_at: string;
  updated_at: string;
};
