/**
 * Gaming Subscription Cost Calculator
 * A simple, no-BS calculator for subscription costs
 * Texts, language and prices live in i18n.js, i18n/<lang>.json and prices.json
 */

(function() {
    'use strict';

    const i18n = window.SubsI18n;
    const { t, getCurrency, isCurrencyAfter } = i18n;

    // ==================== Configuration ====================
    const SUBSCRIPTIONS = [
        { id: 'xbox', name: 'Xbox Game Pass', category: 'gaming', link: 'https://geeknite.com/xbox-game-pass' },
        { id: 'playstation', name: 'PlayStation Plus', category: 'gaming', link: 'https://geeknite.com/playstation-plus' },
        { id: 'nintendo', name: 'Nintendo Switch Online', category: 'gaming', link: 'https://geeknite.com/nintendo-switch-online' },
        { id: 'netflix', name: 'Netflix', category: 'streaming', link: 'https://geeknite.com/netflix' },
        { id: 'disney', name: 'Disney+', category: 'streaming', link: 'https://geeknite.com/disney-plus' },
        { id: 'amazon', name: 'Amazon Prime Video', category: 'streaming', link: 'https://geeknite.com/amazon-prime-video' }
    ];

    // ==================== State ====================
    let isOptimistic = false;
    const OPTIMISTIC_FACTOR = 1.5;

    // ==================== DOM Elements ====================
    const elements = {
        btnRealistic: document.getElementById('btn-realistic'),
        btnOptimistic: document.getElementById('btn-optimistic'),
        modeHint: document.getElementById('mode-hint'),
        calculateBtn: document.getElementById('calculate-btn'),
        resultsSection: document.getElementById('results-section'),
        resultCost: document.getElementById('result-cost'),
        resultHours: document.getElementById('result-hours'),
        resultPerHour: document.getElementById('result-per-hour'),
        interpretation: document.getElementById('interpretation'),
        breakdownList: document.getElementById('breakdown-list'),
        shareBtn: document.getElementById('share-btn')
    };

    // ==================== Helpers ====================
    function getRandomMessage(array) {
        return array ? array[Math.floor(Math.random() * array.length)] : '';
    }

    function formatCurrency(value) {
        const currency = getCurrency();
        const formatted = value.toFixed(2).replace('.', ',');
        return isCurrencyAfter() ? `${formatted} ${currency}` : `${currency}${formatted}`;
    }

    function formatHours(value) {
        return Math.round(value) + ' h';
    }

    function getInterpretation(costPerHour, totalHours) {
        const messages = t('messages') || {};
        
        if (totalHours === 0) {
            return {
                message: getRandomMessage(messages.noUsage),
                level: 'terrible'
            };
        }

        if (costPerHour < 1) {
            return {
                message: getRandomMessage(messages.excellent),
                level: 'good'
            };
        } else if (costPerHour < 3) {
            return {
                message: getRandomMessage(messages.good),
                level: 'warning'
            };
        } else if (costPerHour < 5) {
            return {
                message: getRandomMessage(messages.warning),
                level: 'bad'
            };
        } else {
            return {
                message: getRandomMessage(messages.terrible),
                level: 'terrible'
            };
        }
    }

    // ==================== Calculation ====================
    function calculateResults() {
        let totalAnnualCost = 0;
        let totalAnnualHours = 0;
        const breakdown = [];

        SUBSCRIPTIONS.forEach(sub => {
            const enabledEl = document.getElementById(`${sub.id}-enabled`);
            const costEl = document.getElementById(`${sub.id}-cost`);
            const hoursEl = document.getElementById(`${sub.id}-hours`);

            if (enabledEl && enabledEl.checked) {
                const monthlyCost = parseFloat(costEl.value) || 0;
                let monthlyHours = parseFloat(hoursEl.value) || 0;

                // Apply optimistic factor
                if (isOptimistic) {
                    monthlyHours *= OPTIMISTIC_FACTOR;
                }

                const annualCost = monthlyCost * 12;
                const annualHours = monthlyHours * 12;
                const costPerHour = annualHours > 0 ? annualCost / annualHours : Infinity;

                totalAnnualCost += annualCost;
                totalAnnualHours += annualHours;

                breakdown.push({
                    name: sub.name,
                    link: sub.link,
                    annualCost,
                    annualHours,
                    costPerHour
                });
            }
        });

        const totalCostPerHour = totalAnnualHours > 0 
            ? totalAnnualCost / totalAnnualHours 
            : 0;

        return {
            totalAnnualCost,
            totalAnnualHours,
            totalCostPerHour,
            breakdown
        };
    }

    function displayResults(results) {
        // Main results
        elements.resultCost.textContent = formatCurrency(results.totalAnnualCost);
        elements.resultHours.textContent = formatHours(results.totalAnnualHours);
        
        if (results.totalAnnualHours > 0) {
            elements.resultPerHour.textContent = formatCurrency(results.totalCostPerHour);
        } else {
            elements.resultPerHour.textContent = t('infinity') + ' ' + getCurrency();
        }

        // Interpretation
        const interpretation = getInterpretation(results.totalCostPerHour, results.totalAnnualHours);
        elements.interpretation.textContent = interpretation.message;
        elements.interpretation.className = 'interpretation ' + interpretation.level;

        // Breakdown
        elements.breakdownList.innerHTML = '';
        results.breakdown.forEach(item => {
            const div = document.createElement('div');
            div.className = 'breakdown-item';
            
            const costPerHourText = item.costPerHour === Infinity 
                ? t('infinity') + ' ' + getCurrency() + t('perHourUnit')
                : formatCurrency(item.costPerHour) + t('perHourUnit');
            
            const linkHtml = item.link 
                ? `<a href="${item.link}" target="_blank" rel="noopener" class="breakdown-link" title="${t('affiliateTitle')}">${item.name} 🔗</a>`
                : `<span>${item.name}</span>`;
            
            div.innerHTML = `
                <span class="breakdown-name">${linkHtml}</span>
                <div class="breakdown-stats">
                    <div class="breakdown-cost">${formatCurrency(item.annualCost)}${t('perYearUnit')}</div>
                    <div class="breakdown-per-hour">${costPerHourText}</div>
                </div>
            `;
            elements.breakdownList.appendChild(div);
        });

        // Show results
        elements.resultsSection.classList.add('visible');
        
        // Scroll to results
        setTimeout(() => {
            elements.resultsSection.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'start' 
            });
        }, 100);
    }

    // ==================== Event Handlers ====================
    function handleModeChange(optimistic) {
        isOptimistic = optimistic;
        
        elements.btnRealistic.classList.toggle('active', !optimistic);
        elements.btnOptimistic.classList.toggle('active', optimistic);
        elements.btnRealistic.setAttribute('aria-pressed', String(!optimistic));
        elements.btnOptimistic.setAttribute('aria-pressed', String(optimistic));
        
        const hint = t(optimistic ? 'hintOptimistic' : 'hintRealistic');
        if (hint) elements.modeHint.textContent = hint;
    }

    function handleCheckboxChange(subId) {
        const card = document.querySelector(`[data-sub="${subId}"]`);
        const checkbox = document.getElementById(`${subId}-enabled`);
        
        if (card && checkbox) {
            card.classList.toggle('active', checkbox.checked);
        }
    }

    function handleCalculate() {
        // Check if at least one subscription is enabled
        const anyEnabled = SUBSCRIPTIONS.some(sub => {
            const el = document.getElementById(`${sub.id}-enabled`);
            return el && el.checked;
        });

        if (!anyEnabled) {
            alert(t('selectOne'));
            return;
        }

        const results = calculateResults();
        displayResults(results);
    }

    function handleShare() {
        const results = calculateResults();
        const currency = getCurrency();
        
        const text = `💸 ${t('resultSpend')}: ${formatCurrency(results.totalAnnualCost)}${t('perYearUnit')}.\n` +
                     `${t('resultUse')}: ${formatHours(results.totalAnnualHours)}${t('perYearUnit')}.\n` +
                     `${t('resultCost')}: ${results.totalAnnualHours > 0 ? formatCurrency(results.totalCostPerHour) : t('infinity') + ' ' + currency}${t('perHourUnit')}.\n\n` +
                     `https://subs.geeknite.com`;

        if (navigator.share) {
            navigator.share({
                title: 'Subscription Cost Calculator',
                text: text,
                url: 'https://subs.geeknite.com'
            }).catch((err) => {
                // Dialog closed by the user: do not touch the clipboard
                if (err && err.name === 'AbortError') return;
                copyToClipboard(text);
            });
        } else {
            copyToClipboard(text);
        }
    }

    function copyToClipboard(text) {
        navigator.clipboard.writeText(text).then(() => {
            const originalText = elements.shareBtn.textContent;
            elements.shareBtn.textContent = t('copiedMsg');
            setTimeout(() => {
                elements.shareBtn.textContent = originalText;
            }, 2000);
        }).catch(() => {
            alert(text);
        });
    }

    // ==================== Initialization ====================
    function init() {
        // Language selector, detection and loading of texts and prices (i18n.js)
        i18n.start(() => isOptimistic);

        // Mode toggle
        elements.btnRealistic.addEventListener('click', () => handleModeChange(false));
        elements.btnOptimistic.addEventListener('click', () => handleModeChange(true));

        // Checkbox handlers
        SUBSCRIPTIONS.forEach(sub => {
            const checkbox = document.getElementById(`${sub.id}-enabled`);
            if (checkbox) {
                checkbox.addEventListener('change', () => handleCheckboxChange(sub.id));
            }

            // Track if user manually edited cost
            const costInput = document.getElementById(`${sub.id}-cost`);
            if (costInput) {
                costInput.addEventListener('input', () => {
                    costInput.dataset.userEdited = 'true';
                });
            }
        });

        // Calculate button
        elements.calculateBtn.addEventListener('click', handleCalculate);

        // Share button
        elements.shareBtn.addEventListener('click', handleShare);

        // Enter key on inputs triggers calculation
        document.querySelectorAll('input[type="number"]').forEach(input => {
            input.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    handleCalculate();
                }
            });
        });
    }

    // Start the app
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
