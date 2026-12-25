/**
 * Language and region: loads only the detected language (i18n/<lang>.json, falling
 * back to en) and the regional prices (prices.json), and writes them into the page.
 * If nothing loads, the English text and US prices already in index.html stay.
 */

(function() {
    'use strict';

    const LANGS = ['en', 'es', 'ca', 'pt', 'de', 'fr', 'it'];

    // Language to country mapping for pricing
    const LANG_TO_COUNTRY = {
        en: 'US',
        es: 'ES',
        ca: 'ES',
        pt: 'BR',
        de: 'DE',
        fr: 'FR',
        it: 'IT'
    };

    // Same ?v= as this script, so bumping it in index.html also refreshes the JSON
    const VERSION = new URL(document.currentScript.src).search;

    let currentLang = 'en';
    let currentRegion = 'DEFAULT';
    let strings = null;
    let textLang = 'en';
    let prices = null;
    let request = 0;
    let getOptimistic = () => false;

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
    function detectLanguage() {
        // Check URL parameter first
        const urlParams = new URLSearchParams(window.location.search);
        const urlLang = urlParams.get('lang');
        if (LANGS.includes(urlLang)) {
            return urlLang;
        }

        // Check localStorage
        const savedLang = localStorage.getItem('subs-lang');
        if (LANGS.includes(savedLang)) {
            return savedLang;
        }

        // Check browser language
        const browserLang = navigator.language || navigator.userLanguage;
        const shortLang = browserLang.split('-')[0].toLowerCase();

        if (LANGS.includes(shortLang)) {
            return shortLang;
        }

        // Default to English
        return 'en';
    }

    function detectRegion() {
        const regions = prices ? prices.regions : {};

        // Check URL parameter
        const urlParams = new URLSearchParams(window.location.search);
        const urlRegion = urlParams.get('region');
        if (urlRegion && regions[urlRegion.toUpperCase()]) {
            return urlRegion.toUpperCase();
        }

        // Try to get from browser
        const browserLang = navigator.language || navigator.userLanguage;
        const parts = browserLang.split('-');

        if (parts.length > 1) {
            const country = parts[1].toUpperCase();
            if (regions[country]) {
                return country;
            }
        }

        // Use language-based fallback
        return LANG_TO_COUNTRY[currentLang] || 'DEFAULT';
    }

    function t(key) {
        return (strings && strings[key]) || '';
    }

    function getRegion() {
        // Without prices.json the page keeps the US prices written in index.html
        if (!prices) return { currency: '$', currencyAfter: false };
        return prices.regions[currentRegion] || prices.regions.DEFAULT;
    }

    function getCurrency() {
        return getRegion().currency;
    }

    function isCurrencyAfter() {
        return getRegion().currencyAfter;
    }

    // ==================== UI Translation ====================
    function updatePrices() {
        if (!prices) return;
        const region = getRegion();
        document.querySelectorAll('input[id$="-cost"]').forEach(input => {
            const id = input.id.replace('-cost', '');
            if (!input.dataset.userEdited) {
                input.value = region[id] || prices.regions.DEFAULT[id];
            }
        });
    }

    function setText(selector, key) {
        const el = document.querySelector(selector);
        if (el && t(key)) el.textContent = t(key);
    }

    function setAll(selector, keys) {
        const els = document.querySelectorAll(selector);
        keys.forEach((key, i) => {
            if (els[i] && t(key)) els[i].textContent = t(key);
        });
    }

    function updateUI() {
        updatePrices();

        // No texts: the English of index.html stays
        if (!strings) return;

        setText('header h1', 'title');
        setText('.subtitle', 'subtitle');
        setText('.mode-label', 'modeQuestion');
        setText('#btn-realistic', 'modeRealistic');
        setText('#btn-optimistic', 'modeOptimistic');
        setText('#mode-hint', getOptimistic() ? 'hintOptimistic' : 'hintRealistic');
        setAll('.subscriptions-section h2', ['gaming', 'streaming']);
        setText('#calculate-btn', 'calculateBtn');

        // Results
        setAll('.result-label', ['resultSpend', 'resultUse', 'resultCost']);
        setAll('.result-period', ['perYear', 'perYearHours', 'perHour']);
        setText('.disclaimer', 'disclaimer');
        setText('.breakdown-card h3', 'breakdown');
        setText('#share-btn', 'shareBtn');

        // Footer. The ten sibling site names stay untranslated -- they are the names
        // those sites answer to -- but every heading and every line of prose around
        // them follows the language selector like the rest of the page.
        setText('.footer-tagline', 'footer');
        setText('.footer-funding', 'footerFunding');
        setText('.footer-privacy-link', 'footerPrivacy');
        setText('.footer-legal-link', 'footerLegal');
        setText('.footer-support-title', 'footerSupportTitle');
        setText('.footer-support-text', 'footerSupportText');
        setText('.footer-cta', 'footerSupportCta');
        setText('.footer-eco-title', 'footerEcosystem');
        setText('.footer-group[data-group="trackers"]', 'footerGroupTrackers');
        setText('.footer-group[data-group="tools"]', 'footerGroupTools');
        setText('.footer-group[data-group="games"]', 'footerGroupGames');

        // Affiliate links
        setText('.affiliate-title', 'affiliateTitle');
        if (document.querySelectorAll('.affiliate-link').length >= 3) {
            setAll('.affiliate-link', ['affiliateGaming', 'affiliateStreaming', 'affiliateSave']);
        }

        // Update input labels
        document.querySelectorAll('.input-group').forEach((group, idx) => {
            const label = group.querySelector('label');
            if (label) {
                label.textContent = t(idx % 2 === 0 ? 'costMonth' : 'hoursMonth');
                // Accessible name: service + field, so the 12 inputs are distinguishable
                const subName = group.closest('.sub-card').querySelector('.sub-name');
                const input = group.querySelector('input');
                if (subName && input) input.setAttribute('aria-label', subName.textContent.trim() + ': ' + label.textContent);
            }
        });

        // Update placeholders
        document.querySelectorAll('input[id$="-hours"]').forEach(input => {
            input.placeholder = t('hoursPlaceholder');
        });

        // Date of the prices (year and month)
        const dateEl = document.getElementById('prices-date');
        if (dateEl && prices) {
            dateEl.textContent = t('pricesDate').replace('{date}', prices.updated.slice(0, 7));
        }

        // Update HTML lang attribute
        document.documentElement.lang = textLang;
        const langSel = document.getElementById('lang-select');
        if (langSel) langSel.setAttribute('aria-label', t('langLabel'));
    }

    function createLanguageSelector() {
        const langSelector = document.createElement('div');
        langSelector.className = 'lang-selector';
        langSelector.innerHTML = `
            <select id="lang-select" aria-label="Language">
                <option value="en">🇺🇸 English</option>
                <option value="es">🇪🇸 Español</option>
                <option value="ca">🏴󠁥󠁳󠁣󠁴󠁿 Català</option>
                <option value="pt">🇧🇷 Português</option>
                <option value="de">🇩🇪 Deutsch</option>
                <option value="fr">🇫🇷 Français</option>
                <option value="it">🇮🇹 Italiano</option>
            </select>
        `;

        document.querySelector('header').insertBefore(langSelector, document.querySelector('.subtitle'));

        const select = document.getElementById('lang-select');
        select.value = currentLang;

        select.addEventListener('change', async (e) => {
            currentLang = e.target.value;
            localStorage.setItem('subs-lang', currentLang);
            const lang = currentLang;
            if (await load()) {
                currentRegion = LANG_TO_COUNTRY[lang] || 'DEFAULT';
                updateUI();
            }
        });
    }

    async function start(isOptimistic) {
        getOptimistic = isOptimistic;
        currentLang = detectLanguage();
        createLanguageSelector();
        if (await load()) {
            currentRegion = detectRegion();
            updateUI();
        }
    }

    window.SubsI18n = { start, t, getCurrency, isCurrencyAfter };
})();
