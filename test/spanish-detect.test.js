const test = require('node:test');
const assert = require('node:assert');
const { englishWords, isOnlyBrand, analyzeAudit } = require('./spanish-detect.cjs');

test('flags whole English strings', () => {
  for (const s of ['Day Trading', 'Copy trading', 'Creative Studio', 'Business Automation', 'Ecommerce', 'Wholesaling',
    'Evaluate a deal', 'active', 'Skip to content', 'Start learning free']) {
    assert.ok(englishWords(s).length, s);
  }
});

test('flags English inside partly translated strings', () => {
  assert.deepStrictEqual(englishWords('Nuestra meta es llegar a $10,000,000 con copy trading y bots'), ['copy', 'trading']);
  assert.ok(englishWords('Número de miembro · loading…').includes('loading'));
});

test('allows Spanish, shared words, brands, names, tickers, emails and URLs', () => {
  for (const s of ['Empieza gratis', 'Plan', 'No', 'Legal', 'Total', 'Marketing digital', 'Audio', 'Software',
    'Únete a Money Masteries y Trading Mastery', 'Conecta Tradovate, NinjaTrader o Kraken', 'Dr. Gain$ te guía',
    'Escríbenos por WhatsApp, Telegram o Discord', '+12 BTC', '−1.00 NQ', 'member@example.test', 'https://example.com/x',
    'Andre Silva', 'English', 'Español', 'All-Access', 'REAL ESTATE MASTERY', 'PayPal Business Loan', 'Cuenta demo, dinero real']) {
    assert.deepStrictEqual(englishWords(s), [], s);
  }
});

test('split brand names are allowed only together', () => {
  assert.ok(isOnlyBrand('Money Masteries'));
  assert.ok(isOnlyBrand('Trading Mastery'));
  assert.ok(!isOnlyBrand('Trading'));
  const found = analyzeAudit({ 'desktop /': { lang: 'es', es: ['Money', 'Masteries', 'Trading', 'Mastery', 'Day Trading'] } });
  assert.deepStrictEqual(found.map((f) => f.text), ['Day Trading']);
});
