/* Page translator shared by index.html, the public pages and the small static pages.
   Hand written (site/build.mjs does not generate this file).

   - Translates text nodes, the attributes in ATTRS, and the value of input buttons.
   - Looks up exact text (trimmed, then with runs of whitespace collapsed), then pattern rules
     (regular expressions with captured numbers) for text that scripts build by concatenation.
   - Watches the page: added nodes, text a script changes (characterData) and attribute changes.
     Its own writes are recognised and ignored, so it never loops.
   - Remembers the source text, so switching back to English restores it. When a script changes
     text that was translated, the new text becomes the source.
   - Skips script/style/code, form fields' typed values, contenteditable areas, .notranslate and
     [translate="no"] subtrees.

   Tables come from window.MM_I18N (index.html), window.MM_REVAMP_I18N (site/build.mjs) and
   anything registered with MMTranslate.add(lang, table) / MMTranslate.addPatterns(lang, rules). */
(function () {
  'use strict';
  if (window.MMTranslate) return;

  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt', 'value'];
  var SKIP = 'script,style,noscript,textarea,code,pre,kbd,samp,.notranslate,[translate="no"],[contenteditable=""],[contenteditable="true"],.site-lang-btn';
  // Attributes (placeholder, aria-label…) are still translated on form fields themselves.
  var SKIP_ATTR = SKIP.replace('textarea,', '');
  var BUTTON_VALUE = /^(button|submit|reset)$/i;
  var LETTER = /[A-Za-z]/;

  var lang = 'en';
  var extra = { es: {}, pt: {} };
  var patterns = { es: [], pt: [] };
  var texts = new WeakMap();   // text node -> { src, out }
  var attrs = new WeakMap();   // element -> { attr: { src, out } }
  var observer = null;

  function tables(l) {
    var list = [extra[l]];
    if (window.MM_I18N && window.MM_I18N[l]) list.push(window.MM_I18N[l]);
    if (window.MM_REVAMP_I18N && window.MM_REVAMP_I18N[l]) list.push(window.MM_REVAMP_I18N[l]);
    return list;
  }
  function find(list, key) {
    for (var i = 0; i < list.length; i++) {
      var v = list[i][key];
      if (typeof v === 'string') return v;
    }
    return undefined;
  }

  /* Translates one string for language l (default: the current language). Unknown text comes back unchanged. */
  function translate(text, l) {
    l = l || lang;
    if (l === 'en' || text == null) return text;
    text = String(text);
    var key = text.trim();
    if (!key || !LETTER.test(key)) return text;
    var list = tables(l);
    var hit = find(list, key);
    if (hit === undefined && /\s\s|[\n\t\r\u00a0]/.test(key)) {
      key = key.replace(/[\s\u00a0]+/g, ' ');
      hit = find(list, key);
    }
    if (hit === undefined) {
      var rules = patterns[l] || [];
      for (var i = 0; i < rules.length; i++) {
        var m = rules[i][0].exec(key);
        if (m) {
          // A function rule may return undefined to pass the text on to the next rule.
          var rep = rules[i][1];
          var out = typeof rep === 'function' ? rep.apply(null, m.concat([function (s) { return translate(s, l); }])) : key.replace(rules[i][0], rep);
          if (out != null) { hit = out; break; }
        }
      }
    }
    if (hit === undefined || hit === key) return text;
    var lead = text.match(/^\s*/)[0], trail = text.match(/\s*$/)[0];
    return lead + hit + trail;
  }

  function skipped(el) {
    return !el || (el.closest && el.closest(SKIP));
  }
  function skippedAttr(el) {
    return !el || (el.closest && el.closest(SKIP_ATTR));
  }

  function doText(node) {
    var cur = node.nodeValue, rec = texts.get(node);
    if (!rec) { rec = { src: cur, out: cur }; texts.set(node, rec); }
    else if (cur !== rec.out) { rec.src = cur; rec.out = cur; }
    if (lang === 'en' && cur === rec.src) return;
    if (!rec.src.trim()) return;
    var next = translate(rec.src);
    if (next !== cur) { node.nodeValue = next; }
    rec.out = next;
  }

  function doAttr(el, name) {
    if (name === 'value' && !(el.nodeName === 'INPUT' && BUTTON_VALUE.test(el.type || ''))) return;
    var cur = el.getAttribute(name);
    var all = attrs.get(el);
    var rec = all && all[name];
    if (cur === null) { if (rec) delete all[name]; return; }
    if (!rec) {
      if (lang === 'en') return; // nothing to restore yet
      if (!all) { all = {}; attrs.set(el, all); }
      rec = all[name] = { src: cur, out: cur };
    } else if (cur !== rec.out) { rec.src = cur; rec.out = cur; }
    var next = translate(rec.src);
    if (next !== cur) el.setAttribute(name, next);
    rec.out = next;
  }

  function doAttrs(el) {
    for (var i = 0; i < ATTRS.length; i++) if (el.hasAttribute(ATTRS[i])) doAttr(el, ATTRS[i]);
  }

  var filter = {
    acceptNode: function (n) {
      if (n.nodeType === 3) return NodeFilter.FILTER_ACCEPT;
      return n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
    },
  };

  /* Translates (or restores) everything under root. */
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { if (!skipped(root.parentElement)) doText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1 && skipped(root)) { if (!skippedAttr(root)) doAttrs(root); return; }
    var start = root.nodeType === 9 ? root.documentElement : root;
    var w = document.createTreeWalker(start, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, filter);
    var batch = [], n;
    while ((n = w.nextNode())) batch.push(n);
    for (var i = 0; i < batch.length; i++) doText(batch[i]);
    if (start.nodeType === 1) doAttrs(start);
    var sel = '[' + ATTRS.join('],[') + ']';
    var els = start.querySelectorAll(sel);
    for (var j = 0; j < els.length; j++) if (!skippedAttr(els[j])) doAttrs(els[j]);
  }

  function onMutations(muts) {
    if (lang === 'en') { observer.takeRecords(); return; }
    for (var i = 0; i < muts.length; i++) {
      var m = muts[i];
      if (m.type === 'childList') {
        for (var j = 0; j < m.addedNodes.length; j++) {
          var a = m.addedNodes[j];
          if (a.isConnected) walk(a);
        }
      } else if (m.type === 'characterData') {
        var p = m.target.parentElement;
        if (m.target.isConnected && p && !skipped(p)) doText(m.target);
      } else if (m.type === 'attributes') {
        if (m.target.isConnected && !skippedAttr(m.target)) doAttr(m.target, m.attributeName);
      }
    }
    observer.takeRecords(); // our own writes from this pass
  }

  function observe() {
    if (observer || !document.documentElement) return;
    observer = new MutationObserver(onMutations);
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  /* Sets the language and translates (or restores) the whole document. */
  var touched = false;
  function setLang(next) {
    lang = next === 'es' || next === 'pt' ? next : 'en';
    if (lang === 'en' && !touched) return lang; // nothing was translated yet
    touched = true;
    observe();
    walk(document);
    if (observer) observer.takeRecords();
    return lang;
  }

  function add(l, table) {
    if (!extra[l]) extra[l] = {};
    for (var k in table) if (Object.prototype.hasOwnProperty.call(table, k)) extra[l][k] = table[k];
  }
  function addPatterns(l, rules) {
    if (!patterns[l]) patterns[l] = [];
    patterns[l].push.apply(patterns[l], rules);
  }
  function cookieLang() {
    var m = document.cookie.match(/(?:^|;\s*)mmlang=([a-z]{2})/);
    return m && (m[1] === 'es' || m[1] === 'pt') ? m[1] : 'en';
  }

  window.MMTranslate = {
    setLang: setLang,
    walk: walk,
    translate: translate,
    add: add,
    addPatterns: addPatterns,
    cookieLang: cookieLang,
    get lang() { return lang; },
  };
  /* Scripts that write text can call mmT('English text') to get the current language. */
  window.mmT = function (text) { return translate(text); };
})();
