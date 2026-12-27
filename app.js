/**
 * Subscription cost calculator.
 * Everything recalculates as you type: there is no "calculate" step.
 * Texts, language and prices live in i18n.js, i18n/<lang>.json and prices.json
 */

(function() {
    'use strict';

    const i18n = window.SubsI18n;
    const { t, formatCurrency, formatNumber } = i18n;

    const OPTIMISTIC_FACTOR = 1.5;
    const CUSTOM_MAX = 12;

    let isOptimistic = false;
    let lastLevel = '';
    let lastMessage = '';
    let customCount = 0;
    let summaryInView = false;

    const $ = id => document.getElementById(id);
    const list = $('subs-list');
    const summary = $('summary');

    function el(tag, props = {}, ...children) {
        const node = document.createElement(tag);
        for (const [key, value] of Object.entries(props)) {
            if (key === 'class') node.className = value;
            else if (key in node) node[key] = value;
            else node.setAttribute(key, value);
        }
        node.append(...children);
        return node;
    }

    // ==================== Calculation ====================
    function readNumber(input) {
        const n = input.valueAsNumber;
        return Number.isFinite(n) && n > 0 ? n : 0;
    }

    function calculate() {
        const items = [];
        for (const row of list.querySelectorAll('.sub')) {
            if (!row.querySelector('[type="checkbox"]').checked) continue;
            const nameInput = row.querySelector('.custom-name');
            const annualCost = readNumber(row.querySelector('[data-field="cost"]')) * 12;
            const annualHours = readNumber(row.querySelector('[data-field="hours"]')) * 12
                * (isOptimistic ? OPTIMISTIC_FACTOR : 1);
            items.push({
                name: nameInput ? nameInput.value.trim() || t('customName') : row.querySelector('.sub-name').textContent.trim(),
                annualCost,
                annualHours,
                costPerHour: annualHours > 0 ? annualCost / annualHours : Infinity
            });
        }
        const annualCost = items.reduce((sum, i) => sum + i.annualCost, 0);
        const annualHours = items.reduce((sum, i) => sum + i.annualHours, 0);
        return { items, annualCost, annualHours, costPerHour: annualHours > 0 ? annualCost / annualHours : Infinity };
    }

    // Same cut-offs for the total and for each bar.
    function levelOf(costPerHour) {
        if (costPerHour === Infinity) return 'noUsage';
        if (costPerHour < 1) return 'excellent';
        if (costPerHour < 3) return 'good';
        if (costPerHour < 5) return 'warning';
        return 'terrible';
    }

    // ==================== Rendering ====================
    function hoursText(value) {
        return formatNumber(Math.round(value)) + ' h';
    }

    function perHourText(costPerHour) {
        return costPerHour === Infinity ? t('neverUsed') : formatCurrency(costPerHour) + t('perHourUnit');
    }

    function render() {
        const r = calculate();
        const empty = r.items.length === 0;
        summary.classList.toggle('is-empty', empty);
        $('mobile-bar').hidden = empty || summaryInView;
        for (const row of list.querySelectorAll('.sub')) {
            row.classList.toggle('active', row.querySelector('[type="checkbox"]').checked);
        }
        if (empty) {
            lastLevel = '';
            return;
        }

        $('result-cost').textContent = formatCurrency(r.annualCost);
        $('result-month').textContent = formatCurrency(r.annualCost / 12) + t('perMonthUnit');
        $('result-hours').textContent = hoursText(r.annualHours);
        $('result-per-hour').textContent = r.costPerHour === Infinity ? '\u2013' : formatCurrency(r.costPerHour);
        $('bar-cost').textContent = formatCurrency(r.annualCost) + t('perYearUnit');
        $('bar-hour').textContent = perHourText(r.costPerHour);

        // One line of commentary per level: re-rolling it on every keystroke is noise.
        const level = levelOf(r.costPerHour);
        const levelKey = level + document.documentElement.lang;
        if (levelKey !== lastLevel) {
            const options = (t('messages') || {})[level] || [''];
            lastMessage = options[Math.floor(Math.random() * options.length)];
            lastLevel = levelKey;
            $('interpretation').textContent = lastMessage;
        }
        summary.dataset.level = level;

        const sorted = [...r.items].sort((a, b) =>
            (b.costPerHour === a.costPerHour ? b.annualCost - a.annualCost : b.costPerHour - a.costPerHour));
        const max = Math.max(...sorted.map(i => i.costPerHour).filter(Number.isFinite), 0.01);
        $('breakdown-list').replaceChildren(...sorted.map(item => {
            const fill = el('i');
            fill.style.width = item.costPerHour === Infinity ? '100%' : Math.max(2, (item.costPerHour / max) * 100) + '%';
            return el('li', { class: 'bar-row', 'data-level': levelOf(item.costPerHour) },
                el('span', { class: 'bar-name' }, item.name),
                el('span', { class: 'bar-value' }, perHourText(item.costPerHour)),
                el('span', { class: 'bar-track', 'aria-hidden': 'true' }, fill),
                el('span', { class: 'bar-year' }, formatCurrency(item.annualCost) + t('perYearUnit')));
        }));

        // The advice names the worst value, and only when it is bad value.
        const worst = sorted[0];
        const bad = ['noUsage', 'terrible', 'warning'].includes(levelOf(worst.costPerHour)) && worst.annualCost > 0;
        $('advice').hidden = !bad;
        if (bad) {
            $('advice').textContent = t('saveHint')
                .replace('{name}', () => worst.name)
                .replace('{amount}', () => formatCurrency(worst.annualCost));
        }
    }

    // ==================== Custom subscriptions ====================
    function addCustom() {
        if (customCount >= CUSTOM_MAX) return;
        const row = $('custom-template').content.firstElementChild.cloneNode(true);
        customCount++;
        list.append(row);
        i18n.translate(row);
        $('add-custom').hidden = customCount >= CUSTOM_MAX;
        row.querySelector('.custom-name').focus();
        render();
    }

    function removeCustom(row) {
        row.remove();
        customCount--;
        $('add-custom').hidden = false;
        $('add-custom').focus();
        render();
    }

    // ==================== Sharing ====================
    function share() {
        const r = calculate();
        const text = `${t('resultSpend')}: ${formatCurrency(r.annualCost)}${t('perYearUnit')}.\n` +
                     `${t('resultUse')}: ${hoursText(r.annualHours)}${t('perYearUnit')}.\n` +
                     `${t('resultCost')}: ${perHourText(r.costPerHour)}.`;
        const url = 'https://subs.geeknite.com';

        if (navigator.share) {
            navigator.share({ title: t('title'), text, url }).catch(err => {
                // Dialog closed by the user: do not touch the clipboard
                if (err && err.name === 'AbortError') return;
                copy(`${text}\n\n${url}`);
            });
        } else {
            copy(`${text}\n\n${url}`);
        }
    }

    function copy(text) {
        const btn = $('share-btn');
        const flash = key => {
            btn.textContent = t(key);
            setTimeout(() => { btn.textContent = t('shareBtn'); }, 2000);
        };
        if (!navigator.clipboard) return flash('copyFailed');
        navigator.clipboard.writeText(text).then(() => flash('copiedMsg'), () => flash('copyFailed'));
    }

    // ==================== Events ====================
    function setMode(optimistic) {
        isOptimistic = optimistic;
        $('btn-realistic').setAttribute('aria-pressed', String(!optimistic));
        $('btn-optimistic').setAttribute('aria-pressed', String(optimistic));
        $('mode-hint').textContent = t(optimistic ? 'hintOptimistic' : 'hintRealistic');
        render();
    }

    function init() {
        i18n.start(() => isOptimistic, render);

        list.addEventListener('input', e => {
            const row = e.target.closest('.sub');
            if (e.target.dataset.field === 'cost') e.target.dataset.userEdited = 'true';
            // Typing into a row means you have it.
            if (e.target.type === 'number' && e.target.value !== '') row.querySelector('[type="checkbox"]').checked = true;
            if (e.target.type === 'checkbox' && e.target.checked) {
                const hours = row.querySelector('[data-field="hours"]');
                if (!hours.value) hours.focus();
            }
            render();
        });
        list.addEventListener('click', e => {
            const btn = e.target.closest('.remove');
            if (btn) removeCustom(btn.closest('.sub'));
        });

        $('add-custom').addEventListener('click', addCustom);
        $('btn-realistic').addEventListener('click', () => setMode(false));
        $('btn-optimistic').addEventListener('click', () => setMode(true));
        $('share-btn').addEventListener('click', share);
        // The bar is a shortcut to the summary: out of the way once you are there.
        new IntersectionObserver(([entry]) => {
            summaryInView = entry.isIntersecting || entry.boundingClientRect.top < 0;
            $('mobile-bar').hidden = summary.classList.contains('is-empty') || summaryInView;
        }, { rootMargin: '0px 0px -35% 0px' }).observe(summary);
        $('footer-year').textContent = String(new Date().getFullYear());
        render();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
