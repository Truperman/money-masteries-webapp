/* Finds leftover English in text shown on the Spanish site.
   Used by test/spanish-coverage.cjs (live browser check) and on saved audit JSON:
     node test/spanish-detect.cjs audit.json            -> lists offending strings, exit 1 if any
   A string is flagged when, after removing brand/partner names, URLs, emails and tickers,
   it still contains an English-only word (word list) or an English-shaped word (-ing, -tion, th, w, k...). */

/* Brand, partner and other proper names that stay as they are in Spanish. Keep this short. */
const BRANDS = [
  'Money Masteries', 'Trading Mastery', 'Ecommerce Mastery', 'Real Estate Mastery', 'All-Access', 'All Access',
  'Skool', 'Dr. Gainz', 'Dr. Gain$', 'GAIN$', 'Genio', 'ProsHub', 'Shopify', 'Tradovate', 'NinjaTrader', 'Kraken',
  'Interactive Brokers', 'Tradeify', 'Discord', 'Telegram', 'WhatsApp', 'Stripe', 'TradingView', 'Grok',
  // other third-party products and services that appear on the site
  'Amazon', 'Affirm', 'Klarna', 'PayPal', 'Google', 'Apple Pay', 'Google Pay', 'Facebook', 'Instagram', 'TikTok',
  'YouTube', 'LinkedIn', 'Firebase', 'Etsy', 'eBay', 'Coinbase', 'Binance', 'Robinhood', 'Webull', 'Apex Trader Funding',
  'Topstep', 'MetaTrader', 'Bizee', 'BizBuzz', 'Walmart Marketplace', 'Walmart', 'Twitter', 'Tradeify Lightning', 'TikTok Shop', 'State Farm Business', 'State Farm', 'Travis County Clerk', 'Wells Fargo', 'Bank of America', 'GreenSky', 'Hearth',
  'Shophand', 'Wish', 'EmpowHer', 'Weber State', 'Salt Lake City', 'NSF', 'Summit Peak Ventures', 'Northwest Registered Agent', 'Travis County', 'Awesome Foundation', 'Visa', 'Mastercard', 'Zillow', 'Canva', 'ChatGPT', 'OpenAI',
];
/* Official names of third-party financial products, grant programs and companies. */
BRANDS.push(
  "Chase Business Checking",
  "Chase Business Credit Card",
  "Chase for Business",
  "PayPal Business",
  "PayPal Working Capital",
  "PayPal Checkout",
  "Ramp Corporate Card",
  "Brex Card",
  "Discover Personal Loans",
  "SoFi Personal Loan",
  "Verizon Small Business Digital Ready",
  "Business Freedom Grant by Darcy’s Business",
  "Shophand Small Business Boost",
  "Bizee Fresh Start",
  "Wish Local Empowerment",
  "Weber State Wildcat MicroFUND",
  "University of Utah Get Seeded",
  "NSF America’s Seed Fund Phase I",
  "Provo Commercial Facade Improvement",
  "Salt Lake City Neighborhood Business Improvement Program",
  "Utah Rural Employment Development Incentive",
  "NIH Parent SBIR and STTR",
  "Take Profit Trader",
  "MyFundedFutures",
  "CME Micro Futures",
  "Flow Compass",
);
/* Sample people/places used in demo data. */
const NAMES = ['Sample Member', 'Andre Silva', 'Maya Chen', 'Jordan Smith', 'Nova', 'Main St'];
/* Language-switch labels. */
const LANG_LABELS = /^(English|Español|Português|EN|ES|PT)$/;

/* Words that are English-only in normal UI copy. Words that are the same in Spanish
   (plan, no, legal, total, marketing, digital, audio, software, video, chat, email, online, web...) are NOT here. */
const EN_WORDS = new Set((`
spot forex the and your you yours with for to of is are was were be been this that these those from our we it its on in at by or
can will would should could have  had not all get got start started free join learn open back next step steps choose
see how what when where which who why make build more new sign log login logout account please here now only every each
save add search send share download upload view edit delete close loading month monthly weekly daily today yesterday
tomorrow home help settings show hide read watch try buy sell find create update submit cancel continue  yes off
none about after before into out up down my  if then than there they them their do does don't just also any some other
first last best top live ready active inactive pending paid payment payments members member users user business money
 store shop products product market markets trade trades trading profit loss risk price prices balance details
overview dashboard welcome hello hi thanks thank need want  using used work works working go let's let click tap
select enter name password phone address city state country  time day days week weeks months year years hours
minutes ago copy copied invite refer referral referrals earn earnings reward rewards level points team leader rank
course courses lesson lessons play pause stop listen speak voice ask answer question questions message messages clear
reset remove apply filter sort available unavailable coming soon enabled disabled success failed retry connect
connected disconnect skip content agents agent pricing community academy chapters chapter deal deals evaluate creative
studio automation wholesaling seller sellers buyer buyers cash land investor package packages setup bot desk numbers
really why works going small steady funding firm contract close assign list your strategy management journal pullback
support resistance volume charts indicators broker accounts learning look inside card coach answers spanish english
portuguese short lessons nothing everything something someone anyone goal goals plans pick picked easy fast quick
launch launched growth grow income review reviews approve approved draft page pages task tasks project projects
leads lead calculator offer offers property properties house houses home rent rental owner owners repair repairs
financing loan loans grant grants credit score report reports building built tools tool guide guides training
step-by-step sample demo test estate ecommerce copy-trading signals signal alert alerts order orders position
positions entry exit stop-loss win wins winning loss losses lost week's month's year's per out of upgrade unlock
unlocked locked included includes include feature features benefit benefits members-only exclusive access full
my status complete completed incomplete progress total-time minute hour second seconds yes cancelled canceled
`).split(/\s+/).filter(Boolean));
/* Words that look English by shape but are Spanish/shared, or are allowed tech words. */
const SHARED = new Set(`plan no legal total marketing digital audio software video videos chat email online web app apps
link links blog post bot bots ok wifi hashtag hashtags podcast stock stocks trader traders broker brokers premium
standard pro club crm seo kpi kpis pdf ia ai id api faq ceo url sms emoji emojis web3 nft nfts crypto bitcoin
ethereum futuros dashboard? lol kit look? dropshipping influencer influencers startup startups freelance demo real
`.split(/\s+/).filter(Boolean));

const URL_RE = /\bhttps?:\/\/\S+|\bwww\.\S+|\b[\w.+-]+@[\w-]+\.[\w.]+|\b(?:[\w-]+\.)+(?:com|net|org|io|app|test|ai)\b/gi;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\$]/g, '\\$&');
const BRAND_RE = new RegExp('(' + [...BRANDS, ...NAMES].sort((a, b) => b.length - a.length).map(esc).join('|') + ')(?![\\w$])', 'gi');
const SPANISH_CHARS = /[áéíóúñü¿¡]/i;

/* English-shaped words: suffixes and letter clusters that Spanish words don't have. */
function englishShape(w) {
  const l = w.toLowerCase();
  if (l.length < 4 || SPANISH_CHARS.test(l)) return false;
  return /(ing|ings|tion|tions|ness|ful|ship|ments?|ity|ould)$/.test(l) || /(th|sh|ck|wh|ph|ght|w|k)/.test(l);
}

/* Removes everything allowed: brands, names, URLs, emails, tickers, numbers. */
function strip(s) {
  return String(s).replace(URL_RE, ' ').replace(BRAND_RE, ' ')
    .replace(/\b[A-Z]{1,5}\b/g, (w) => (EN_WORDS.has(w.toLowerCase()) && !['EN','ES','PT'].includes(w) ? w : ' ')) // tickers and acronyms, but not English UI words
    .replace(/[\d$€%+−\-.,:;!?()"'“”‘’/·•|×*#@&_=<>[\]{}…—–]+/g, ' ');
}

/* Returns the English words found in a visible Spanish string (empty list = fine). */
function englishWords(text) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (!s || LANG_LABELS.test(s) || isProgramName(s)) return [];
  const hits = [];
  for (const raw of strip(s).split(/\s+/)) {
    if (!/[A-Za-z]{2,}/.test(raw)) continue;
    const w = raw.toLowerCase().replace(/^[^a-zà-ÿ]+|[^a-zà-ÿ']+$/g, '');
    if (!w || SHARED.has(w)) continue;
    if (EN_WORDS.has(w) || EN_WORDS.has(w.replace(/'s$/, '')) || englishShape(w)) hits.push(raw);
  }
  // Single words that are also Spanish words (e.g. "son", "a", "come") are not in EN_WORDS, so no extra filter is needed.
  return hits;
}

/* Third-party lender/grant/product names shown as lists, e.g. "PayPal Business Loan", "Honeycomb Celebration Grant":
   every word capitalised (or a small connector) and the name ends in a program noun. */
function isProgramName(s) {
  if (s.split(' ').length > 7) return false;
  if (!s.split(' ').every((w) => /^[A-Z0-9$&’'.-]/.test(w) || /^(of|by|for|and|the|de|del|y)$/.test(w))) return false;
  return /\b(Grants?|Fund|Fellowship|Loans?|Award|Foundation|Credit Card|Bank|Credit|Challenge|Program)$/.test(s.replace(/[^\w$&’' .-]/g, '').trim());
}

/* True when the text is only a brand (used for split logos like "Money <b>Masteries</b>"). */
function isOnlyBrand(text) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  return !!s && !/[A-Za-z]{2,}/.test(s.replace(BRAND_RE, ' '));
}

/* Analyses saved audit JSON ({key:{es:[...], en:[...]}} as written by full-audit.cjs). */
function analyzeAudit(data, { includeHidden = false } = {}) {
  const out = [];
  for (const [key, v] of Object.entries(data)) {
    if (v.error) { out.push({ key, text: 'PAGE ERROR: ' + v.error, words: [] }); continue; }
    if (v.lang && v.lang !== 'es') out.push({ key, text: 'html lang=' + v.lang, words: [] });
    const es = v.es || [];
    const plain = (x) => String(x || '').replace(/^\[hidden\] /, '');
    for (const [i, raw] of es.entries()) {
      if (!includeHidden && raw.startsWith('[hidden] ')) continue;
      // split logos/doors: "Money" + "Masteries", "Trading" + "Mastery"
      if (isOnlyBrand(plain(es[i - 1]) + ' ' + plain(raw)) || isOnlyBrand(plain(raw) + ' ' + plain(es[i + 1]))) continue;
      const text = raw.replace(/^\[hidden\] /, '').replace(/^@(placeholder|aria-label|title|alt|value): /, '');
      const words = englishWords(text);
      if (words.length) out.push({ key, text: raw, words });
    }
  }
  return out;
}

module.exports = { BRANDS, NAMES, englishWords, isOnlyBrand, isProgramName, analyzeAudit, strip };

if (require.main === module) {
  const data = JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8'));
  const found = analyzeAudit(data);
  const uniq = new Map();
  for (const f of found) if (!uniq.has(f.text)) uniq.set(f.text, f);
  for (const f of uniq.values()) console.log(f.key + ' | ' + f.text + (f.words.length ? '  [' + f.words.join(', ') + ']' : ''));
  console.log(`\n${uniq.size} unique offending strings (${found.length} occurrences)`);
  process.exit(found.length ? 1 : 0);
}
