# Grok Voice sessions

The Money Masteries Agent bubble (`assets/revamp/grok-voice-bubble.js`) talks to xAI directly over a
WebSocket. This module gives it the short-lived token it needs. The xAI key never leaves the server.

| Choice | Voice |
| --- | --- |
| Female (default) | `eve` |
| Male | `rex` |

## Setup

Set `XAI_API_KEY` on the server. Without it the endpoint answers 503 and the bubble keeps working as a text chat.
Wire up **one** of these.

**Express** (same origin as the site, or set `window.MM_GROK_VOICE_ENDPOINT` to the full URL):

```js
const { createExpressHandler } = require('./grok-voice');
app.post('/api/grok-voice/session', express.json({ limit: '2kb' }), createExpressHandler());
```

`nginx.conf` serves static files only, so `/api/` needs a proxy to the server that runs this.

**Firebase** (`firebase functions:secrets:set XAI_API_KEY`):

```js
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { createFirebaseCallable } = require('./grok-voice');
exports.createGrokVoiceSession = createFirebaseCallable({ onCall, HttpsError });
```

Then give the page a caller, next to the other callables in `index.html`:

```js
window.callCreateGrokVoiceSession = async (data) => (await httpsCallable(functionsClient, 'createGrokVoiceSession')(data)).data;
```

The bubble uses the callable when it exists, and the endpoint when it does not.

## Before going live

The bubble is on public pages, so anyone can ask for a session, and voice time is billed to your xAI account.
Put a rate limit per visitor in front of the endpoint (App Check for the callable), and set a spending limit at xAI.
A token lasts 5 minutes by default (1 to 10 allowed).

## Response

`{ clientSecret, expiresAt, model, wsUrl, voice, gender, lang, sessionConfig }`. `sessionConfig` is the `session`
object for `session.update`. Errors are `{ error }` with 400, 405, 502 or 503, and never include provider details.
