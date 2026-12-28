/* The Money Masteries Agent: one small bubble for typing or talking, on every page.
   Voice goes straight from the browser to Grok Voice with a short-lived token from our server
   (server/grok-voice). No key is ever in this file. The top half is plain functions that Node can test. */
(function (root, factory) {
  'use strict';
  const core = factory();
  if (typeof module === 'object' && module.exports) module.exports = core;
  else root.MMGrokVoiceBubble = { ...core, ...core.mount(root, root.document) };
})(typeof self !== 'undefined' ? self : this, () => {
  'use strict';

  const VOICES = { female: 'eve', male: 'rex' };
  const DEFAULT_GENDER = 'female';
  const STORAGE_KEY = 'mm_grok_voice_gender';
  const WS_URL = 'wss://api.x.ai/v1/realtime?model=grok-voice-latest';
  const SESSION_ENDPOINT = '/api/grok-voice/session';
  const RATE = 24000;
  const CHUNK_SECONDS = 0.1;
  const PLAYBACK_LEAD = 0.15;
  const CONNECT_TIMEOUT_MS = 15000;

  const COPY = {
    en: {
      launcher: 'Agent', title: 'AI Agent', female: 'Female', male: 'Male', voice: 'Agent voice', close: 'Close chat', log: 'Conversation',
      welcome: 'Hi! Ask me about Real Estate, Ecommerce, Trading or the Academy.',
      idle: 'Type or tap to speak…', connecting: 'Connecting…', listening: 'Listening…', thinking: 'Thinking…', speaking: 'Speaking…',
      talk: 'Talk to the agent', send: 'Send message', stop: 'End voice chat', message: 'Message the agent',
      micBlocked: 'I can’t reach your microphone. Allow it in your browser, or type your question.',
      voiceDown: 'Live voice isn’t available right now. You can still type your question.',
      dropped: 'The voice chat was disconnected. Tap the waveform to start again.',
      textDown: 'I couldn’t answer that just now. Please try again in a moment.',
    },
    es: {
      launcher: 'Agente', title: 'Agente IA', female: 'Mujer', male: 'Hombre', voice: 'Voz del agente', close: 'Cerrar chat', log: 'Conversación',
      welcome: '¡Hola! Pregúntame sobre Bienes Raíces, Comercio electrónico, Comercio bursátil o la Academia.',
      idle: 'Escribe o toca para hablar…', connecting: 'Conectando…', listening: 'Escuchando…', thinking: 'Pensando…', speaking: 'Hablando…',
      talk: 'Hablar con el agente', send: 'Enviar mensaje', stop: 'Terminar el chat de voz', message: 'Escribe al agente',
      micBlocked: 'No puedo usar tu micrófono. Permítelo en tu navegador o escribe tu pregunta.',
      voiceDown: 'La voz en vivo no está disponible en este momento. Puedes escribir tu pregunta.',
      dropped: 'El chat de voz se desconectó. Toca la onda para empezar de nuevo.',
      textDown: 'No pude responder en este momento. Inténtalo de nuevo en un momento.',
    },
  };

  /* Typed questions when no text agent is connected. The first match answers. */
  const ANSWERS = [
    [/real estate|\brei\b|land\b|parcel|propert|house|bienes ra[ií]ces|terreno|propiedad|casa\b/i, {
      en: 'REAL ESTATE MASTERY helps you research land, study a deal and prepare an investor package. Open AI Agents in the menu to see it.',
      es: 'REAL ESTATE MASTERY te ayuda a investigar terrenos, estudiar un negocio y preparar un paquete para inversionistas. Ábrelo en Agentes de IA, en el menú.' }],
    [/e-?commerce|store|shopify|product|margin|sell|tienda|producto|margen|vender|comercio/i, {
      en: 'Ecommerce Mastery helps you compare products, check your margin and plan content. Open AI Agents in the menu to see it.',
      es: 'Ecommerce Mastery te ayuda a comparar productos, revisar tu margen y planear contenido. Ábrelo en Agentes de IA, en el menú.' }],
    [/trad(e|ing)|\bbot\b|stock|futures|forex|crypto|acciones|futuros/i, {
      en: 'Trading Mastery walks you through setup, the trading bot and the trading desk. Trading can lose money, so start by learning how it works.',
      es: 'Trading Mastery te guía por la configuración, el bot de trading y la mesa de trading. El trading puede perder dinero, así que empieza por aprender cómo funciona.' }],
    [/price|pricing|cost|\bpay\b|plan\b|member|all-?access|precio|cuesta|pagar|membres[ií]a/i, {
      en: 'All-Access opens the tools in all three niches, and tool and AI usage is billed separately. Current prices are on the Pricing page.',
      es: 'All-Access abre las herramientas de los tres nichos, y el uso de herramientas y de IA se cobra aparte. Los precios actuales están en la página de Precios.' }],
    [/academy|course|lesson|learn|free\b|start|begin|academia|curso|lecci[oó]n|aprender|gratis|empezar/i, {
      en: 'The Academy is a good first step. Its lessons are on Skool at www.skool.com/moneymasteries, and the community and the Dr. Gainz AI Coach are free with an account.',
      es: 'La Academia es un buen primer paso. Sus lecciones están en Skool, en www.skool.com/moneymasteries, y la comunidad y el Coach de IA Dr. Gainz son gratis con una cuenta.' }],
  ];
  const FALLBACK = {
    en: 'I can help with Real Estate, Ecommerce, Trading, the Academy and All-Access. Which one are you curious about?',
    es: 'Puedo ayudarte con Bienes Raíces, Ecommerce, Trading, la Academia y All-Access. ¿Cuál te interesa?',
  };
  const TALK_HINT = { en: 'Tap the waveform to talk it through live.', es: 'Toca la onda para hablarlo en vivo.' };

  /* Same text as server/grok-voice/service.js. A test fails if they differ. */
  const INSTRUCTIONS = {
    en: `You are the Money Masteries Agent, the voice and text guide on moneymasteries.com.
Speak clear, friendly English, even if the person writes or speaks another language, unless they explicitly ask you to switch languages. Answer in one to three short sentences, then ask one useful question.

What you can explain:
- Real Estate: REAL ESTATE MASTERY helps people research land, study deals and prepare investor packages.
- Ecommerce: Ecommerce Mastery helps with products, margins and content.
- Trading: Trading Mastery covers setup, the trading bot and the trading desk.
- Academy: the lessons are on Skool at www.skool.com/moneymasteries. The community and the Dr. Gainz AI Coach are free with an account.
- All-Access: the monthly membership that opens the tools in all three niches. Tool and AI usage is billed separately.

Rules you follow:
- You never promise income or results. Results are not guaranteed, and trading can lose money.
- You do not give financial, legal or tax advice.
- You send people to the Pricing page for current prices.
- You never ask for passwords, card numbers or API keys.
- You cannot see accounts or change anything on the site from this chat.
- When you do not know something, you say so and share drgainz@moneymasteries.com.`,
    es: `Eres el Agente de Money Masteries, la guía por voz y texto de moneymasteries.com.
Habla y responde SOLO en español latinoamericano natural, con un tono claro y amable, aunque la persona escriba o hable en otro idioma, a menos que te pida expresamente cambiar de idioma. Si la conversación venía en otro idioma, sigue en español desde ahora. Responde en una a tres frases cortas y luego haz una pregunta útil.

Lo que puedes explicar:
- Bienes Raíces: REAL ESTATE MASTERY ayuda a investigar terrenos, estudiar negocios y preparar paquetes para inversionistas.
- Ecommerce: Ecommerce Mastery ayuda con productos, márgenes y contenido.
- Trading: Trading Mastery cubre la configuración, el bot de trading y la mesa de trading.
- Academia: las lecciones están en Skool, en www.skool.com/moneymasteries. La comunidad y el Coach de IA Dr. Gainz son gratis con una cuenta.
- All-Access: la membresía mensual que abre las herramientas de los tres nichos. El uso de herramientas y de IA se cobra aparte.

Reglas que sigues:
- Nunca prometes ingresos ni resultados. Los resultados no están garantizados y el trading puede perder dinero.
- No das asesoría financiera, legal ni fiscal.
- Envías a las personas a la página de Precios para ver los precios actuales.
- Nunca pides contraseñas, números de tarjeta ni claves de API.
- No puedes ver cuentas ni cambiar nada en el sitio desde este chat.
- Cuando no sabes algo, lo dices y compartes drgainz@moneymasteries.com.`,
  };

  const normalizeLang = (lang) => (String(lang ?? '').trim().toLowerCase().startsWith('es') ? 'es' : 'en');

  /* Bias speech recognition toward the site language. xAI wants a regional code for Spanish. */
  const LANGUAGE_HINT = { en: 'en-US', es: 'es-MX' };
  /* Spoken once, word for word, when a live voice chat connects (xAI force_message). */
  const GREETING = {
    en: "Hi! I'm the Money Masteries Agent. I can guide you through Real Estate, Ecommerce, Trading or the Academy. What would you like to set up first?",
    es: '¡Hola! Soy el Agente de Money Masteries. Puedo guiarte en Bienes Raíces, Ecommerce, Trading o la Academia. ¿Qué te gustaría configurar primero?',
  };
  const greetingFor = (lang) => GREETING[normalizeLang(lang)];
  const forceMessage = (text) => ({ type: 'conversation.item.create', item: { type: 'force_message', role: 'assistant', interruptible: true, content: [{ type: 'output_text', text }] } });
  const greetingMessage = (lang) => forceMessage(greetingFor(lang));
  /* Said word for word right after the language changes during a live voice chat, so the switch is heard at once. */
  const SWITCHED = { en: "Okay, I'll continue in English.", es: 'Listo, ahora seguimos en español.' };
  const switchedMessage = (lang) => forceMessage(SWITCHED[normalizeLang(lang)]);
  const normalizeGender = (value) => (Object.hasOwn(VOICES, value) ? value : DEFAULT_GENDER);
  const voiceFor = (gender) => VOICES[normalizeGender(gender)];

  function buildSessionUpdate({ gender, lang } = {}) {
    return {
      type: 'session.update',
      session: {
        voice: voiceFor(gender),
        instructions: INSTRUCTIONS[normalizeLang(lang)],
        turn_detection: { type: 'server_vad' },
        audio: {
          input: { format: { type: 'audio/pcm', rate: RATE }, transcription: { model: 'grok-transcribe', language_hint: LANGUAGE_HINT[normalizeLang(lang)] } },
          output: { format: { type: 'audio/pcm', rate: RATE } },
        },
      },
    };
  }

  const textMessage = (text) => ({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] } });

  /* The one composer button. Text always wins, so a typed message can be sent during a voice chat. */
  const composerMode = ({ text = '', status = 'idle' } = {}) => (String(text).trim() ? 'send' : status === 'idle' ? 'voice' : 'live');

  function localReply(text, lang) {
    const code = normalizeLang(lang);
    const answer = ANSWERS.find(([pattern]) => pattern.test(text))?.[1] || FALLBACK;
    return `${answer[code]} ${TALK_HINT[code]}`;
  }

  /* Averages when there are more input samples than output samples, interpolates when there are fewer. */
  function resample(input, from, to = RATE) {
    if (from === to || !input.length) return input;
    const ratio = from / to, output = new Float32Array(Math.round(input.length / ratio));
    for (let i = 0; i < output.length; i++) {
      const at = i * ratio;
      if (ratio > 1) {
        const start = Math.floor(at), end = Math.min(input.length, Math.max(start + 1, Math.floor(at + ratio)));
        let sum = 0;
        for (let j = start; j < end; j++) sum += input[j];
        output[i] = sum / (end - start);
      } else {
        const left = Math.min(Math.floor(at), input.length - 1), right = Math.min(left + 1, input.length - 1);
        output[i] = input[left] + (input[right] - input[left]) * (at - left);
      }
    }
    return output;
  }

  /* Float samples to little-endian 16-bit PCM in base64, and back. */
  function encodePcm16(samples) {
    const bytes = new Uint8Array(samples.length * 2), view = new DataView(bytes.buffer);
    for (let i = 0; i < samples.length; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(i * 2, Math.round(s < 0 ? s * 0x8000 : s * 0x7fff), true);
    }
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(binary);
  }
  function decodePcm16(base64) {
    const binary = atob(base64), samples = new Float32Array(binary.length >> 1);
    for (let i = 0; i < samples.length; i++) {
      const value = binary.charCodeAt(i * 2) | (binary.charCodeAt(i * 2 + 1) << 8);
      samples[i] = (value >= 0x8000 ? value - 0x10000 : value) / 0x8000;
    }
    return samples;
  }

  /* ── In the browser ───────────────────────────────────────────────────── */
  const WAVE = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 8.5v3M6.25 5.5v9M10 2.5v15M13.75 5.5v9M17.5 8.5v3"/></svg>';
  const ARROW = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 16.5v-13M4.5 9 10 3.5 15.5 9"/></svg>';
  const BARS = '<span class="gvb-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
  /* Radians per second for the live bars. */
  const SPEED = { connecting: 2.4, thinking: 2.4, listening: 4, speaking: 11 };

  /* Collects microphone samples and posts them in ~100 ms pieces. */
  const WORKLET = `registerProcessor('mm-mic', class extends AudioWorkletProcessor {
    constructor() { super(); this.size = Math.round(sampleRate * ${CHUNK_SECONDS}); this.buffer = new Float32Array(this.size); this.used = 0; }
    process(inputs) {
      const input = inputs[0][0];
      if (input) for (let i = 0; i < input.length; i++) {
        this.buffer[this.used++] = input[i];
        if (this.used === this.size) { this.port.postMessage(this.buffer); this.buffer = new Float32Array(this.size); this.used = 0; }
      }
      return true;
    }
  });`;

  function mount(window, document) {
    let lang = normalizeLang(document.cookie.match(/(?:^|;\s*)mmlang=([a-z]{2})/)?.[1]);
    let gender = DEFAULT_GENDER;
    try { gender = normalizeGender(window.localStorage.getItem(STORAGE_KEY)); } catch { /* storage is off */ }
    let status = 'idle', call = null, mode = '';
    const copy = () => COPY[lang];

    const box = document.createElement('div');
    box.className = 'gvb notranslate';
    box.id = 'mmAgentBubble';
    box.innerHTML = `<section class="gvb-panel" id="mmAgentPanel" role="dialog" hidden>
<header class="gvb-head"><i class="gvb-dot" aria-hidden="true"></i><b class="gvb-title notranslate"></b>
<div class="gvb-voice" role="group"><button type="button" class="notranslate" data-voice-gender="female"></button><button type="button" class="notranslate" data-voice-gender="male"></button></div>
<button type="button" class="gvb-close notranslate">×</button></header>
<div class="gvb-log" role="log" aria-live="polite" tabindex="0"><div class="gvb-row gvb-agent" data-welcome><div class="gvb-text notranslate"></div></div></div>
<form class="gvb-form"><input class="gvb-input" type="text" maxlength="1000" autocomplete="off" enterkeyhint="send"><button type="submit" class="gvb-go"></button></form>
<p class="gvb-status sr-only notranslate" role="status"></p>
</section>
<button type="button" class="gvb-launch" aria-expanded="false" aria-controls="mmAgentPanel">${WAVE}<span class="notranslate"></span></button>`;
    const $ = (selector) => box.querySelector(selector);
    const panel = $('.gvb-panel'), launcher = $('.gvb-launch'), log = $('.gvb-log'), input = $('.gvb-input'), go = $('.gvb-go');
    const voiceButtons = [...box.querySelectorAll('[data-voice-gender]')];

    /* ── Transcript ── */
    function addRow(who, text = '') {
      const row = document.createElement('div');
      row.className = `gvb-row gvb-${who}`;
      row.innerHTML = '<div class="gvb-text notranslate"></div>';
      log.append(row);
      setText(row, text);
      return row;
    }
    function setText(row, text) {
      const follow = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
      row.classList.toggle('is-waiting', !text);
      row.firstElementChild.textContent = text || '…';
      if (follow || row === log.lastElementChild) log.scrollTop = log.scrollHeight;
    }
    function clear() { log.querySelectorAll('.gvb-row:not([data-welcome])').forEach((row) => row.remove()); }

    /* ── Labels, button and status ── */
    function renderComposer() {
      const next = composerMode({ text: input.value, status });
      if (next !== mode) { mode = next; go.innerHTML = { send: ARROW, live: BARS, voice: WAVE }[mode]; go.dataset.mode = mode; }
      go.setAttribute('aria-label', { send: copy().send, live: copy().stop, voice: copy().talk }[mode]);
      box.dataset.status = status;
      input.placeholder = copy()[status];
      animate();
    }
    function setStatus(next) {
      if (next === status) return;
      status = next;
      $('.gvb-status').textContent = status === 'idle' ? '' : copy()[status];
      renderComposer();
    }
    function renderLabels() {
      const c = copy();
      box.lang = lang;
      $('.gvb-title').textContent = c.title;
      launcher.lastElementChild.textContent = c.launcher;
      panel.setAttribute('aria-label', c.title);
      $('.gvb-voice').setAttribute('aria-label', c.voice);
      $('.gvb-close').setAttribute('aria-label', c.close);
      log.setAttribute('aria-label', c.log);
      input.setAttribute('aria-label', c.message);
      $('[data-welcome] .gvb-text').textContent = c.welcome;
      for (const button of voiceButtons) {
        button.textContent = c[button.dataset.voiceGender];
        button.setAttribute('aria-pressed', String(button.dataset.voiceGender === gender));
      }
      if (status !== 'idle') $('.gvb-status').textContent = c[status];
      renderComposer();
    }

    /* One phase drives all four bars, so a change of speed never makes them jump. */
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, phase = 0, last = 0;
    function animate() {
      const moving = mode === 'live' && !calm.matches;
      if (moving && !frame) { last = 0; frame = window.requestAnimationFrame(tick); }
      if (!moving && frame) { window.cancelAnimationFrame(frame); frame = 0; }
    }
    function tick(now) {
      if (last) phase += Math.min(0.1, (now - last) / 1000) * (SPEED[status] || 0);
      last = now;
      go.querySelectorAll('.gvb-bars i').forEach((bar, i) => { bar.style.transform = `scaleY(${(0.7 + 0.3 * Math.sin(phase - i * 1.1)).toFixed(3)})`; });
      frame = window.requestAnimationFrame(tick);
    }

    /* ── Open and close ── */
    const isOpen = () => !panel.hidden;
    function toggle(force) {
      const open = typeof force === 'boolean' ? force : !isOpen();
      if (open === isOpen()) return;
      const hadFocus = panel.contains(document.activeElement);
      panel.hidden = !open;
      launcher.setAttribute('aria-expanded', String(open));
      box.classList.toggle('is-open', open);
      if (open) {
        notify(false);
        log.scrollTop = log.scrollHeight;
        // On a phone this would cover the panel with the keyboard.
        if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) input.focus({ preventScroll: true });
        document.dispatchEvent(new CustomEvent('mm:agent-open'));
      } else {
        stopVoice(); // The microphone never stays on behind a closed panel.
        if (hadFocus) launcher.focus({ preventScroll: true });
      }
    }
    /* A dot on the launcher when the workspace has something to say. */
    function notify(on) { launcher.toggleAttribute('data-note', Boolean(on) && !isOpen()); }

    /* ── Typed messages ── */
    async function sendText(value) {
      const text = String(value ?? '').trim();
      if (!text) return;
      addRow('user', text);
      if (call) { call.say(text); return; }
      const row = addRow('agent');
      const asked = lang, agent = window.mmAgentTextReply || window.callAskGenie;
      try {
        const answer = typeof agent === 'function' ? await agent(text, { lang: asked }) : null;
        setText(row, (typeof answer === 'string' ? answer : answer?.reply) || localReply(text, asked));
      } catch (error) {
        console.warn('[agent] text reply failed', error);
        setText(row, copy().textDown);
      }
    }

    /* ── Live voice ── */
    async function fetchSession(body) {
      if (typeof window.callCreateGrokVoiceSession === 'function') return window.callCreateGrokVoiceSession(body);
      const response = await window.fetch(window.MM_GROK_VOICE_ENDPOINT || SESSION_ENDPOINT, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error(`voice session: ${response.status}`);
      return response.json();
    }

    function startVoice() {
      if (call) return;
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext || !window.WebSocket || !window.navigator.mediaDevices?.getUserMedia) { addRow('agent', copy().voiceDown); return; }
      call = createCall(AudioContext);
      setStatus('connecting');
    }
    function stopVoice(problem) {
      const ending = call;
      if (!ending) return;
      call = null;
      ending.close();
      setStatus('idle');
      if (problem) addRow('agent', copy()[problem]);
    }

    /* One voice chat: one audio context, one microphone, one socket. Must be called inside the click. */
    function createCall(AudioContext) {
      let context, stream, mic, socket, over = false;
      const waiting = [];        // Sent in order once the socket opens.
      const userRows = new Map(); // item_id -> row
      const playing = new Set();
      let playAt = 0, agentRow = null, agentText = '';
      let responding = false, responseId = null, dropped = null, dropping = false;
      const me = { say, send, close };
      const end = (problem) => { if (call === me) stopVoice(problem); };

      const newContext = () => { try { return new AudioContext({ sampleRate: RATE }); } catch { return new AudioContext(); } };
      context = newContext();
      context.resume?.().catch?.(() => {});
      const timer = window.setTimeout(() => { if (status === 'connecting') end('voiceDown'); }, CONNECT_TIMEOUT_MS);

      function send(event) {
        if (socket?.readyState === 1) socket.send(JSON.stringify(event));
        else if (!over) waiting.push(event);
      }
      const ready = () => { if (!over && mic && socket?.readyState === 1 && status === 'connecting') { window.clearTimeout(timer); setStatus('listening'); } };

      /* Microphone */
      const hear = (samples) => { if (!over) send({ type: 'input_audio_buffer.append', audio: encodePcm16(resample(samples, context.sampleRate)) }); };
      async function listen() {
        try {
          stream = await window.navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        } catch { end('micBlocked'); return; }
        if (over) { stream.getTracks().forEach((track) => track.stop()); return; }
        let source;
        try { source = context.createMediaStreamSource(stream); } catch {
          // Some browsers refuse a microphone whose rate differs from the context. Use the device rate and resample.
          context.close().catch(() => {});
          context = new AudioContext();
          playAt = 0;
          source = context.createMediaStreamSource(stream);
        }
        const node = await capture();
        if (over) return;
        source.connect(node);
        node.connect(context.destination); // Silent. Browsers only run nodes that lead somewhere.
        mic = node;
        ready();
      }
      async function capture() {
        if (context.audioWorklet && window.AudioWorkletNode) {
          const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
          try {
            await context.audioWorklet.addModule(url);
            const node = new window.AudioWorkletNode(context, 'mm-mic', { channelCount: 1, channelCountMode: 'explicit' });
            node.port.onmessage = (event) => hear(event.data);
            return node;
          } catch (error) { console.warn('[agent] using the older audio capture', error); } finally { URL.revokeObjectURL(url); }
        }
        const node = context.createScriptProcessor(2048, 1, 1);
        node.onaudioprocess = (event) => hear(new Float32Array(event.inputBuffer.getChannelData(0)));
        return node;
      }

      /* Socket */
      async function connect() {
        const reply = await fetchSession({ voice: voiceFor(gender), gender, lang });
        const session = reply?.data || reply;
        if (over) return;
        if (!session?.clientSecret) throw new Error('voice session: no token');
        socket = new window.WebSocket(session.wsUrl || WS_URL, ['xai-client-secret.' + session.clientSecret]);
        socket.onopen = () => {
          if (over) return;
          // Built now, not at the click, so a choice made while connecting counts.
          socket.send(JSON.stringify(buildSessionUpdate({ gender, lang })));
          // The agent greets in the language the site is set to right now.
          socket.send(JSON.stringify(greetingMessage(lang)));
          waiting.splice(0).forEach(send);
          ready();
        };
        socket.onmessage = (event) => {
          if (over || typeof event.data !== 'string') return;
          let data;
          try { data = JSON.parse(event.data); } catch { return; }
          receive(data);
        };
        socket.onclose = () => end(status === 'connecting' ? 'voiceDown' : 'dropped');
      }

      /* Playback: pieces are placed end to end on the audio clock. */
      function play(samples) {
        if (!samples.length) return;
        const buffer = context.createBuffer(1, samples.length, RATE);
        buffer.getChannelData(0).set(samples);
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(context.destination);
        if (playAt < context.currentTime) playAt = context.currentTime + PLAYBACK_LEAD;
        source.start(playAt);
        playAt += buffer.duration;
        playing.add(source);
        source.onended = () => { playing.delete(source); settle(); };
        setStatus('speaking');
      }
      function hush() {
        for (const source of playing) { source.onended = null; try { source.stop(); } catch { /* not started */ } }
        playing.clear();
        playAt = 0;
      }
      /* Back to listening once the reply is complete and has been heard. */
      const settle = () => { if (!over && !responding && !playing.size && status === 'speaking') setStatus('listening'); };

      /* Stops the reply in progress. What is left of it may still arrive, and is ignored. */
      function interrupt() {
        hush();
        if (responding) { dropping = true; dropped = responseId; responding = false; }
        agentRow = null;
      }
      const stale = (event) => {
        const id = event.response_id || event.response?.id;
        return id && dropped ? id === dropped : dropping;
      };
      function userRow(id) {
        if (!userRows.has(id)) userRows.set(id, addRow('user'));
        return userRows.get(id);
      }

      function receive(event) {
        switch (event.type) {
          case 'input_audio_buffer.speech_started': interrupt(); setStatus('listening'); break;
          case 'input_audio_buffer.committed': userRow(event.item_id); dropping = false; setStatus('thinking'); break;
          case 'conversation.item.input_audio_transcription.updated':
          case 'conversation.item.input_audio_transcription.completed':
            // Each update holds the whole transcript so far.
            if (event.transcript) setText(userRow(event.item_id), event.transcript.trim());
            break;
          case 'response.created': responding = true; responseId = event.response?.id || null; dropping = false; agentRow = null; break;
          case 'response.output_audio_transcript.delta':
            if (stale(event) || !event.delta) break;
            if (!agentRow) { agentRow = addRow('agent'); agentText = ''; }
            agentText += event.delta;
            setText(agentRow, agentText);
            break;
          case 'response.output_audio_transcript.done':
            if (stale(event)) break;
            if (event.transcript) { agentRow ||= addRow('agent'); setText(agentRow, event.transcript); }
            agentRow = null;
            break;
          case 'response.output_audio.delta':
          case 'response.audio.delta':
            if (stale(event) || !event.delta) break;
            responding = true;
            play(decodePcm16(event.delta));
            break;
          case 'response.done':
            if (stale(event)) break;
            responding = false;
            agentRow = null;
            if (status === 'thinking' && !playing.size) setStatus('listening');
            settle();
            break;
          case 'error':
            console.warn('[agent] voice error', event.error?.code || event.error?.type || '');
            if (status === 'thinking' && !responding) setStatus('listening');
            break;
        }
      }

      function say(text) {
        if (responding) send({ type: 'response.cancel' });
        interrupt();
        send(textMessage(text));
        send({ type: 'response.create' });
        if (status !== 'connecting') setStatus('thinking');
      }
      function close() {
        over = true;
        window.clearTimeout(timer);
        waiting.length = 0;
        hush();
        if (mic) { if (mic.port) mic.port.onmessage = null; else mic.onaudioprocess = null; mic.disconnect(); }
        stream?.getTracks().forEach((track) => track.stop());
        if (socket) { socket.onclose = null; socket.close(); }
        context.close().catch(() => {});
        for (const row of userRows.values()) if (row.classList.contains('is-waiting')) row.remove();
      }

      const failed = (error) => { console.warn('[agent] voice did not start', error); end('voiceDown'); };
      connect().catch(failed);
      listen().catch(failed);
      return me;
    }

    /* ── Choices that can change during a call ── */
    const updateCall = () => { if (call && status !== 'connecting') call.send(buildSessionUpdate({ gender, lang })); };
    function setGender(next) {
      if (!Object.hasOwn(VOICES, next) || next === gender) return;
      gender = next;
      try { window.localStorage.setItem(STORAGE_KEY, gender); } catch { /* storage is off */ }
      renderLabels();
      updateCall();
    }
    function setLang(next) {
      const code = normalizeLang(next);
      if (code === lang) return; // The homepage announces each change twice.
      lang = code;
      renderLabels();
      if (!call) return;
      // Mid-call: new instructions and transcription hint now, then say the greeting in the new language.
      // While still connecting, the socket sends both when it opens, in the language chosen by then.
      if (status !== 'connecting') {
        call.send(buildSessionUpdate({ gender, lang }));
        call.send(switchedMessage(lang));
      }
    }

    launcher.addEventListener('click', () => toggle());
    $('.gvb-close').addEventListener('click', () => toggle(false));
    voiceButtons.forEach((button) => button.addEventListener('click', () => setGender(button.dataset.voiceGender)));
    input.addEventListener('input', renderComposer);
    go.addEventListener('click', (event) => {
      if (mode === 'send') return; // The form sends it.
      event.preventDefault();
      if (mode === 'live') stopVoice(); else startVoice();
    });
    $('.gvb-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const text = input.value;
      if (!text.trim()) return;
      input.value = '';
      renderComposer();
      sendText(text);
    });
    box.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !isOpen()) return;
      event.preventDefault();
      event.stopPropagation();
      toggle(false);
    });
    for (const name of ['rv:lang', 'mm:langchange']) document.addEventListener(name, (event) => setLang(event.detail?.lang));
    calm.addEventListener('change', () => { go.querySelectorAll('.gvb-bars i').forEach((bar) => { bar.style.transform = ''; }); animate(); });
    window.addEventListener('pagehide', () => stopVoice());

    /* Keeps the panel above an on-screen keyboard. */
    const view = window.visualViewport;
    const fit = () => {
      const covered = Math.max(0, window.innerHeight - view.height - view.offsetTop), keyboard = covered > 120;
      box.classList.toggle('has-keyboard', keyboard);
      box.style.setProperty('--gvb-lift', keyboard ? `${covered}px` : '0px');
      box.style.setProperty('--gvb-view', `${view.height}px`);
    };
    if (view) { view.addEventListener('resize', fit); view.addEventListener('scroll', fit); }

    renderLabels();
    document.body.append(box);

    return {
      toggle, open: () => toggle(true), close: () => toggle(false), isOpen,
      startVoice, stopVoice: () => stopVoice(), sendText, addRow, clear, notify, setGender, setLang,
      getState: () => ({ open: isOpen(), status, mode, gender, voice: voiceFor(gender), lang }),
    };
  }

  return {
    VOICES, DEFAULT_GENDER, STORAGE_KEY, WS_URL, RATE, COPY, INSTRUCTIONS, GREETING, SWITCHED, LANGUAGE_HINT, greetingFor, greetingMessage, switchedMessage,
    normalizeLang, normalizeGender, voiceFor, buildSessionUpdate, textMessage, composerMode, localReply, resample, encodePcm16, decodePcm16, mount,
  };
});
