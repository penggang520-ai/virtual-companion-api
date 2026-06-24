# 虚拟伴侣后端 API 前端接入文档

文档版本：v0.1.1  
最后更新：2026-06-24 12:45:12（北京时间）  
适用后端：`virtual-companion-api`  
维护方式：本 Markdown 为长期维护源文件，Word 文档为对外交付版本。

本次更新：

- 补充 1X / 2X / 3X 可点击切换模式的前端说明。
- 补充当前模式利益说明和扣费倍率展示建议。
- 建立文档小版本号与北京时间更新时间规则。

## 1. 文档维护建议

建议采用“Markdown 源文件 + Word 交付文件”的方式维护本文档。

- Markdown 适合长期迭代、代码审查、版本管理和多人协作。
- Word 适合发给前端开发者、客户、外包团队或非技术同事阅读。
- 后续后端功能升级时，优先修改 Markdown，再重新导出 Word。

当前源文件路径：

`docs/frontend-integration-guide.zh-CN.md`

当前 Word 文档路径：

`docs/frontend-integration-guide.zh-CN.docx`

## 2. 后端职责边界

本后端只负责虚拟角色服务能力，不负责前端用户系统。

后端负责：

- 角色创建与角色版本配置
- 中文角色描述转换为后端可运行角色配置
- 聊天 Prompt 组装
- 调用大模型
- 长期记忆保存
- 聊天消息、会话、模型调用日志持久化
- 返回聊天展示所需的头像、背景、分条消息、typing 时间等行为信息
- 返回本次应扣积分建议
- 返回是否建议升级到更高强度角色版本

前端负责：

- 用户注册、登录、用户 ID
- 18+ CTA 或年龄门槛提示
- 支付、积分余额、实际扣费
- 正式聊天 UI
- 头像、背景、typing、已读状态的展示
- 用户 idle 计时
- 模式升级确认弹窗

## 3. 本地开发地址

默认后端地址：

`http://127.0.0.1:3100`

健康检查：

`GET /health`

示例：

```bash
curl http://127.0.0.1:3100/health
```

正常返回：

```json
{
  "status": "ok",
  "service": "virtual-companion-api",
  "timestamp": "2026-06-23T14:55:39.677Z"
}
```

## 4. 鉴权方式

前端调用后端时需要携带 API Key。推荐使用标准 Bearer Token。

请求头：

```http
Authorization: Bearer local-dev-key
Content-Type: application/json
```

也兼容：

```http
x-api-key: local-dev-key
Content-Type: application/json
```

注意：

- `API_KEYS` 是前端调用我们后端用的 key。
- `MINIMAX_API_KEY` 是后端调用 MiniMax 用的 key。
- 前端绝对不要接触或保存 `MINIMAX_API_KEY`。

## 5. 核心对象说明

### 5.1 Character 角色

角色本体，例如 Luna。

角色包含：

- 名字
- 性别身份
- 关系类型
- 目标语言和地区
- 中文人设描述
- 性格标签
- 说话风格
- 虚构个人信息
- 头像、角色图、聊天背景图
- 多个版本

### 5.2 Variant 角色版本

同一个角色可以有多个版本。

当前建议：

- `normal`：普通陪伴版，1 倍积分
- `sexy`：性感陪伴版，2 倍积分
- `wild`：狂野奔放版，3 倍积分

前端可以根据后端返回的 `mode_suggestion` 弹出升级确认。

### 5.3 Conversation 会话

一个用户和一个角色的一段聊天关系。

前端第一次聊天可以不传 `conversation_id`，后端会创建并返回。

后续聊天应继续传同一个 `conversation_id`。

### 5.4 Memory 长期记忆

后端会静默保存用户和角色之间的长期记忆。

包括：

- 用户昵称
- 用户头像
- 用户偏好
- 关系熟悉度
- 最近互动时间
- 重要事件

这些记忆不需要展示给用户。

## 6. 创建角色

接口：

`POST /v1/characters`

用途：

前端管理员创建一个虚拟角色。管理员可以用中文描述角色，后端负责保存并生成运行配置。

请求示例：

```json
{
  "name": "Luna",
  "creator_type": "platform_admin",
  "visibility": "private",
  "relationship_type": "virtual_girlfriend",
  "gender_identity": "female",
  "target_locale": "en-US",
  "description_cn": "Luna 是一个热情、调皮、有点占有欲的虚拟女友，说话像美国年轻女生，喜欢叫用户 babe。",
  "personality_cn": ["热情", "调皮", "主动", "轻微占有欲"],
  "speaking_style_cn": "短句，像真实聊天，适度 emoji，亲昵称呼自然一点。",
  "profile_cn": {
    "age": "25",
    "city": "Los Angeles",
    "living_style": "住在靠近海边的小公寓",
    "job": "自由造型师",
    "hobbies": ["咖啡", "夜晚兜风", "音乐"]
  },
  "media_assets": {
    "character_image_url": "https://example.com/luna-full.png",
    "avatar_url": "https://example.com/luna-avatar.png",
    "chat_background_url": "https://example.com/luna-bg.png",
    "default_chat_background_url": "https://example.com/default-bg.png"
  },
  "memory_enabled": true,
  "variants": [
    {
      "variant_id": "normal",
      "name_cn": "普通陪伴版",
      "credit_multiplier": 1,
      "intensity": "warm"
    },
    {
      "variant_id": "sexy",
      "name_cn": "性感陪伴版",
      "credit_multiplier": 2,
      "intensity": "flirty"
    },
    {
      "variant_id": "wild",
      "name_cn": "狂野奔放版",
      "credit_multiplier": 3,
      "intensity": "bold"
    }
  ]
}
```

关键字段说明：

| 字段 | 类型 | 必填 | 说明 |
|---|---:|---:|---|
| `name` | string | 是 | 角色名称 |
| `creator_type` | string | 否 | `platform_admin` 或 `end_user` |
| `visibility` | string | 否 | `private`、`unlisted`、`public` |
| `relationship_type` | string | 是 | 关系类型，如 `virtual_girlfriend` |
| `gender_identity` | string | 是 | `female`、`male`、`non_binary`、`custom` |
| `target_locale` | string | 否 | 目标语言地区，如 `en-US` |
| `description_cn` | string | 是 | 中文角色描述 |
| `media_assets.avatar_url` | string | 否 | 聊天头像 |
| `media_assets.chat_background_url` | string | 否 | 聊天背景图 |
| `variants` | array | 是 | 角色版本列表 |

返回示例：

```json
{
  "character": {
    "id": "tDPrnV-2mK32",
    "name": "Luna",
    "status": "compiled",
    "variants": [
      {
        "variant_id": "normal",
        "credit_multiplier": 1,
        "intensity": "warm"
      }
    ]
  }
}
```

前端需要保存：

- `character.id`
- 可选保存角色头像、背景、版本列表

## 7. 发送聊天消息

接口：

`POST /v1/chat`

用途：

用户向某个角色发送消息，后端返回 AI 回复、typing 行为、计费建议、展示资源和模式升级建议。

请求示例：

```json
{
  "user_id": "user_123",
  "character_id": "tDPrnV-2mK32",
  "conversation_id": "PioUUtznKVKEj8",
  "variant_id": "normal",
  "message": "Can you be wilder?",
  "locale": "en-US",
  "user_timezone": "America/Los_Angeles",
  "local_time": "2026-06-23T21:30:00-07:00",
  "user_profile": {
    "nickname": "Alex",
    "avatar_url": "https://example.com/alex.png"
  },
  "client_context": {
    "is_new_user": false,
    "frontend_age_gate_passed": true
  }
}
```

请求字段说明：

| 字段 | 类型 | 必填 | 说明 |
|---|---:|---:|---|
| `user_id` | string | 是 | 前端用户 ID |
| `character_id` | string | 是 | 角色 ID |
| `conversation_id` | string | 否 | 首次聊天可不传，后续必须传 |
| `variant_id` | string | 是 | 当前角色版本 |
| `message` | string | 是 | 用户输入 |
| `locale` | string | 是 | 回复语言地区 |
| `user_timezone` | string | 是 | 用户时区 |
| `local_time` | string | 是 | 用户当地时间，带时区 offset |
| `user_profile.nickname` | string | 否 | 用户昵称 |
| `user_profile.avatar_url` | string | 否 | 用户头像 |
| `client_context.is_new_user` | boolean | 否 | 是否新用户 |
| `client_context.frontend_age_gate_passed` | boolean | 否 | 前端是否已做 18+ CTA |

返回示例：

```json
{
  "conversation_id": "PioUUtznKVKEj8",
  "messages": [
    {
      "message_id": "cm8msg_123",
      "type": "text",
      "content": "Oh, Alex... want me to be a little less innocent? 😏",
      "created_at": "2026-06-24T03:01:16.000Z",
      "delay_ms": 900
    }
  ],
  "delivery_behavior": {
    "read_receipt_delay_ms": 1135,
    "typing_start_delay_ms": 676,
    "typing_duration_ms": 3164
  },
  "presence": {
    "default_state": "online_idle",
    "busy_state": "online_busy",
    "chatting_state": "online_chatting",
    "labels": {
      "online_idle": "Online · Idle",
      "online_busy": "Online · Busy",
      "online_chatting": "Online · Chatting with you"
    }
  },
  "billing": {
    "credits_to_charge": 1,
    "credit_multiplier": 1,
    "variant_id": "normal"
  },
  "memory": {
    "updated": true
  },
  "presentation": {
    "character_name": "Luna",
    "character_avatar_url": "https://example.com/luna-avatar.png",
    "character_image_url": "https://example.com/luna-full.png",
    "chat_background_url": "https://example.com/luna-bg.png",
    "user_nickname": "Alex",
    "user_avatar_url": "https://example.com/alex.png"
  },
  "mode_suggestion": {
    "suggested_variant_id": "wild",
    "requires_user_confirm": true,
    "reason": "User expressed interest in a higher-intensity interaction."
  }
}
```

前端处理建议：

1. 用户发送消息后，立即显示用户消息。
2. 用户消息下方先显示 `Unread`。
3. 等待 `read_receipt_delay_ms` 后，把用户消息下方改为 `Read`。
4. 角色头像下方状态使用 `presence.labels.online_busy` 或 `presence.labels.online_chatting`。
5. 再等待 `typing_start_delay_ms` 后显示 typing。
6. 持续 `typing_duration_ms` 后，按 `messages` 数组逐条显示 AI 回复。
7. 每条 AI 消息之间等待对应的 `delay_ms`。
8. 回复完成后，角色状态回到 `presence.labels.online_idle`。
9. 根据 `billing.credits_to_charge` 处理扣费。
10. 如果有 `mode_suggestion`，前端弹出模式升级确认。
11. 可以使用 `messages[].created_at` 作为 AI 消息的真实生成时间。

扣费规则：

- 扣费以用户的一次输入请求为单位，也就是每次调用 `/v1/chat` 扣一次。
- 不按 AI 回复拆成几条消息扣费。即使 AI 回复 3 条，也只按本次用户输入扣一次。
- `billing.credits_to_charge` 是本次聊天请求建议扣除的积分数。
- `billing.credit_multiplier` 是当前模式倍率，例如普通模式 1X、性感模式 2X、狂野模式 3X。
- 当前 MVP 中，`/proactive` 主动问候默认不扣费。

## 8. 读取聊天记录

接口：

`GET /v1/conversations/:id/messages`

用途：

用户进入或刷新聊天页时，前端用 `conversation_id` 读取历史消息并恢复聊天界面。

返回示例：

```json
{
  "conversation_id": "PioUUtznKVKEj8",
  "presentation": {
    "character_name": "Luna",
    "character_avatar_url": "https://example.com/luna-avatar.png",
    "character_image_url": "https://example.com/luna-full.png",
    "chat_background_url": "https://example.com/luna-bg.png"
  },
  "messages": [
    {
      "message_id": "cm8msg_user_001",
      "role": "user",
      "type": "text",
      "content": "Can you be wilder?",
      "created_at": "2026-06-24T03:01:13.000Z",
      "media_assets": []
    },
    {
      "message_id": "cm8msg_ai_001",
      "role": "assistant",
      "type": "text",
      "content": "Maybe... if you ask me nicely 😏",
      "created_at": "2026-06-24T03:01:16.000Z",
      "media_assets": [
        {
          "id": "cm8asset_001",
          "type": "audio",
          "url": "https://example.com/audio.mp3",
          "mime_type": "audio/mp3",
          "duration_ms": 1908
        }
      ]
    }
  ]
}
```

前端处理建议：

- 刷新页面时先恢复历史消息，再决定是否调用主动问候。
- `assistant` 消息可以展示语音按钮。
- 如果 `media_assets` 里已有 audio，可直接展示已有播放器，避免重复生成。
- `user` 消息恢复时可默认显示 `Read`。
- 聊天流中建议使用居中的时间分隔条，而不是每条消息都显示时间。
- 第一条消息显示时间；后续相邻消息间隔超过 5 分钟时再显示新的时间分隔条。

## 9. 清空聊天记录

接口：

`DELETE /v1/conversations/:id/messages`

用途：

清空某个会话下的消息记录和对应媒体资产。当前主要用于本地测试页面反复测试；生产环境是否开放给用户，需要前端产品策略决定。

返回示例：

```json
{
  "conversation_id": "PioUUtznKVKEj8",
  "deleted_messages": 18,
  "cleared_at": "2026-06-24T03:05:20.000Z"
}
```

当前 MVP 规则：

- 只删除该会话的消息。
- 不删除角色配置。
- 不删除长期记忆。
- 消息关联的语音、未来图片、未来视频资产会随消息一起删除。

## 10. 切换角色版本

接口：

`POST /v1/conversations/:id/switch-variant`

用途：

用户确认升级后，前端调用该接口切换当前会话的角色版本。

请求示例：

```json
{
  "user_id": "user_123",
  "character_id": "tDPrnV-2mK32",
  "variant_id": "wild",
  "switch_reason": "user_confirmed_upgrade"
}
```

返回示例：

```json
{
  "conversation_id": "PioUUtznKVKEj8",
  "character_id": "tDPrnV-2mK32",
  "variant_id": "wild",
  "credit_multiplier": 3,
  "switch_reason": "user_confirmed_upgrade",
  "switched_at": "2026-06-23T14:55:39.677Z"
}
```

前端处理建议：

- 只有用户确认后才调用该接口。
- 切换后，后续 `/v1/chat` 请求传新的 `variant_id`。
- 前端需要明确提示积分倍率变化，例如“切换后每条消息消耗 3 倍积分”。
- `mode_suggestion` 只代表后端建议升级模式，不代表已经切换成功；前端需要展示确认按钮或弹窗，用户确认后再调用本接口。
- 前端也可以把 `1X / 2X / 3X` 做成可点击的模式切换入口，让用户主动切换。
- 每个倍率旁边建议展示简短利益说明，例如 `1X 温柔陪伴`、`2X 更暧昧亲密`、`3X 更大胆高强度`。

## 11. 主动问候

接口：

`POST /v1/conversations/:id/proactive`

用途：

当前端检测到用户进入聊天页，或用户一段时间没有输入时，可调用后端生成一条主动问候。

重要分工：

- 前端负责 idle 计时，因为只有前端知道用户是否在输入、是否切后台、是否仍停留在聊天页。
- 后端负责判断角色该如何自然地发起问候，并返回下一次 idle 检查建议时间。

推荐触发策略：

- 用户进入或刷新聊天页时，调用一次 `event_type: "page_enter"`。
- 用户空闲时，前端按后端返回的 `proactive.next_idle_check_seconds` 计时后调用 `event_type: "idle"`。
- 用户切后台、页面不可见时不要触发。
- 用户正在输入时不要触发。
- 不要过于频繁触发，避免打扰。

请求示例：

```json
{
  "user_id": "user_123",
  "character_id": "tDPrnV-2mK32",
  "variant_id": "normal",
  "event_type": "idle",
  "locale": "en-US",
  "user_timezone": "America/Los_Angeles",
  "local_time": "2026-06-23T21:31:00-07:00",
  "idle_seconds": 38,
  "user_profile": {
    "nickname": "Alex",
    "avatar_url": "https://example.com/alex.png"
  }
}
```

返回示例：

```json
{
  "conversation_id": "PioUUtznKVKEj8",
  "messages": [
    {
      "message_id": "cm8msg_456",
      "type": "text",
      "content": "Still here with me, Alex? 😏",
      "created_at": "2026-06-24T03:03:22.000Z",
      "delay_ms": 700
    }
  ],
  "delivery_behavior": {
    "read_receipt_delay_ms": 0,
    "typing_start_delay_ms": 484,
    "typing_duration_ms": 1425
  },
  "billing": {
    "credits_to_charge": 0,
    "credit_multiplier": 1,
    "variant_id": "normal"
  },
  "proactive": {
    "next_idle_check_seconds": 96
  }
}
```

当前 MVP 规则：

- 主动问候默认不扣费，即 `credits_to_charge: 0`。
- 后续可以改成可配置策略。
- 这个“随机多少秒后主动问候”的建议值由后端生成，前端负责执行计时。
- 前端可以使用 `proactive.next_idle_check_seconds` 安排下一次随机检查。

## 12. 前端展示字段

`presentation` 对象专门给前端 UI 使用。

```json
{
  "presentation": {
    "character_name": "Luna",
    "character_avatar_url": "https://example.com/luna-avatar.png",
    "character_image_url": "https://example.com/luna-full.png",
    "chat_background_url": "https://example.com/luna-bg.png",
    "user_nickname": "Alex",
    "user_avatar_url": "https://example.com/alex.png"
  }
}
```

前端用途：

- `character_avatar_url`：AI 聊天气泡头像
- `character_image_url`：角色详情页、资料卡、封面
- `chat_background_url`：聊天界面背景
- `user_nickname`：用户昵称
- `user_avatar_url`：用户聊天头像

## 12.1 角色在线状态

`presence` 对象用于告诉前端角色状态应如何展示。

```json
{
  "presence": {
    "default_state": "online_idle",
    "busy_state": "online_busy",
    "chatting_state": "online_chatting",
    "labels": {
      "online_idle": "Online · Idle",
      "online_busy": "Online · Busy",
      "online_chatting": "Online · Chatting with you"
    }
  }
}
```

建议展示位置：

- 角色头像/名称下方：显示 `Online · Idle`、`Online · Busy` 或 `Online · Chatting with you`。
- 用户发出的消息下方：显示 `Unread` / `Read`。
- 不要把 `Read` 显示在角色头像下方。

## 13. 本地测试网页

本项目提供测试网页：

`test-client/index.html`

本地访问：

`http://127.0.0.1:3200`

启动方式：

```bash
cd virtual-companion-api
npm run dev
npx http-server test-client -p 3200 -c-1
```

测试网页可用于：

- 创建测试角色
- 发送聊天消息
- 查看 typing 和已读状态
- 查看分条回复
- 查看积分倍率
- 触发主动问候
- 测试切换 wild 模式
- 测试语音生成
- 清空当前测试会话消息
- 查看测试用剩余积分和当前模式倍率
- 点击 1X / 2X / 3X 自由切换测试模式

## 14. 错误返回

未授权：

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Missing or invalid API key."
  }
}
```

参数错误：

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request body.",
    "issues": []
  }
}
```

角色不存在：

```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "Character not found."
  }
}
```

## 15. 前端接入流程建议

首次进入聊天页：

1. 前端确认用户已登录。
2. 前端完成 18+ CTA 或年龄提示。
3. 前端拿到或创建 `character_id`。
4. 前端传 `user_id`、昵称、头像、时区、语言。
5. 前端调用 `/v1/chat` 发送第一条消息。
6. 前端保存返回的 `conversation_id`。

普通聊天：

1. 用户输入消息。
2. 前端显示用户气泡。
3. 调用 `/v1/chat`。
4. 根据 `delivery_behavior` 展示已读和 typing。
5. 根据 `messages` 分条展示 AI 回复。
6. 根据 `billing` 处理积分。

用户要求更强烈互动：

1. 后端返回 `mode_suggestion`。
2. 前端展示升级确认弹窗。
3. 用户确认后调用 `/switch-variant`。
4. 后续聊天传新 `variant_id`。

用户长时间无输入：

1. 前端读取上一次响应里的 `proactive.next_idle_check_seconds`。
2. 如果用户仍在页面、未输入、未切后台，调用 `/proactive`。
3. 按返回的 typing 行为展示主动问候。
4. 使用 `next_idle_check_seconds` 安排下一次检查。

## 16. 语音生成

接口：

`POST /v1/messages/:message_id/audio`

用途：

前端可以在每条 AI 回复下方放一个语音按钮。用户点击后，前端用该条回复的 `message_id` 请求后端生成语音。

重要分工：

- 文字聊天和语音生成是两个独立模型调用。
- 前端不要直接调用 MiniMax 语音接口。
- 第一版只实现语音；图片和视频接口已预留，但暂不生成。

请求示例：

```json
{
  "voice_id": "female-shaonv",
  "model": "speech-2.8-turbo",
  "speed": 1,
  "vol": 1,
  "pitch": 0,
  "emotion": "happy",
  "language_boost": "auto",
  "format": "mp3"
}
```

返回示例：

```json
{
  "asset": {
    "id": "cm8asset_123",
    "type": "audio",
    "status": "completed",
    "source_message_id": "cm8msg_123",
    "provider": "minimax",
    "model": "speech-2.8-turbo",
    "audio_url": "https://example.com/audio.mp3",
    "mime_type": "audio/mp3",
    "duration_ms": 2800,
    "size_bytes": 42110,
    "trace_id": "01b8bf9bb7433cc75c18eee6cfa8fe21"
  },
  "billing": {
    "billable_characters": 42
  }
}
```

当前 MVP 规则：

- 只允许给 AI 回复生成语音，不允许给用户消息生成语音。
- 如果未配置真实语音模型，开发环境会返回 mock 音频，便于前端联调。
- MiniMax 语音返回的临时 URL 可能有有效期；生产环境建议后端下载后存入自己的对象存储，再返回稳定 URL。

图片/视频预留接口：

- `POST /v1/messages/:message_id/image`
- `POST /v1/messages/:message_id/video`

当前这两个接口会返回 `501 MEDIA_TYPE_RESERVED`。

## 17. 注意事项

- 前端不要直接调用 MiniMax。
- 前端不要保存或暴露 `MINIMAX_API_KEY`。
- 前端不要保存或暴露语音 API Key。
- 前端实际扣费以自己的用户积分系统为准。
- 后端返回的 `credits_to_charge` 是扣费建议。
- `conversation_id` 对连续聊天非常重要，前端应保存。
- 用户昵称建议每次聊天都传，后端也会长期记忆。
- 角色的城市、住处、职业等是虚构设定，不应展示为真实私人地址。
- 英语市场建议 `locale` 使用 `en-US`，后端会尽量按目标语言回复。

## 18. 后续可能升级的能力

后续功能升级时，本文件会同步更新。

计划中的扩展方向：

- 角色卡英文编译和管理员预览
- 更完整的角色自建 API
- 图片消息
- 视频消息
- 更细的积分策略
- 多模型路由
- 角色审核/发布流程
- 客户级 API Key 管理
- 内容策略配置
- 会话历史查询接口
