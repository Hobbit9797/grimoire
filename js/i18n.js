/* Mehrsprachigkeit (Deutsch / Englisch)
 * t('schlüssel', { param })  – Text aus dem Wörterbuch (js/messages.js), {param} wird ersetzt
 * L({ de, en })             – zweisprachigen Datentext in der aktiven Sprache auswählen */
(function () {
  const LANG_KEY = 'botc-grimoire-lang';
  const LANGS = { de: 'Deutsch', en: 'English' };
  const MESSAGES = window.MESSAGES;

  function initial() {
    try { const s = localStorage.getItem(LANG_KEY); if (LANGS[s]) return s; } catch (e) { /* ignore */ }
    return (navigator.language || 'de').toLowerCase().startsWith('de') ? 'de' : 'en';
  }

  const state = Vue.reactive({ lang: initial() });
  const listeners = [];
  document.documentElement.lang = state.lang;

  function t(key, params) {
    const dict = MESSAGES[state.lang] || {};
    let s = key in dict ? dict[key] : (key in MESSAGES.de ? MESSAGES.de[key] : key);
    if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? params[k] : m));
    return s;
  }

  function L(v) {
    if (v == null || typeof v !== 'object' || Array.isArray(v)) return v;
    return state.lang in v ? v[state.lang] : v.de;
  }

  function setLang(lang) {
    if (!LANGS[lang] || lang === state.lang) return;
    state.lang = lang;
    document.documentElement.lang = lang;
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* ignore */ }
    listeners.forEach(fn => fn(lang));
  }

  window.I18N = { state, LANGS, t, L, setLang, onChange: fn => listeners.push(fn) };
})();
