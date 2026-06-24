# MVP API Draft

## Create Character

`POST /v1/characters`

Creates a character from Chinese admin input. The current implementation stores it in memory and compiles a simple runtime card. The database schema is ready for replacing this with Prisma persistence.

Character media fields are part of `media_assets`:

- `character_image_url`: full character image
- `avatar_url`: chat avatar
- `chat_background_url`: custom chat background
- `default_chat_background_url`: fallback background

User-created characters are reserved through:

- `creator_type`: `platform_admin` or `end_user`
- `visibility`: `private`, `unlisted`, or `public`
- `created_by_external_user_id`: frontend user ID when the character is created by an end user

## Chat

`POST /v1/chat`

Returns:

- `messages`: 1-3 short text messages
- `delivery_behavior`: read receipt and typing timing suggestions
- `billing`: credit multiplier and suggested charge
- `memory`: silent memory update flag
- `mode_suggestion`: optional higher-intensity upgrade suggestion
- `presentation`: character avatar/image/background and user nickname/avatar for frontend rendering

The frontend may pass:

- `user_profile.nickname`
- `user_profile.avatar_url`

The backend stores these silently in long-term memory for natural greetings.

## Switch Variant

`POST /v1/conversations/:id/switch-variant`

Called after the frontend confirms a paid/intensity mode switch.

## Proactive Idle Message

`POST /v1/conversations/:id/proactive`

The frontend should own the idle timer because it knows whether the user is focused, typing, or has backgrounded the app. When the user has been idle for a randomized threshold such as 30-60 seconds, call this endpoint.

The backend returns a natural proactive message plus `proactive.next_idle_check_seconds`, so the frontend can schedule the next randomized check.

Current MVP billing returns `credits_to_charge: 0` for proactive messages. This can become configurable later.
