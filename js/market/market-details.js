// ===================================
// Page Trader & Investir /=> Actions, Indices, Devises (fiches détaillées & graphiques)
// ===================================
const actionsIndex = {};

const DEFAULT_PERIOD = '1y';

function getSeries(chartData, period) {
    if (Array.isArray(chartData)) return chartData;
    return chartData[period] || chartData[DEFAULT_PERIOD] || [];
}

const PERIOD_CONFIG = {
    '1d':  { ms: 24 * 3600e3,   format: { hour: '2-digit', minute: '2-digit' } },
    '7d':  { ms: 7 * 86400e3,   format: { weekday: 'short', day: 'numeric' } },
    '1mo': { ms: 30 * 86400e3,  format: { day: 'numeric', month: 'short' } },
    '6mo': { ms: 182 * 86400e3, format: { month: 'short' } },
    '1y':  { ms: 365 * 86400e3, format: { month: 'short', year: '2-digit' } }
};

function niceScale(min, max, targetTicks = 5) {
    if (min === max) {
        const flat = Math.abs(min) * 0.01 || 1;
        min -= flat;
        max += flat;
    }
    const margin = (max - min) * 0.03;
    min -= margin;
    max += margin;

    const rough = (max - min) / (targetTicks - 1);
    const pow = Math.pow(10, Math.floor(Math.log10(rough)));
    const frac = rough / pow;
    const mult = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 2.5 ? 2.5 : frac <= 5 ? 5 : 10;
    const step = Number((mult * pow).toPrecision(12));

    const lo = Math.floor(min / step) * step;
    const hi = Math.ceil(max / step) * step;
    const count = Math.round((hi - lo) / step) + 1;
    const decimals = Math.min(4, (String(step).split('.')[1] || '').length);

    const ticks = Array.from({ length: count }, (_, i) => hi - i * step);
    return { lo, hi, ticks, decimals };
}

function getTimeLabels(period, count = 5) {
    const cfg = PERIOD_CONFIG[period] || PERIOD_CONFIG[DEFAULT_PERIOD];
    const end = Date.now();
    return Array.from({ length: count }, (_, i) => {
        const t = end - cfg.ms + (i / (count - 1)) * cfg.ms;
        return new Date(t).toLocaleString('fr-FR', cfg.format);
    });
}

function createChartHTML(data, period, devise) {
    if (!data || data.length < 2) return '';

    const width = 300;
    const height = 120;
    const { lo, hi, ticks, decimals } = niceScale(Math.min(...data), Math.max(...data));
    const range = hi - lo;

    const points = data.map((val, i) => {
        const x = (i / (data.length - 1)) * width;
        const y = height - ((val - lo) / range) * height;
        return `${x},${y}`;
    }).join(' ');

    const isUp = data[data.length - 1] >= data[0];
    const strokeColor = isUp ? 'var(--color-up)' : 'var(--color-down)';

    const lastTick = ticks.length - 1;
    const gridLines = ticks.map((_, i) => {
        const y = (i / lastTick) * height;
        return `<line class="stock-chart__grid" x1="0" y1="${y}" x2="${width}" y2="${y}" vector-effect="non-scaling-stroke"/>`;
    }).join('');

    const yTexts = ticks.map(v =>
        `${v.toLocaleString('fr-FR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })} ${devise}`
    );
    const yLabels = yTexts.map((text, i) => `<span style="top:${(i / lastTick) * 100}%">${text}</span>`).join('');
    const yWidth = (Math.max(...yTexts.map(t => t.length)) * 0.62 + 0.4).toFixed(2);

    const xLabels = getTimeLabels(period).map(t => `<span>${t}</span>`).join('');

    return `
        <div class="stock-chart" style="grid-template-columns: ${yWidth}em minmax(0, 1fr);">
            <div class="stock-chart__y">${yLabels}</div>
            <div class="stock-chart__plot">
                <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" class="stock-chart__svg">
                    ${gridLines}
                    <polyline points="${points}" fill="none" style="stroke:${strokeColor}" stroke-width="2.5"
                              stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
                </svg>
            </div>
            <div class="stock-chart__x">${xLabels}</div>
        </div>
    `;
}

function seededRandom(seed) {
    let h = 1779033703 ^ seed.length;
    for (let i = 0; i < seed.length; i++) {
        h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
    }
    return function () {
        h = Math.imul(h ^ (h >>> 16), 2246822507);
        h = Math.imul(h ^ (h >>> 13), 3266489909);
        h ^= h >>> 16;
        return (h >>> 0) / 4294967296;
    };
}

function buildSeries(prix, pct, seed, points = 30) {
    const rand = seededRandom(seed);
    const start = prix / (1 + pct / 100);
    const amp = Math.max(Math.abs(prix - start), prix * 0.004) * 0.25;

    const walk = [0];
    for (let i = 1; i < points; i++) walk.push(walk[i - 1] + (rand() - 0.5));
    const last = walk[points - 1];

    return walk.map((w, i) => {
        const t = i / (points - 1);
        const bridge = w - t * last;
        return start + (prix - start) * t + bridge * amp;
    });
}

function ensureChartData(item) {
    if (!item.hist) return;
    if (item.chartData && !Array.isArray(item.chartData)) return;

    const pct = key => parseFloat(item.hist[key]) || 0;
    item.chartData = {
        '1d':  buildSeries(item.prix, pct('1J'), item.ticker + '1d'),
        '7d':  buildSeries(item.prix, pct('7J'), item.ticker + '7d'),
        '1mo': buildSeries(item.prix, pct('1M'), item.ticker + '1mo'),
        '6mo': buildSeries(item.prix, pct('6M'), item.ticker + '6mo'),
        '1y':  Array.isArray(item.chartData)
                   ? item.chartData
                   : buildSeries(item.prix, pct('6M') * 2, item.ticker + '1y')
    };
}

function createInfoRow(label, valueHTML) {
    return `
        <div class="stock-infos__row">
            <dt>${label}</dt>
            <dd>${valueHTML}</dd>
        </div>
    `;
}

function changeClass(variation) {
    return String(variation).startsWith('-') ? 'change-down' : 'change-up';
}

function createFundamentalsRows(action) {
    const isUpRes = action.resEvol.startsWith('+');
    const isUpDiv = action.divEvol.startsWith('+');
    return `
        ${createInfoRow('Cap. Boursière', action.cap)}
        ${createInfoRow('Résultat Net', `${action.res} <span class="${isUpRes ? 'change-up' : 'change-down'}">(${action.resEvol})</span>`)}
        ${createInfoRow('Dividendes', action.div)}
        ${createInfoRow('Évol. Dividendes', `<span class="${isUpDiv ? 'change-up' : 'change-down'}">${action.divEvol}</span>`)}
        ${createInfoRow('PER', action.per)}
        ${createInfoRow('Ratio Actifs/Cap', action.ratio)}
    `;
}

function createMarketRows(item) {
    const type = item.ticker.includes('/') ? 'Paire de devises' : 'Indice boursier';
    const variation = key => `<span class="${changeClass(item.hist[key])}">${item.hist[key]}</span>`;
    return `
        ${createInfoRow('Type', type)}
        ${createInfoRow('Cotation', item.devise)}
        ${createInfoRow('Variation 1 jour', variation('1J'))}
        ${createInfoRow('Variation 7 jours', variation('7J'))}
        ${createInfoRow('Variation 1 mois', variation('1M'))}
        ${createInfoRow('Variation 6 mois', variation('6M'))}
    `;
}

function formatPrice(prix) {
    return prix.toFixed(prix < 10 ? 4 : 2);
}

function createCardHTML(action) {
    actionsIndex[action.ticker] = action;
    ensureChartData(action);
    const infosRows = action.cap ? createFundamentalsRows(action) : createMarketRows(action);

    const periods = [
        ['1d', '1J'], ['7d', '7J'], ['1mo', '1M'], ['6mo', '6M'], ['1y', '1A']
    ].map(([key, label]) => `
        <button type="button" class="stock-chart__period${key === DEFAULT_PERIOD ? ' is-active' : ''}" data-period="${key}">${label}</button>
    `).join('');

    return `
        <article class="stock-card" id="trader-${action.ticker}" data-symbol="${action.ticker}">
            <header class="stock-card__header">
    <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; width:100%;">
        <h2 class="stock-card__name">${action.nom} (${action.ticker})</h2>
        <button type="button" class="btn-star-wl" data-wl-ticker="${action.ticker}" title="Ajouter à la watchlist">
            <i class="fa-regular fa-star"></i>
        </button>
    </div>
    <p class="stock-card__price">${formatPrice(action.prix)} ${action.devise}</p>
</header>
            <aside class="stock-card__infos">
                <dl class="stock-infos">
                    ${infosRows}
                </dl>
            </aside>
            <section class="stock-card__chart">
                <div class="stock-chart__periods" role="group" aria-label="Période du graphique">
                    ${periods}
                </div>
                <div class="stock-chart__canvas" id="chart-${action.ticker}">
                    ${createChartHTML(getSeries(action.chartData, DEFAULT_PERIOD), DEFAULT_PERIOD, action.devise)}
                </div>
            </section>
            <footer class="stock-card__actions">
                <a href="#achat-${action.ticker}" class="stock-btn stock-btn--buy">Acheter ${action.nom}</a>
                <a href="#vente-${action.ticker}" class="stock-btn stock-btn--sell">Vendre ${action.nom}</a>
                <div class="stock-tooltip">
                    <button type="button" class="stock-tooltip__trigger" aria-label="Informations sur ${action.nom}">
                        <i class="fa-solid fa-circle-info"></i>
                    </button>
                    <div class="stock-tooltip__content" role="tooltip">
                        <strong>${action.nom}</strong>
                        <p>${action.desc}</p>
                    </div>
                </div>
            </footer>
        </article>
    `;
}

function buildActionsNav(actions) {
    const list = document.getElementById('actions-nav-list');
    if (!list) return;

    list.innerHTML = actions.map(a => `
        <li>
            <a class="actions-nav__link" href="#trader-${a.ticker}">
                <span class="actions-nav__ticker">${a.ticker}</span>${a.nom}
            </a>
        </li>
    `).join('');
}

function initActionsNav() {
    const nav = document.getElementById('actions-nav');
    if (!nav) return;

    const toggle = nav.querySelector('.actions-nav__toggle');

    function setOpen(open) {
        nav.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', open);
    }

    toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));

    nav.addEventListener('click', (e) => {
        if (e.target.closest('.actions-nav__link')) setOpen(false);
    });

    document.addEventListener('click', (e) => {
        if (!nav.contains(e.target)) setOpen(false);
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') setOpen(false);
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initActionsNav);
} else {
    initActionsNav();
}

/* ===== Changement de période (vraies courbes Yahoo + repli local) ===== */
document.addEventListener('click', async (e) => {
    const btn = e.target.closest('.stock-chart__period');
    if (!btn) return;

    const card = btn.closest('.stock-card');
    const symbol = card.dataset.symbol;
    const action = actionsIndex[symbol];
    if (!action) return;

    card.querySelectorAll('.stock-chart__period').forEach(b => b.classList.remove('is-active'));
    btn.classList.add('is-active');

    const period = btn.dataset.period;
    const canvas = card.querySelector('.stock-chart__canvas');

    try {
        const res = await fetch(`/api/market/chart/${encodeURIComponent(symbol)}?period=${period}`);
        const json = await res.json();
        if (res.ok && json.success && Array.isArray(json.prices) && json.prices.length >= 2) {
            canvas.innerHTML = createChartHTML(json.prices, period, action.devise);
            return;
        }
    } catch (err) {}

    canvas.innerHTML = createChartHTML(getSeries(action.chartData, period), period, action.devise);
});
