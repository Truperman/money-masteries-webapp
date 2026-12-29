/* Spanish voice: the live Grok voice guide speaks Spanish when the site is set to Español, and switches mid-call. */
const test = require('node:test');
const assert = require('node:assert/strict');
const bubble = require('../assets/revamp/grok-voice-bubble.js');
const server = require('../server/grok-voice');

test('Spanish mode tells the voice to speak and answer only in natural Latin American Spanish', () => {
  for (const api of [bubble.buildSessionUpdate, server.buildSessionUpdate]) {
    for (const lang of ['es', 'es-MX', 'ES']) {
      const { session } = api({ gender: 'female', lang });
      assert.match(session.instructions, /^Eres el Agente de Money Masteries/);
      assert.match(session.instructions, /SOLO en español latinoamericano natural/);
      assert.equal(session.audio.input.transcription.language_hint, 'es-MX');
    }
    const en = api({ gender: 'male', lang: 'en' }).session;
    assert.match(en.instructions, /^You are the Money Masteries Agent/);
    assert.equal(en.audio.input.transcription.language_hint, 'en-US');
    assert.equal(api({ lang: 'pt' }).session.instructions, api({ lang: 'en' }).session.instructions);
  }
  for (const lang of ['en', 'es']) for (const gender of ['female', 'male']) assert.deepEqual(bubble.buildSessionUpdate({ gender, lang }), server.buildSessionUpdate({ gender, lang }));
});

test('the spoken greeting follows the site language', () => {
  const es = bubble.greetingMessage('es');
  assert.equal(es.type, 'conversation.item.create');
  assert.equal(es.item.type, 'force_message');
  assert.equal(es.item.role, 'assistant');
  assert.match(es.item.content[0].text, /^¡Hola! Soy el Agente de Money Masteries/);
  assert.match(bubble.greetingMessage('en').item.content[0].text, /^Hi! I'm the Money Masteries Agent/);
  assert.equal(bubble.greetingFor('pt'), bubble.greetingFor('en'));
  assert.match(bubble.switchedMessage('es').item.content[0].text, /español/);
  assert.match(bubble.switchedMessage('en').item.content[0].text, /English/);
});

test('the bubble greets on connect and updates the session plus speaks the switch when the language changes mid-call', () => {
  const fs = require('node:fs');
  const source = fs.readFileSync(require('node:path').join(__dirname, '../assets/revamp/grok-voice-bubble.js'), 'utf8');
  assert.match(source, /socket\.send\(JSON\.stringify\(buildSessionUpdate\(\{ gender, lang(?:, step: stepPayload\(step, lang\))? \}\)\)\);\s*(\/\/[^\n]*\n\s*)*socket\.send\(JSON\.stringify\(greetingMessage\(lang\)\)\);/);
  const setLang = source.slice(source.indexOf('function setLang(next)'), source.indexOf('launcher.addEventListener'));
  assert.match(setLang, /call\.send\(buildSessionUpdate\(\{ gender, lang(?:, step: stepPayload\(step, lang\))? \}\)\);\s*call\.send\(switchedMessage\(lang\)\);/);
});

test('typed chat replies on the app follow the site language', () => {
  const fs = require('node:fs');
  const html = fs.readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
  assert.match(html, /LANGUAGE: the member has the site set to ' \+ langName \+ '[^\n]*Respond ONLY in ' \+ langName/);
});

test('in both languages the voice explains price as $17/month plus actual usage billed monthly, $30 minimum, cancel anytime', () => {
  for (const api of [bubble.buildSessionUpdate, server.buildSessionUpdate]) {
    const es = api({ lang: 'es' }).session.instructions, en = api({ lang: 'en' }).session.instructions;
    assert.match(es, /\$17 al mes \+ uso — acceso completo a todo\. Cancela cuando quieras\./);
    assert.match(es, /se cobra cada mes a la tarjeta guardada según el uso real, con un mínimo de uso de \$30 al mes/);
    assert.match(en, /\$17\/month \+ usage — full access to everything\. Cancel anytime\./);
    assert.match(en, /billed monthly at actual use to the saved card, with a \$30 monthly usage minimum/);
    for (const text of [es, en]) assert.doesNotMatch(text, /auto-?reload|prepaid|recarga autom|crédito (de uso )?prepagado|un solo pago|pago único|one[- ]time/i);
  }
  assert.match(bubble.localReply('¿Cuánto cuesta?', 'es'), /mínimo de uso de \$30 al mes/);
  assert.match(bubble.localReply('How much does it cost?', 'en'), /\$30 monthly usage minimum/);
});
