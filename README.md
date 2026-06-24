# Virtual Companion API

Backend API for multilingual virtual girlfriend/boyfriend characters.

This project is intentionally separate from the existing prototype. The frontend owns users, login, payments, and credit balances. This API owns character configuration, prompt orchestration, model calls, conversation state, memory, and response behavior.

## First MVP

- Character creation from Chinese admin descriptions
- Normal / sexy / wild variants with credit multipliers
- Chat responses split into 1-3 short messages
- Read receipt and typing timing suggestions
- Silent long-term memory
- New-user and returning-user greetings
- Mode upgrade suggestions that require frontend confirmation
- Global locale and user timezone support
- Character image, avatar, and chat background URLs
- User nickname and avatar URL memory
- Per-message speech generation for assistant replies
- Reserved image/video generation endpoints
- Reserved support for end-user-created private/public characters

## Scripts

```bash
npm install
npm run dev
npm run check
```

## Speech

Text chat and speech generation are separate model calls.

Development uses mock speech by default:

```bash
SPEECH_PROVIDER=mock
```

After the MiniMax speech API key is ready:

```bash
SPEECH_PROVIDER=minimax
MINIMAX_SPEECH_API_KEY=your_speech_key
MINIMAX_SPEECH_MODEL=speech-2.8-turbo
MINIMAX_SPEECH_VOICE_ID=female-shaonv
```

## API Boundary

The frontend sends external user IDs and handles age gate, credits, and payment. The backend returns billing suggestions but does not debit balances.
