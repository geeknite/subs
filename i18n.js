/**
 * Language and region: loads only the detected language (i18n/<lang>.json, falling
 * back to en) and the regional prices (prices.json), and writes them into the page.
 * Elements say which string they take with data-i18n / data-i18n-label.
 * If nothing loads, the English text and US prices already in index.html stay.
 */

(function() {
    'use strict';

    const LANGS = ['en', 'es', 'ca', 'pt', 'de', 'fr', 'it'];

    // Language to country mapping for pricing
    const LANG_TO_COUNTRY = { en: 'US', es: 'ES', ca: 'ES', pt: 'BR', de: 'DE', fr: 'FR', it: 'IT' };

    // prices.json carries the symbol; Intl needs the ISO code. Every other region is EUR.
    const REGION_CURRENCY = { US: 'USD', GB: 'GBP', BR: 'BRL', MX: 'MXN' };

    // Same ?v= as this script, so bumping it in index.html also refreshes the JSON
    const VERSION = new URL(document.currentScript.src).search;

    let currentLang = 'en';
    let currentRegion = 'US';
    let strings = null;
    let textLang = 'en';
    let prices = null;
    let request = 0;
    let getOptimistic = () => false;
    let onChange = () => {};

    // ==================== Loading ====================
    function loadJSON(path) {
        return fetch(path + VERSION)
            .then(res => res.ok ? res.json() : null)
            .catch(() => null);
    }

    async function load() {
        const id = ++request;
        const lang = currentLang;
        const [loadedPrices, loaded] = await Promise.all([
            prices || loadJSON('prices.json'),
            loadJSON(`i18n/${lang}.json`)
        ]);
        const fallback = !loaded && lang !== 'en' ? await loadJSON('i18n/en.json') : null;

        // A newer language change is already on its way
        if (id !== request) return false;

        prices = loadedPrices;
        if (loaded || fallback) {
            strings = loaded || fallback;
            textLang = loaded ? lang : 'en';
        }
        return true;
    }

    // ==================== Language & Region Detection ====================
    function storage(action) {
        // Blocked storage (private modes, strict settings) must not stop the page
        try { return action(window.localStorage); } catch { return null; }
    }

    function detectLanguage() {
        const urlLang = new URLSearchParams(window.location.search).get('lang');
        if (LANGS.includes(urlLang)) return urlLang;

        const savedLang = storage(s => s.getItem('subs-lang'));
        if (LANGS.includes(savedLang)) return savedLang;

        const shortLang = (navigator.language || 'en').split('-')[0].toLowerCase();
        return LANGS.includes(shortLang) ? shortLang : 'en';
    }

    function detectRegion() {
        if (!prices) return 'US';
        const urlRegion = (new URLSearchParams(window.location.search).get('region') || '').toUpperCase();
        if (prices.regions[urlRegion]) return urlRegion;

        const country = ((navigator.language || '').split('-')[1] || '').toUpperCase();
        if (prices.regions[country]) return country;

        return LANG_TO_COUNTRY[currentLang] || 'DEFAULT';
    }

    function t(key) {
        return (strings && strings[key]) || '';
    }

    // ==================== Formatting ====================
    function locale() {
        return currentRegion === 'DEFAULT' ? textLang : `${textLang}-${currentRegion}`;
    }

    function currencyFormat() {
        return new Intl.NumberFormat(locale(), {
            style: 'currency',
            currency: REGION_CURRENCY[currentRegion] || 'EUR',
            currencyDisplay: 'narrowSymbol'
        });
    }

    function formatCurrency(value) {
        return currencyFormat().format(value);
    }

    function formatNumber(value) {
        return new Intl.NumberFormat(locale()).format(value);
    }

    // ==================== UI Translation ====================
    function updatePrices() {
        if (!prices) return;
        const region = prices.regions[currentRegion] || prices.regions.DEFAULT;
        document.querySelectorAll('.sub[data-sub] [data-field="cost"]').forEach(input => {
            const id = input.closest('.sub').dataset.sub;
            if (!input.dataset.userEdited) input.value = region[id] || prices.regions.DEFAULT[id];
        });
    }

    // Also called for each custom row, which is cloned after the page was translated.
    function translate(root) {
        const symbol = currencyFormat().formatToParts(0).find(p => p.type === 'currency').value;
        root.querySelectorAll('[data-currency]').forEach(node => { node.textContent = symbol; });

        if (!strings) return;
        root.querySelectorAll('[data-i18n]').forEach(node => {
            const text = t(node.dataset.i18n);
            if (text) node.textContent = text;
        });
        root.querySelectorAll('[data-i18n-label]').forEach(node => {
            const text = t(node.dataset.i18nLabel);
            if (!text) return;
            // Accessible name: service + field, so the inputs are distinguishable
            const name = node.dataset.field && node.closest('.sub').querySelector('.sub-name');
            node.setAttribute('aria-label', name ? `${name.textContent.trim()}: ${text}` : text);
        });
    }

    function updateUI() {
        updatePrices();
        translate(document);
        if (strings) {
            const name = document.getElementById('mode-hint');
            name.textContent = t(getOptimistic() ? 'hintOptimistic' : 'hintRealistic');
            document.querySelectorAll('.custom-name').forEach(input => { input.placeholder = t('customName'); });
            if (prices) {
                const [year, month] = prices.updated.split('-').map(Number);
                const date = new Date(Date.UTC(year, month - 1, 15))
                    .toLocaleDateString(textLang, { month: 'long', year: 'numeric', timeZone: 'UTC' });
                document.getElementById('prices-date').textContent = t('pricesDate').replace('{date}', date);
            }
            document.documentElement.lang = textLang;
        }
        onChange();
    }

    async function start(isOptimistic, changed) {
        getOptimistic = isOptimistic;
        onChange = changed;
        currentLang = detectLanguage();

        const select = document.getElementById('lang-select');
        select.value = currentLang;
        select.addEventListener('change', async () => {
            currentLang = select.value;
            storage(s => s.setItem('subs-lang', currentLang));
            const lang = currentLang;
            if (await load()) {
                currentRegion = prices ? LANG_TO_COUNTRY[lang] || 'DEFAULT' : 'US';
                updateUI();
            }
        });

        if (await load()) {
            currentRegion = detectRegion();
            updateUI();
        }
    }

    window.SubsI18n = { start, t, translate, formatCurrency, formatNumber };
})();
