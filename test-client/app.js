const $ = (id) => document.getElementById(id);

let conversationId = null;
let idleTimer = null;
let currentStatus = 'Online · Idle';
let lastUserReceipt = null;
let autoGreetingStarted = false;
let lastTimestampMarkerAt = null;

const TIMESTAMP_MARKER_INTERVAL_MS = 5 * 60 * 1000;

const state = {
  characterAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=128&h=128&fit=crop&crop=faces',
  userAvatar: $('userAvatar').value,
  credits: Number(localStorage.getItem('vc_test_credits') || 100),
  currentMultiplier: Number(localStorage.getItem('vc_test_multiplier') || 1)
};

const variantMultipliers = {
  normal: 1,
  sexy: 2,
  wild: 3
};

const variantDescriptions = {
  normal: 'Warm companion · 1 credit per message',
  sexy: 'Flirtier and more intimate · 2 credits per message',
  wild: 'Boldest high-intensity mode · 3 credits per message'
};

function variantForMultiplier(multiplier) {
  return Object.entries(variantMultipliers).find(([, value]) => value === Number(multiplier))?.[0] || 'normal';
}

function apiBase() {
  return $('apiBase').value.replace(/\/$/, '');
}

function headers() {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${$('apiKey').value}`
  };
}

function authHeaders() {
  return {
    Authorization: `Bearer ${$('apiKey').value}`
  };
}

function timeZoneParts(date, timeZone) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });

  return Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));
}

function localIsoWithOffset() {
  const now = new Date();
  const timeZone = $('timezone').value || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const parts = timeZoneParts(now, timeZone);
  const utcForTimeZoneParts = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second)
  );
  const offsetMin = Math.round((utcForTimeZoneParts - now.getTime()) / 60000);
  const sign = offsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMin);
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}${sign}${hh}:${mm}`;
}

function formatTimeMarker(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const timeZone = $('timezone').value || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const now = new Date();
  const dateParts = timeZoneParts(date, timeZone);
  const nowParts = timeZoneParts(now, timeZone);
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const yesterdayParts = timeZoneParts(yesterday, timeZone);
  const timeText = `${dateParts.hour}:${dateParts.minute}`;
  const isToday = dateParts.year === nowParts.year && dateParts.month === nowParts.month && dateParts.day === nowParts.day;
  const isYesterday =
    dateParts.year === yesterdayParts.year && dateParts.month === yesterdayParts.month && dateParts.day === yesterdayParts.day;

  if (isToday) return timeText;
  if (isYesterday) return `Yesterday ${timeText}`;
  return `${dateParts.year}-${dateParts.month}-${dateParts.day} ${timeText}`;
}

function maybeAppendTimeMarker(createdAt, options = {}) {
  const date = createdAt ? new Date(createdAt) : new Date();
  if (Number.isNaN(date.getTime())) return;
  const shouldShow =
    options.force || !lastTimestampMarkerAt || date.getTime() - lastTimestampMarkerAt.getTime() >= TIMESTAMP_MARKER_INTERVAL_MS;
  if (!shouldShow) return;

  const marker = document.createElement('div');
  marker.className = 'time-marker';
  marker.textContent = formatTimeMarker(date);
  $('messages').append(marker);
  lastTimestampMarkerAt = date;
}

function log(data) {
  $('debugLog').textContent = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
}

function makeConversationId() {
  if (window.crypto?.randomUUID) {
    return `test_${window.crypto.randomUUID()}`;
  }
  return `test_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
}

function setStatus(text) {
  currentStatus = text;
  $('statusText').textContent = text;
}

function updateBillingDisplay() {
  $('creditsPill').textContent = `💎${state.credits}`;
  const variantId = $('variantId').value || 'normal';
  $('modeDescription').textContent = variantDescriptions[variantId] || `${state.currentMultiplier}X mode`;
  document.querySelectorAll('.mode-pill').forEach((button) => {
    button.classList.toggle('active', button.dataset.variant === variantId);
  });
}

function applyBilling(billing) {
  if (!billing) return;
  state.currentMultiplier = Number(billing.credit_multiplier || state.currentMultiplier || 1);
  const charge = Number(billing.credits_to_charge || 0);
  if (charge > 0) {
    state.credits = Math.max(0, state.credits - charge);
  }
  localStorage.setItem('vc_test_credits', String(state.credits));
  localStorage.setItem('vc_test_multiplier', String(state.currentMultiplier));
  updateBillingDisplay();
}

function presenceLabel(data, state, fallback) {
  return data?.presence?.labels?.[state] || fallback;
}

async function request(path, body) {
  const response = await fetch(`${apiBase()}${path}`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(JSON.stringify(data, null, 2));
  }
  log(data);
  return data;
}

async function getRequest(path) {
  const response = await fetch(`${apiBase()}${path}`, {
    method: 'GET',
    headers: authHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(JSON.stringify(data, null, 2));
  }
  log(data);
  return data;
}

async function deleteRequest(path) {
  const response = await fetch(`${apiBase()}${path}`, {
    method: 'DELETE',
    headers: authHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(JSON.stringify(data, null, 2));
  }
  log(data);
  return data;
}

function voiceIconSvg() {
  return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6l-5 4H4z"></path><path d="M16 9.5c.8.7 1.2 1.5 1.2 2.5s-.4 1.8-1.2 2.5"></path><path d="M18.8 7c1.5 1.3 2.2 3 2.2 5s-.7 3.7-2.2 5"></path></svg>';
}

function createIconButton(label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'icon-button';
  button.title = label;
  button.setAttribute('aria-label', label);
  button.innerHTML = voiceIconSvg();
  return button;
}

function appendBubble(role, content, avatarUrl, options = {}) {
  maybeAppendTimeMarker(options.createdAt);

  const row = document.createElement('div');
  row.className = `bubble-row ${role}`;

  const img = document.createElement('img');
  img.className = 'avatar';
  img.alt = '';
  img.src = avatarUrl || '';

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = content;

  const stack = document.createElement('div');
  stack.className = 'bubble-stack';
  stack.append(bubble);

  if (options.receipt) {
    const receipt = document.createElement('div');
    receipt.className = 'receipt';
    receipt.textContent = options.receipt;
    stack.append(receipt);
    lastUserReceipt = receipt;
  }

  if (role === 'assistant' && options.messageId) {
    const tools = document.createElement('div');
    tools.className = 'message-tools';

    const voiceButton = createIconButton('Generate voice');
    voiceButton.addEventListener('click', () => generateAudio(options.messageId, tools).catch((error) => log(error.message)));

    tools.append(voiceButton);
    stack.append(tools);
  }

  row.append(img, stack);
  $('messages').append(row);
  $('messages').scrollTop = $('messages').scrollHeight;
}

function renderExistingAudio(asset, toolsNode) {
  if (!asset?.url) return;
  const audio = document.createElement('audio');
  audio.controls = true;
  audio.src = asset.url;
  audio.className = 'audio-player';
  toolsNode.after(audio);
}

async function loadConversationHistory() {
  if (!conversationId) return;

  const data = await getRequest(`/v1/conversations/${conversationId}/messages`);
  applyPresentation(data.presentation);
  $('messages').textContent = '';
  lastTimestampMarkerAt = null;

  for (const message of data.messages || []) {
    if (message.role === 'system') continue;
    const role = message.role === 'assistant' ? 'assistant' : 'user';
    const avatar = role === 'assistant' ? state.characterAvatar : $('userAvatar').value;
    appendBubble(role, message.content, avatar, {
      messageId: role === 'assistant' ? message.message_id : undefined,
      receipt: role === 'user' ? 'Read' : undefined,
      createdAt: message.created_at
    });

    const latestAudio = (message.media_assets || []).find((asset) => asset.type === 'audio');
    if (latestAudio) {
      const tools = $('messages').lastElementChild?.querySelector('.message-tools');
      if (tools) renderExistingAudio(latestAudio, tools);
    }
  }
}

function setTyping(isTyping) {
  let node = document.querySelector('.typing');
  if (!isTyping && node) {
    node.remove();
    return;
  }
  if (isTyping && !node) {
    node = document.createElement('div');
    node.className = 'typing';
    node.textContent = `${$('characterName').textContent} is typing...`;
    $('messages').append(node);
  }
  $('messages').scrollTop = $('messages').scrollHeight;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function applyPresentation(presentation) {
  if (!presentation) return;
  $('characterName').textContent = presentation.character_name || 'Companion';
  state.characterAvatar = presentation.character_avatar_url || state.characterAvatar;
  state.userAvatar = presentation.user_avatar_url || $('userAvatar').value;
  $('characterAvatar').src = state.characterAvatar;

  if (presentation.chat_background_url) {
    $('chatSurface').style.setProperty('--chat-bg', `url("${presentation.chat_background_url}")`);
  }
}

async function renderAssistantResponse(data) {
  applyPresentation(data.presentation);
  applyBilling(data.billing);
  setStatus(presenceLabel(data, 'online_busy', 'Online · Busy'));

  await sleep(data.delivery_behavior.read_receipt_delay_ms || 0);
  if (lastUserReceipt) {
    lastUserReceipt.textContent = 'Read';
  }
  setStatus(presenceLabel(data, 'online_chatting', 'Online · Chatting with you'));
  await sleep(data.delivery_behavior.typing_start_delay_ms || 0);
  setTyping(true);
  await sleep(data.delivery_behavior.typing_duration_ms || 0);
  setTyping(false);

  for (const message of data.messages || []) {
    await sleep(message.delay_ms || 0);
    appendBubble('assistant', message.content, state.characterAvatar, { messageId: message.message_id, createdAt: message.created_at });
  }

  if (data.mode_suggestion) {
    showModeSuggestion(data.mode_suggestion);
  }

  if (data.proactive?.next_idle_check_seconds) {
    $('idleSeconds').value = data.proactive.next_idle_check_seconds;
  }

  setStatus(presenceLabel(data, 'online_idle', 'Online · Idle'));
}

async function generateAudio(messageId, toolsNode) {
  const button = toolsNode.querySelector('button');
  const existingAudio = toolsNode.parentElement.querySelector('.audio-player');
  if (button) {
    button.disabled = true;
    button.innerHTML = '<span class="loader-dot" aria-hidden="true"></span>';
    button.setAttribute('aria-label', 'Generating voice');
    button.title = 'Generating voice';
  }

  const data = await request(`/v1/messages/${messageId}/audio`, {
    speed: 1,
    vol: 1,
    pitch: 0,
    emotion: 'happy',
    language_boost: 'auto',
    format: 'mp3'
  });

  const audio = document.createElement('audio');
  audio.controls = true;
  audio.autoplay = true;
  audio.src = data.asset.audio_url;
  audio.className = 'audio-player';
  if (existingAudio) {
    existingAudio.replaceWith(audio);
  } else {
    toolsNode.after(audio);
  }

  if (button) {
    button.innerHTML = voiceIconSvg();
    button.setAttribute('aria-label', 'Generate voice');
    button.title = 'Generate voice';
    button.disabled = false;
  }

  await audio.play().catch(() => {
    log('Voice generated. Tap the audio player if your browser blocked autoplay.');
  });
}

function showModeSuggestion(suggestion) {
  const card = document.createElement('div');
  card.className = 'mode-card';
  const text = document.createElement('span');
  const multiplier = variantMultipliers[suggestion.suggested_variant_id] || '?';
  text.textContent = `Suggested mode: ${suggestion.suggested_variant_id} · ${suggestion.reason}`;

  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = `Switch · ${multiplier}X`;
  button.addEventListener('click', async () => {
    await switchVariant(suggestion.suggested_variant_id);
    card.remove();
  });

  card.append(text, button);
  $('messages').append(card);
  $('messages').scrollTop = $('messages').scrollHeight;
}

function chatPayload(message) {
  return {
    user_id: $('userId').value,
    character_id: $('characterId').value,
    conversation_id: conversationId || undefined,
    variant_id: $('variantId').value,
    message,
    locale: $('locale').value,
    user_timezone: $('timezone').value,
    local_time: localIsoWithOffset(),
    user_profile: {
      nickname: $('nickname').value || undefined,
      avatar_url: $('userAvatar').value || undefined
    },
    client_context: {
      is_new_user: !conversationId,
      frontend_age_gate_passed: true
    }
  };
}

async function createCharacter() {
  if ($('characterId').value) {
    return $('characterId').value;
  }

  const cachedCharacterId = localStorage.getItem('vc_test_character_id');
  if (cachedCharacterId) {
    $('characterId').value = cachedCharacterId;
    setStatus('Online · Idle');
    return cachedCharacterId;
  }

  const data = await request('/v1/characters', {
    name: 'Luna',
    creator_type: 'platform_admin',
    visibility: 'private',
    relationship_type: 'virtual_girlfriend',
    gender_identity: 'female',
    target_locale: 'en-US',
    description_cn: 'Luna is a warm, playful, slightly possessive virtual girlfriend who texts like a young American woman and naturally calls the user babe.',
    personality_cn: ['warm', 'playful', 'active', 'slightly possessive'],
    speaking_style_cn: 'Short messages, real texting energy, natural emoji, and affectionate nicknames.',
    profile_cn: {
      age: '25',
      city: 'Los Angeles',
      living_style: 'A small apartment near the beach',
      job: 'Freelance stylist',
      hobbies: ['coffee', 'late-night drives', 'music']
    },
    media_assets: {
      character_image_url: 'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=900&auto=format&fit=crop',
      avatar_url: state.characterAvatar,
      chat_background_url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1600&auto=format&fit=crop',
      default_chat_background_url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1600&auto=format&fit=crop'
    },
    memory_enabled: true,
    variants: [
      { variant_id: 'normal', name_cn: 'Normal Companion', credit_multiplier: 1, intensity: 'warm' },
      { variant_id: 'sexy', name_cn: 'Sexy Companion', credit_multiplier: 2, intensity: 'flirty' },
      { variant_id: 'wild', name_cn: 'Wild Companion', credit_multiplier: 3, intensity: 'bold' }
    ]
  });

  $('characterId').value = data.character.id;
  localStorage.setItem('vc_test_character_id', data.character.id);
  applyPresentation({
    character_name: data.character.name,
    character_avatar_url: data.character.media_assets.avatar_url,
    chat_background_url: data.character.media_assets.chat_background_url
  });
  setStatus('Online · Idle');
  return data.character.id;
}

async function sendMessage(message) {
  if (!$('characterId').value) {
    await createCharacter();
  }
  appendBubble('user', message, $('userAvatar').value, { receipt: 'Unread' });
  setStatus('Online · Busy');
  const data = await request('/v1/chat', chatPayload(message));
  conversationId = data.conversation_id;
  localStorage.setItem('vc_test_conversation_id', conversationId);
  await renderAssistantResponse(data);
  scheduleIdleIfEnabled();
}

async function triggerProactive(eventType = 'idle') {
  if (!$('characterId').value) {
    await createCharacter();
  }
  if (!conversationId) {
    conversationId = localStorage.getItem('vc_test_conversation_id') || makeConversationId();
    localStorage.setItem('vc_test_conversation_id', conversationId);
  }
  const data = await request(`/v1/conversations/${conversationId}/proactive`, {
    user_id: $('userId').value,
    character_id: $('characterId').value,
    variant_id: $('variantId').value,
    event_type: eventType,
    locale: $('locale').value,
    user_timezone: $('timezone').value,
    local_time: localIsoWithOffset(),
    idle_seconds: eventType === 'page_enter' ? 0 : Number($('idleSeconds').value || 38),
    user_profile: {
      nickname: $('nickname').value || undefined,
      avatar_url: $('userAvatar').value || undefined
    }
  });
  await renderAssistantResponse(data);
  conversationId = data.conversation_id;
  localStorage.setItem('vc_test_conversation_id', conversationId);
  scheduleIdleIfEnabled();
}

async function switchVariant(variantId) {
  if (!conversationId) {
    $('variantId').value = variantId;
    state.currentMultiplier = variantMultipliers[variantId] || state.currentMultiplier;
    localStorage.setItem('vc_test_multiplier', String(state.currentMultiplier));
    updateBillingDisplay();
    log(`Mode prepared: ${variantId}. It will be used when the conversation starts.`);
    return;
  }
  const data = await request(`/v1/conversations/${conversationId}/switch-variant`, {
    user_id: $('userId').value,
    character_id: $('characterId').value,
    variant_id: variantId,
    switch_reason: 'test_client_confirmed'
  });
  $('variantId').value = variantId;
  state.currentMultiplier = Number(data.credit_multiplier || variantMultipliers[variantId] || state.currentMultiplier);
  localStorage.setItem('vc_test_multiplier', String(state.currentMultiplier));
  updateBillingDisplay();
  log(data);
}

async function switchWild() {
  await switchVariant('wild');
}

async function clearConversation() {
  if (!conversationId) {
    $('messages').textContent = '';
    log('No active conversation to clear.');
    return;
  }

  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }

  const data = await deleteRequest(`/v1/conversations/${conversationId}/messages`);
  $('messages').textContent = '';
  lastUserReceipt = null;
  lastTimestampMarkerAt = null;
  setStatus('Online · Idle');
  log(data);
}

function scheduleIdleIfEnabled() {
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
  if (!$('autoIdle').checked || !conversationId) return;

  const seconds = Math.max(1, Number($('idleSeconds').value || 38));
  idleTimer = setTimeout(() => {
    triggerProactive('idle').catch((error) => log(error.message));
  }, seconds * 1000);
}

async function bootstrapPageGreeting() {
  if (autoGreetingStarted) return;
  autoGreetingStarted = true;

  const cachedCharacterId = localStorage.getItem('vc_test_character_id');
  const cachedConversationId = localStorage.getItem('vc_test_conversation_id');
  if (cachedCharacterId) $('characterId').value = cachedCharacterId;
  if (cachedConversationId) conversationId = cachedConversationId;

  await createCharacter();
  await loadConversationHistory();
  await triggerProactive('page_enter');
}

$('createCharacterBtn').addEventListener('click', () => createCharacter().catch((error) => log(error.message)));
$('switchWildBtn').addEventListener('click', () => switchWild().catch((error) => log(error.message)));
$('proactiveBtn').addEventListener('click', () => triggerProactive('idle').catch((error) => log(error.message)));
$('clearConversationBtn').addEventListener('click', () => clearConversation().catch((error) => log(error.message)));
$('autoIdle').addEventListener('change', scheduleIdleIfEnabled);
$('variantId').addEventListener('change', () => {
  state.currentMultiplier = variantMultipliers[$('variantId').value] || state.currentMultiplier;
  localStorage.setItem('vc_test_multiplier', String(state.currentMultiplier));
  updateBillingDisplay();
});
document.querySelectorAll('.mode-pill').forEach((button) => {
  button.addEventListener('click', () => switchVariant(button.dataset.variant).catch((error) => log(error.message)));
});

$('chatForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const message = $('messageInput').value.trim();
  if (!message) return;
  $('messageInput').value = '';
  sendMessage(message).catch((error) => log(error.message));
});

$('characterAvatar').src = state.characterAvatar;
$('variantId').value = variantForMultiplier(state.currentMultiplier);
updateBillingDisplay();
bootstrapPageGreeting().catch((error) => log(error.message));
