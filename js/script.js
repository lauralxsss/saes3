// ==========================================
// 0. APPLICATION IMMÉDIATE DU THÈME (Anti-flash)
// ==========================================
(function initThemeAvantRendu() {
  const html = document.documentElement;
  if (localStorage.getItem("theme") === "clair") html.classList.add("clair");
  if (localStorage.getItem("contraste") === "oui") html.classList.add("contraste");
  const taille = localStorage.getItem("taille");
  if (taille && taille !== "normal") html.classList.add(taille);
  html.lang = localStorage.getItem("langue") || "fr";
  html.classList.add("pret");
})();

// ==========================================
// 1. SUPABASE (sessions et codes)
// ==========================================
const sbClient = window.supabase
  ? window.supabase.createClient(
      "https://sdbcwpkqjnkdykplzqbl.supabase.co",
      "sb_publishable_VYHMIw6eapMDK3e_Qs-YeQ_7I2dR2Q5"
    )
  : null;

function genererCode(n = 6) {
  const car = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const tab = crypto.getRandomValues(new Uint32Array(n));
  return Array.from(tab, x => car[x % car.length]).join("");
}

async function creerSession(nom) {
  for (let essai = 0; essai < 5; essai++) {
    const code = genererCode();
    const { error } = await sbClient.from("sessions").insert({ nom, code });
    if (!error) return code;
    if (error.code !== "23505") { console.error(error); break; }
  }
  return null;
}

async function verifierCode(code) {
  const { data } = await sbClient
    .from("sessions")
    .select("id, nom, capital_initial, date_fin")
    .eq("code", code.trim().toUpperCase())
    .eq("statut", "en_cours")
    .maybeSingle();
  return data;
}

async function rejoindre(sessionId, pseudo) {
  const { error } = await sbClient.from("participants").insert({ session_id: sessionId, pseudo });
  return !error;
}


// ==========================================
// 2. ACTUALITÉS & AGENDA ÉCONOMIQUE (Page d'accueil)
// ==========================================
async function fetchFrenchNews() {
    const newsContainer = document.getElementById('news-container');
    if (!newsContainer) return;

    newsContainer.innerHTML = '<p class="loading-text" style="color: #94A3B8;"><i class="fa-solid fa-spinner fa-spin"></i> Chargement des actualités...</p>';

    try {
        const response = await fetch('/api/news');
        if (!response.ok) throw new Error('HTTP ' + response.status);

        const xmlText = await response.text();
        const xmlDoc = new DOMParser().parseFromString(xmlText, 'text/xml');
        const items = xmlDoc.querySelectorAll('item');

        if (items.length === 0) throw new Error('Aucun article trouvé');

        let html = '';
        for (let i = 0; i < Math.min(5, items.length); i++) {
            const title = items[i].querySelector('title')?.textContent || 'Titre indisponible';
            const link = items[i].querySelector('link')?.textContent || '#';
            const pubDate = items[i].querySelector('pubDate')?.textContent;

            const dateObj = pubDate ? new Date(pubDate) : new Date();
            const date = dateObj.toLocaleDateString('fr-FR');

            html += `
                <div class="news-article" style="margin-bottom: 15px; border-bottom: 1px solid #2A2E39; padding-bottom: 10px;">
                    <h3 style="font-size: 16px; margin-bottom: 5px;">
                        <a href="${link}" target="_blank" rel="noopener" style="color: var(--color-primary, #3B82F6); text-decoration: none;">
                            ${title}
                        </a>
                    </h3>
                    <div style="font-size: 12px; color: #94A3B8;">Publié le ${date}</div>
                </div>
            `;
        }
        newsContainer.innerHTML = html;
        if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
    } catch (error) {
        console.error('Erreur RSS :', error);
        newsContainer.innerHTML = '<p style="color: #EF4444; font-size: 0.9rem;">Impossible de charger les actualités.</p>';
        if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
    }
}

function initTradingViewCalendar() {
    const container = document.getElementById('tv-eco-calendar');
    if (!container) return;

    const r = typeof lireReglages === 'function' ? lireReglages() : { theme: 'sombre', langue: 'fr' };
    const colorTheme = r.theme === 'clair' ? 'light' : 'dark';
    const locale = r.langue === 'en' ? 'en' : 'fr';
    const stateKey = `${colorTheme}-${locale}`;

    if (container.dataset.tvState === stateKey) return;
    container.dataset.tvState = stateKey;

    container.innerHTML = '<div class="tradingview-widget-container__widget"></div>';

    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-events.js';
    script.async = true;
    script.textContent = JSON.stringify({
        colorTheme: colorTheme,
        isTransparent: true,
        width: "100%",
        height: "420",
        locale: locale,
        importanceFilter: "0,1",
        countryFilter: "us,eu,fr,de,gb"
    });

    container.appendChild(script);
}

// ==========================================
// 3. SIMULATEUR DE MARCHÉ (Effet Flash & Temps Réel Yahoo)
// ==========================================
let marketInterval;
let isLive = false;

function formatVariation(valeur) {
    const isPositive = valeur.startsWith('+');
    return `<span class="${isPositive ? 'positive' : 'negative'}">${valeur}</span>`;
}

function flashElement(element, isUp) {
    const flashClass = isUp ? 'flash-up' : 'flash-down';
    element.classList.remove('flash-up', 'flash-down');
    void element.offsetWidth;
    element.classList.add(flashClass);
    setTimeout(() => element.classList.remove(flashClass), 1000);
}

function tickMarket() {
    if (!isLive) return;
    const changeElements = document.querySelectorAll('.change-up, .change-down');
    const elementsToTick = Array.from(changeElements).sort(() => 0.5 - Math.random()).slice(0, 3);

    elementsToTick.forEach(el => {
        let value = parseFloat(el.innerText.trim().replace(/[^0-9.-]+/g, ""));
        if (!isNaN(value)) {
            let variation = (Math.random() * 0.1) - 0.05;
            let newValue = (value + variation).toFixed(2);
            let isPositive = newValue >= 0;
            el.innerText = (isPositive ? '+' : '') + newValue + '%';
            el.className = isPositive ? 'change-up' : 'change-down';
            flashElement(el, isPositive);
        }
    });
}

function applyLiveQuotes(quotes) {
    if (!quotes || Object.keys(quotes).length === 0) return;

    if (marketInterval) {
        clearInterval(marketInterval);
        isLive = false;
    }

    ['actions', 'indices', 'devises'].forEach(categorie => {
        (marketData[categorie] || []).forEach(item => {
            const q = quotes[item.ticker];
            if (!q) return;

            const oldPrice = item.prix;
            item.prix = q.price;
            item.hist['1J'] = (q.changePct >= 0 ? '+' : '') + q.changePct.toFixed(2) + '%';
            if (q.peRatio && item.per) item.per = String(q.peRatio);

            const safeTicker = String(item.ticker).replace(/[^A-Za-z0-9]/g, '-');
            const card = document.getElementById(`trader-${safeTicker}`);
            if (card) {
                const priceEl = card.querySelector('.stock-card__price');
                if (priceEl) {
                    priceEl.textContent = `${formatPrice(item.prix)} ${item.devise}`;
                    if (oldPrice !== item.prix) flashElement(priceEl, item.prix > oldPrice);
                }
            }
        });
    });

    [
        ['actions-container-TEI', marketData.actions],
        ['indices-container', marketData.indices],
        ['devises-container', marketData.devises]
    ].forEach(([id, list]) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = list.map(createCard).join('');
    });

    if (typeof refreshWatchlistStars === 'function') refreshWatchlistStars();
    if (typeof window.renderHomeWorkspace === 'function') window.renderHomeWorkspace();
    if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
}

async function syncYahooMarketData() {
    try {
        const res = await fetch('/api/market/all');
        if (!res.ok) return;
        const json = await res.json();
        if (json.success && json.quotes) applyLiveQuotes(json.quotes);
    } catch (err) {
        console.warn('Synchronisation Yahoo ignorée (mode secours actif) :', err);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (typeof io !== 'undefined') {
        const marketSocket = io();
        marketSocket.on('market:update', applyLiveQuotes);
    }
});

// =======================
// Page Trader & Investir
// =======================

const marketData = {
    actions: [
        { nom: "Apple Inc.", ticker: "AAPL", prix: 175.50, devise: "$", hist: { "1J": "+1.2%", "7J": "+3.5%", "1M": "-2.1%", "6M": "+12.4%" },
            desc: "Apple conçoit, fabrique et commercialise des smartphones, ordinateurs et tablettes à l'échelle mondiale.",
            cap: "2 800 Md", res: "97.0 Md", resEvol: "+5.2%",
            div: "0.96 (0.5%)", divEvol: "+4.1%", per: "28.5", ratio: "0.12",
            chartData: [150, 155, 152, 160, 165, 162, 170, 175.50] },
        { nom: "LVMH", ticker: "MC.PA", prix: 840.20, devise: "€", hist: { "1J": "-0.8%", "7J": "-1.5%", "1M": "+4.2%", "6M": "+8.1%" },
            desc: "Leader mondial du luxe, LVMH possède des marques prestigieuses dans la mode, maroquinerie, parfums et spiritueux.",
            cap: "420 Md", res: "14.1 Md", resEvol: "+12.0%",
            div: "12.00 (1.4%)", divEvol: "+20.0%", per: "24.1", ratio: "0.28",
            chartData: [880, 875, 850, 860, 845, 830, 835, 840.20] },
        { nom: "TotalEnergies", ticker: "TTE", prix: 62.30, devise: "€", hist: { "1J": "+0.5%", "7J": "+2.1%", "1M": "+5.6%", "6M": "-1.2%" },
            desc: "Compagnie mondiale multi-énergies de production et de fourniture d'énergies : pétrole, biocarburants, gaz naturel et électricité.",
            cap: "155 Md", res: "20.5 Md", resEvol: "-4.2%",
            div: "3.01 (4.8%)", divEvol: "+7.1%", per: "7.5", ratio: "0.55",
            chartData: [55, 56, 58, 57, 59, 61, 60, 62.30] },
        { nom: "Microsoft", ticker: "MSFT", prix: 330.10, devise: "$", hist: { "1J": "+2.5%", "7J": "+1.1%", "1M": "+4.5%", "6M": "+15.2%" },
            desc: "Développe et prend en charge des logiciels, services, appareils et solutions à travers le monde. Leader dans le cloud.",
            cap: "2 500 Md", res: "72.7 Md", resEvol: "+11.4%",
            div: "2.72 (0.8%)", divEvol: "+9.7%", per: "34.2", ratio: "0.16",
            chartData: [300, 310, 305, 315, 320, 325, 322, 330.10] },
        { nom: "Tesla", ticker: "TSLA", prix: 210.80, devise: "$", hist: { "1J": "-1.2%", "7J": "-4.5%", "1M": "+8.2%", "6M": "-5.1%" },
            desc: "Tesla conçoit, développe, fabrique et commercialise des véhicules électriques haute performance ainsi que des solutions de stockage d'énergie solaire.",
            cap: "670 Md $", res: "12.6 Md $", resEvol: "+128.0%",
            div: "0.00 $ (0.0%)", divEvol: "0.0%", per: "53.1", ratio: "0.13",
            chartData: [230, 225, 215, 220, 212, 218, 210.80] },
        { nom: "Amazon", ticker: "AMZN", prix: 135.40, devise: "$", hist: { "1J": "+0.9%", "7J": "+2.8%", "1M": "-1.5%", "6M": "+9.4%" },
            desc: "Amazon est le leader mondial du commerce électronique, de l'informatique en nuage (AWS), du streaming numérique et de la logistique connectée.",
            cap: "1 400 Md $", res: "-2.7 Md $", resEvol: "-108.0%",
            div: "0.00 $ (0.0%)", divEvol: "0.0%", per: "105.4", ratio: "0.33",
            chartData: [125, 128, 130, 129, 132, 134, 135.40] },
        { nom: "NVIDIA", ticker: "NVDA", prix: 450.20, devise: "$", hist: { "1J": "+3.1%", "7J": "+6.2%", "1M": "+12.5%", "6M": "+45.8%" },
            desc: "NVIDIA est le pionnier du processeur graphique (GPU), révolutionnant le domaine de l'intelligence artificielle, du gaming et du calcul haute performance.",
            cap: "1 110 Md $", res: "4.3 Md $", resEvol: "-55.0%",
            div: "0.16 $ (0.04%)", divEvol: "0.0%", per: "112.5", ratio: "0.03",
            chartData: [380, 400, 395, 420, 415, 435, 450.20] },
        { nom: "Alphabet", ticker: "GOOGL", prix: 130.50, devise: "$", hist: { "1J": "+0.4%", "7J": "+1.5%", "1M": "+2.1%", "6M": "+11.2%" },
            desc: "Alphabet est la société mère de Google, spécialisée dans les services Internet, la publicité en ligne, le cloud computing et l'intelligence artificielle.",
            cap: "1 650 Md $", res: "60.0 Md $", resEvol: "-21.0%",
            div: "0.00 $ (0.0%)", divEvol: "0.0%", per: "27.6", ratio: "0.22",
            chartData: [120, 122, 125, 124, 128, 129, 130.50] }
    ],
    indices: [
        { nom: "CAC 40", ticker: "^FCHI", desc: "Principal indice boursier français : il regroupe les 40 plus grandes capitalisations cotées à Paris.", prix: 7350.45, devise: "pts", hist: { "1J": "+0.4%", "7J": "-0.2%", "1M": "+2.8%", "6M": "+5.4%" } },
        { nom: "S&P 500", ticker: "^GSPC", desc: "Indice qui suit 500 des plus grandes entreprises cotées aux États-Unis, référence du marché américain.", prix: 4500.10, devise: "pts", hist: { "1J": "+1.1%", "7J": "+2.3%", "1M": "-1.0%", "6M": "+10.2%" } },
        { nom: "NASDAQ", ticker: "^IXIC", desc: "Indice composite regroupant les sociétés cotées au NASDAQ, très orienté technologie.", prix: 14000.20, devise: "pts", hist: { "1J": "+1.5%", "7J": "+3.1%", "1M": "+2.5%", "6M": "+15.8%" } },
        { nom: "Dow Jones", ticker: "^DJI", desc: "Indice américain de 30 grandes entreprises industrielles et de services, l'un des plus anciens au monde.", prix: 34500.80, devise: "pts", hist: { "1J": "+0.2%", "7J": "+0.5%", "1M": "-0.5%", "6M": "+4.2%" } },
        { nom: "DAX", ticker: "^GDAXI", desc: "Indice phare de la bourse allemande : il suit les 40 plus grandes entreprises cotées à Francfort.", prix: 15800.60, devise: "pts", hist: { "1J": "+0.8%", "7J": "+1.2%", "1M": "+3.1%", "6M": "+7.5%" } },
        { nom: "FTSE 100", ticker: "^FTSE", desc: "Indice qui suit les 100 plus grandes capitalisations cotées à la bourse de Londres.", prix: 7400.30, devise: "pts", hist: { "1J": "-0.1%", "7J": "-0.5%", "1M": "+1.2%", "6M": "+2.1%" } },
        { nom: "Nikkei 225", ticker: "^N225", desc: "Indice de référence de la bourse de Tokyo, composé de 225 grandes entreprises japonaises.", prix: 32000.50, devise: "pts", hist: { "1J": "+1.2%", "7J": "+2.5%", "1M": "+4.8%", "6M": "+18.2%" } },
        { nom: "Hang Seng", ticker: "^HSI", desc: "Indice principal de la bourse de Hong Kong, qui suit les plus grandes entreprises qui y sont cotées.", prix: 18000.10, devise: "pts", hist: { "1J": "-1.5%", "7J": "-3.2%", "1M": "-5.5%", "6M": "-12.4%" } }
    ],
    devises: [
        { nom: "Euro / Dollar", ticker: "EUR/USD", desc: "Indique combien de dollars américains il faut pour acheter 1 euro.", prix: 1.0850, devise: "$", hist: { "1J": "-0.2%", "7J": "+0.5%", "1M": "-1.1%", "6M": "+2.3%" } },
        { nom: "Euro / Yen", ticker: "EUR/JPY", desc: "Indique combien de yens il faut pour acheter 1 euro.", prix: 158.40, devise: "¥", hist: { "1J": "+0.7%", "7J": "+1.2%", "1M": "+3.4%", "6M": "+6.8%" } },
        { nom: "Livre / Dollar", ticker: "GBP/USD", desc: "Indique combien de dollars américains il faut pour acheter 1 livre sterling.", prix: 1.2540, devise: "$", hist: { "1J": "+0.1%", "7J": "-0.4%", "1M": "+1.1%", "6M": "+3.3%" } },
        { nom: "Euro / Livre", ticker: "EUR/GBP", desc: "Indique combien de livres sterling il faut pour acheter 1 euro.", prix: 0.8650, devise: "£", hist: { "1J": "-0.1%", "7J": "+0.2%", "1M": "-0.5%", "6M": "-1.2%" } },
        { nom: "Dollar / Yen", ticker: "USD/JPY", desc: "Indique combien de yens il faut pour acheter 1 dollar américain.", prix: 145.20, devise: "¥", hist: { "1J": "+0.5%", "7J": "+1.1%", "1M": "+2.5%", "6M": "+8.4%" } },
        { nom: "Aussie / Dollar", ticker: "AUD/USD", desc: "Indique combien de dollars américains il faut pour acheter 1 dollar australien.", prix: 0.6420, devise: "$", hist: { "1J": "-0.4%", "7J": "-1.2%", "1M": "-2.1%", "6M": "-4.5%" } },
        { nom: "Euro / Suisse", ticker: "EUR/CHF", desc: "Indique combien de francs suisses il faut pour acheter 1 euro.", prix: 0.9540, devise: "CHF", hist: { "1J": "+0.2%", "7J": "+0.1%", "1M": "-0.8%", "6M": "-2.3%" } },
        { nom: "Dollar / CAD", ticker: "USD/CAD", desc: "Indique combien de dollars canadiens il faut pour acheter 1 dollar américain.", prix: 1.3520, devise: "CAD", hist: { "1J": "+0.3%", "7J": "+0.8%", "1M": "+1.5%", "6M": "+2.8%" } }
    ]
};

// ==========================================
// Mapping catégorie -> URL de destination
// ==========================================
const CATEGORY_ROUTES = {
    actions: '/trader-et-investir/actions/',
    indices: '/trader-et-investir/indices/',
    devises: '/trader-et-investir/devises/'
};

function getCategoryFromTicker(ticker) {
    const t = String(ticker || '');
    if (t.includes('/')) return 'devises';
    if (t.startsWith('^')) return 'indices';
    return 'actions';
}

function getTraderUrl(item, category) {
    const cat = category || getCategoryFromTicker(item.ticker);
    const base = CATEGORY_ROUTES[cat] || CATEGORY_ROUTES.actions;
    return `${base}#trader-${safeTickerId(item.ticker)}`;
}
function safeTickerId(ticker) {
    return String(ticker).replace(/[^A-Za-z0-9]/g, '-');
}

function genererCartesModernes(donnees, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    donnees.forEach(actif => {
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <div class="card-header">
                <span class="asset-name">${actif.nom}</span>
                <div style="display:flex; align-items:center; gap:8px;">
                    <span class="asset-ticker">${actif.ticker}</span>
                    <button type="button" class="btn-star-wl" data-wl-ticker="${actif.ticker}" title="Ajouter à la watchlist">
                        <i class="fa-regular fa-star"></i>
                    </button>
                </div>
            </div>
            <div class="price">${actif.prix.toFixed(3)} ${actif.devise}</div>
            <div class="history">
                <div><span>1 Jour:</span> ${formatVariation(actif.hist["1J"])}</div>
                <div><span>1 Mois:</span> ${formatVariation(actif.hist["1M"])}</div>
            </div>
            <a href="" class="btn-trade">Trader ${actif.ticker}</a>
        `;
        container.appendChild(card);
    });
}

function createCard(item, category) {
    const url = getTraderUrl(item, category);
    return `
        <div class="card" style="box-shadow: none !important;">
            <div class="card-header">
                <span class="asset-name">${item.nom}</span>
                <div style="display:flex; align-items:center; gap:8px;">
                    <span class="asset-ticker">${item.ticker}</span>
                    <button type="button" class="btn-star-wl" data-wl-ticker="${item.ticker}" title="Ajouter à la watchlist">
                        <i class="fa-regular fa-star"></i>
                    </button>
                </div>
            </div>
            <div class="price">${item.prix} ${item.devise}</div>
            <div class="history">
                <div><span>1J:</span> <span class="${getChangeClass(item.hist['1J'])}">${item.hist['1J']}</span></div>
                <div><span>1M:</span> <span class="${getChangeClass(item.hist['1M'])}">${item.hist['1M']}</span></div>
                <div><span>7J:</span> <span class="${getChangeClass(item.hist['7J'])}">${item.hist['7J']}</span></div>
                <div><span>6M:</span> <span class="${getChangeClass(item.hist['6M'])}">${item.hist['6M']}</span></div>
            </div>
            <a href="${url}" class="btn-trade">Trader ${item.ticker}</a>
        </div>
    `;
}

function getChangeClass(value) {
    return value.startsWith('+') ? 'change-up' : 'change-down';
}

function initialiserCarrousels() {
    document.querySelectorAll('.prev-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const track = document.getElementById(btn.getAttribute('data-target'));
            if (track) track.scrollBy({ left: -320, behavior: 'smooth' });
        });
    });
    document.querySelectorAll('.next-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const track = document.getElementById(btn.getAttribute('data-target'));
            if (track) track.scrollBy({ left: 320, behavior: 'smooth' });
        });
    });
}

document.querySelectorAll('.carousel-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const targetId = e.target.getAttribute('data-target');
        const track = document.getElementById(targetId);
        if (track) {
            const scrollAmount = e.target.classList.contains('prev-btn') ? -320 : 320;
            track.scrollBy({ left: scrollAmount, behavior: 'smooth' });
        }
    });
});

// ===================================
// Page Trader & Investir /=> Actions
// ===================================

const actionsIndex = {};

const DEFAULT_PERIOD = '1y';

function getSeries(chartData, period) {
    if (Array.isArray(chartData)) return chartData;
    return chartData[period] || chartData[DEFAULT_PERIOD] || [];
}

const PERIOD_CONFIG = {
    '1d':  { ms: 24 * 3600e3,  format: { hour: '2-digit', minute: '2-digit' } },
    '7d':  { ms: 7 * 86400e3,  format: { weekday: 'short', day: 'numeric' } },
    '1mo': { ms: 30 * 86400e3, format: { day: 'numeric', month: 'short' } },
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
        <article class="stock-card" id="trader-${safeTickerId(action.ticker)}" data-symbol="${action.ticker}">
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
                <div class="stock-chart__canvas" id="chart-${safeTickerId(action.ticker)}">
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
            <a class="actions-nav__link" href="#trader-${String(a.ticker).replace(/[^A-Za-z0-9]/g, '-')}">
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

// ==========================================
// 4. CLASSEMENT DYNAMIQUE (Page Classement)
// ==========================================
function initLeaderboard() {
    const INITIAL_CAPITAL = 100000;
    let traders = [];
    let filteredTraders = [];
    let currentPage = 1;
    const rowsPerPage = 20;

    const formatCurrency = (val) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 }).format(val);
    const formatPercent = (val) => (val > 0 ? '+' : '') + new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(val) + ' %';

    async function fetchRealLeaderboard() {
        try {
            const response = await fetch('/api/leaderboard');
            if (!response.ok) throw new Error("HTTP erreur");
            processData(await response.json());
        } catch (error) {
            processData([]);
        }
    }

    function processData(rawData) {
        rawData.forEach(p => {
            p.gain = p.value - INITIAL_CAPITAL;
            p.perf = (p.gain / INITIAL_CAPITAL) * 100;
        });
        rawData.sort((a, b) => b.value - a.value);
        rawData.forEach((p, i) => p.rank = i + 1);

        traders = rawData;
        filteredTraders = [...traders];
        updateUI();
    }

    function updateUI() {
        const count = filteredTraders.length;
        const countText = count <= 1 ? `${count} participant` : `${count} participants`;
        document.getElementById('global-count-subtitle').innerText = countText;
        document.getElementById('total-results').innerText = countText;
        renderTop3(count);
        renderTable(count);
    }

    function renderTop3(count) {
        const top3Section = document.getElementById('top3-section');
        if (!top3Section) return;
        top3Section.innerHTML = '';
        if (count === 0) { top3Section.classList.add('hidden'); return; }
        
        top3Section.classList.remove('hidden');
        filteredTraders.slice(0, 3).forEach((p, i) => {
            const color = ['gold', 'silver', 'bronze'][i];
            const perfClass = p.perf > 0 ? 'change-up' : (p.perf < 0 ? 'change-down' : '');
            top3Section.innerHTML += `
                <div class="top3-card">
                    <div class="top3-rank text-${color}">#${p.rank}</div>
                    <div class="top3-data">
                        <div class="top3-name">${p.name}</div>
                        <div class="top3-val num-font">${formatCurrency(p.value)}</div>
                        <div class="top3-perf ${perfClass}">${formatPercent(p.perf)}</div>
                    </div>
                </div>`;
        });
    }

    function renderTable(count) {
        const tbody = document.getElementById('leaderboard-body');
        const emptyState = document.getElementById('empty-state');
        const tableInfo = document.getElementById('page-range');
        const tableHeader = document.querySelector('thead');
        
        if (!tbody) return;
        tbody.innerHTML = '';
        if (count === 0) {
            emptyState.classList.remove('hidden');
            tableHeader.classList.add('hidden');
            tableInfo.innerText = '0-0';
            updatePaginationButtons();
            return;
        }
        
        emptyState.classList.add('hidden');
        tableHeader.classList.remove('hidden');

        const startIdx = (currentPage - 1) * rowsPerPage;
        const endIdx = Math.min(startIdx + rowsPerPage, count);
        tableInfo.innerText = `${startIdx + 1}–${endIdx}`;

        filteredTraders.slice(startIdx, endIdx).forEach(p => {
            const tr = document.createElement('tr');
            const perfClass = p.perf > 0 ? 'change-up' : (p.perf < 0 ? 'change-down' : '');
            tr.innerHTML = `
                <td class="text-left text-secondary">#${p.rank}</td>
                <td class="text-left font-medium">${p.name}</td>
                <td class="num-font ${perfClass}">${formatPercent(p.perf)}</td>
                <td class="num-font">${formatCurrency(p.value)}</td>
                <td class="num-font ${perfClass}">${p.gain > 0 ? '+' : ''}${formatCurrency(p.gain)}</td>
                <td class="num-font text-secondary">${p.positions}</td>
            `;
            tbody.appendChild(tr);
        });
        updatePaginationButtons();
    }

    function updatePaginationButtons() {
        const prev = document.getElementById('btn-prev');
        const next = document.getElementById('btn-next');
        if (!prev || !next) return;
        const totalPages = Math.ceil(filteredTraders.length / rowsPerPage);
        prev.disabled = currentPage === 1;
        next.disabled = currentPage === totalPages || totalPages === 0;
    }

    document.getElementById('trader-search')?.addEventListener('input', (e) => {
        filteredTraders = traders.filter(t => t.name.toLowerCase().includes(e.target.value.toLowerCase()));
        currentPage = 1;
        updateUI();
    });

    document.getElementById('btn-prev')?.addEventListener('click', () => { if (currentPage > 1) { currentPage--; renderTable(filteredTraders.length); } });
    document.getElementById('btn-next')?.addEventListener('click', () => { if (currentPage < Math.ceil(filteredTraders.length / rowsPerPage)) { currentPage++; renderTable(filteredTraders.length); } });

    fetchRealLeaderboard();
}

// ==========================================
// 5. GESTION DE L'ESPACE ADMIN (Sessions, Codes & MDP Étudiants)
// ==========================================

async function loginProf(password) {
    try {
        const res = await fetch('/api/auth/admin-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password })
        });
        const data = await res.json().catch(() => null);
        
        if (res.ok && data && data.success) {
            sessionStorage.setItem('tradelab_admin_token', data.token);
            return { ok: true };
        }
        
        return { ok: false, message: (data && data.message) || "Identifiants incorrects." };
    } catch (err) {
        console.error(err);
        return { ok: false, message: "Erreur de communication avec le serveur." };
    }
}

async function adminFetch(url, options = {}) {
    const token = sessionStorage.getItem('tradelab_admin_token');
    const res = await fetch(url, {
        ...options,
        headers: { ...(options.headers || {}), 'Authorization': 'Bearer ' + token }
    });
    if (res.status === 401 || res.status === 403) {
        sessionStorage.removeItem('tradelab_admin_token');
        window.location.href = '../connexion/'; 
    }
    return res;
}

function openResetStudentPwdModal(prefillEtu = '') {
    let modal = document.getElementById('reset-student-pwd-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'reset-student-pwd-modal';
        modal.style.cssText = 'position: fixed; inset: 0; background: rgba(0,0,0,0.7); display: flex; align-items: center; justify-content: center; z-index: 10000; padding: 20px;';
        modal.innerHTML = `
            <div style="background: #151924; border: 1px solid #2A2E39; border-radius: 12px; padding: 24px; width: 100%; max-width: 420px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
                    <h3 style="color: #fff; margin: 0; font-size: 1.15rem;">
                        <i class="fa-solid fa-key" style="color: #22C55E; margin-right: 8px;"></i>Réinitialiser un mot de passe
                    </h3>
                    <button type="button" id="close-reset-pwd-modal" style="background: none; border: none; color: #94A3B8; font-size: 1.2rem; cursor: pointer;">&times;</button>
                </div>
                <form id="reset-student-pwd-form">
                    <div style="margin-bottom: 14px;">
                        <label style="display: block; color: #CBD5E1; font-size: 0.85rem; margin-bottom: 6px;">Numéro étudiant (8 chiffres)</label>
                        <input type="text" id="reset-etu-input" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" placeholder="Ex : 12402285" required
                               style="width: 100%; padding: 10px 12px; border-radius: 8px; border: 1px solid #2A2E39; background: #0E1117; color: #fff;">
                    </div>
                    <div style="margin-bottom: 18px;">
                        <label style="display: block; color: #CBD5E1; font-size: 0.85rem; margin-bottom: 6px;">Nouveau mot de passe</label>
                        <input type="text" id="reset-new-pwd-input" minlength="4" placeholder="4 caractères minimum (ex : 1234)" required
                               style="width: 100%; padding: 10px 12px; border-radius: 8px; border: 1px solid #2A2E39; background: #0E1117; color: #fff;">
                    </div>
                    <div style="display: flex; gap: 10px; justify-content: flex-end;">
                        <button type="button" id="cancel-reset-pwd-btn" class="btn-outline" style="padding: 8px 14px;">Annuler</button>
                        <button type="submit" id="confirm-reset-pwd-btn" class="btn-primary" style="padding: 8px 16px;">Enregistrer</button>
                    </div>
                </form>
            </div>
        `;
        document.body.appendChild(modal);

        const closeModal = () => modal.classList.add('hidden');
        modal.querySelector('#close-reset-pwd-modal').addEventListener('click', closeModal);
        modal.querySelector('#cancel-reset-pwd-btn').addEventListener('click', closeModal);
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

        modal.querySelector('#reset-student-pwd-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const etu = modal.querySelector('#reset-etu-input').value.replace(/\s+/g, '');
            const newPassword = modal.querySelector('#reset-new-pwd-input').value;
            const submitBtn = modal.querySelector('#confirm-reset-pwd-btn');

            submitBtn.disabled = true;
            submitBtn.textContent = 'Enregistrement...';

            try {
                const res = await adminFetch(`/api/admin/students/${encodeURIComponent(etu)}/reset-password`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ newPassword })
                });
                const data = await res.json();
                if (res.ok && data.success) {
                    alert(`✅ ${data.message}`);
                    modal.querySelector('#reset-student-pwd-form').reset();
                    closeModal();
                } else {
                    alert(`❌ ${data.message || "Erreur lors de la réinitialisation."}`);
                }
            } catch (err) {
                alert("Erreur de communication avec le serveur.");
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Enregistrer';
            }
        });
    }

    modal.querySelector('#reset-etu-input').value = prefillEtu;
    modal.querySelector('#reset-new-pwd-input').value = '';
    modal.classList.remove('hidden');
    (prefillEtu ? modal.querySelector('#reset-new-pwd-input') : modal.querySelector('#reset-etu-input')).focus();
}

function initAdminSessions() {
    const container = document.getElementById('sessions-container');
    if (!container) return;

    const createModal = document.getElementById('create-modal');
    const openModalBtn = document.getElementById('open-modal-btn');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const sessionForm = document.getElementById('session-form');

    const today = new Date().toISOString().split('T')[0];
    const nextMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    
    const startDateInput = document.getElementById('start-date');
    const endDateInput = document.getElementById('end-date');
    
    if (startDateInput && !startDateInput.value) startDateInput.value = today;
    if (endDateInput && !endDateInput.value) endDateInput.value = nextMonth;

    if (openModalBtn && createModal) {
        openModalBtn.addEventListener('click', () => createModal.classList.remove('hidden'));
    }
    if (openModalBtn && !document.getElementById('open-reset-pwd-btn')) {
        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.id = 'open-reset-pwd-btn';
        resetBtn.className = 'btn-outline';
        resetBtn.style.marginLeft = '10px';
        resetBtn.innerHTML = '<i class="fa-solid fa-key"></i> Réinitialiser un MDP';
        resetBtn.addEventListener('click', () => openResetStudentPwdModal());
        openModalBtn.parentNode.insertBefore(resetBtn, openModalBtn.nextSibling);
    }
    if (closeModalBtn && createModal) {
        closeModalBtn.addEventListener('click', () => createModal.classList.add('hidden'));
    }

    if (sessionForm) {
        sessionForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const body = {
                name: document.getElementById('session-name').value,
                startDate: startDateInput.value,
                endDate: endDateInput.value,
                initialCapital: document.getElementById('initial-capital').value
            };

            try {
                const res = await adminFetch('/api/admin/sessions', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body)
                });
                const data = await res.json();
                if (res.ok && data.success) {
                    createModal.classList.add('hidden');
                    sessionForm.reset();
                    startDateInput.value = today;
                    endDateInput.value = nextMonth;
                    loadAdminSessions();
                } else {
                    alert(data.message || "Erreur lors de la création de la session.");
                }
            } catch (err) {
                console.error("Erreur réseau :", err);
            }
        });
    }

    loadAdminSessions();
    setInterval(loadAdminSessions, 5000);
}

async function loadAdminSessions() {
    const container = document.getElementById('sessions-container');
    if (!container) return;
    try {
        const res = await adminFetch('/api/admin/sessions');
        if (!res.ok) throw new Error("Erreur de récupération");
        const sessions = await res.json();
        renderAdminSessions(sessions);
    } catch (err) {
        console.error("Erreur chargement sessions", err);
    }
}

const closedSessionIds = new Set();

function renderAdminSessions(sessions) {
    const container = document.getElementById('sessions-container');
    if (!container) return;
    container.innerHTML = '';

    const activeSessions = (sessions || []).filter(
        s => s.isActive && !closedSessionIds.has(String(s.id))
    );

    if (activeSessions.length === 0) {
        container.innerHTML = `<p class="text-secondary">Aucune session active.</p>`;
        if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
        return;
    }

    activeSessions.forEach(session => {
        const card = document.createElement('div');
        card.className = 'session-fin-card';
        card.dataset.sessionId = session.id;

        let studentsHtml = '';
        if (session.participants && session.participants.length > 0) {
            studentsHtml = session.participants.map(p => `
                <div class="student-row-item" style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                    <span><strong>${p.name}</strong> <span class="text-secondary">(${p.studentNumber || p.email || 'N/A'})</span></span>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <span class="num-font">${new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(p.value)}</span>
                        ${p.studentNumber ? `
                        <button type="button" class="btn-outline reset-etu-btn" data-etu="${p.studentNumber}" title="Réinitialiser le mot de passe" style="padding: 3px 7px; font-size: 0.75rem;">
                            <i class="fa-solid fa-key"></i>
                        </button>` : ''}
                    </div>
                </div>
            `).join('');
        } else {
            studentsHtml = `<div class="text-secondary" style="font-size: 0.85rem; text-align: center; padding: 10px 0;">Aucun élève inscrit pour le moment.</div>`;
        }

        card.innerHTML = `
            <div>
                <div class="session-fin-top">
                    <div>
                        <h3 class="session-fin-name">${session.name}</h3>
                        <span class="session-fin-dates">Du ${session.startDate} au ${session.endDate}</span>
                    </div>
                    <span class="level-badge expert">Active</span>
                </div>

                <div class="session-code-display">
                    <div>
                        <span class="session-code-label">Code d'accès unique</span>
                        <span class="session-code-val">${session.code}</span>
                    </div>
                    <button class="btn-outline copy-btn" data-code="${session.code}" style="padding: 6px 12px; font-size: 0.8rem;">
                        <i class="fa-solid fa-copy"></i> Copier
                    </button>
                </div>

                <div style="margin-bottom: 12px; font-size: 0.9rem; font-weight: 500; color: #fff; display: flex; justify-content: space-between;">
                    <span>Participants inscrits</span>
                    <strong>${session.participants ? session.participants.length : 0}</strong>
                </div>
                
                <div class="session-students-box">
                    <div class="student-mini-list">
                        ${studentsHtml}
                    </div>
                </div>
            </div>

            <div style="margin-top: 20px; border-top: 1px solid var(--border-color); padding-top: 12px; display: flex; justify-content: flex-end;">
                <button class="btn-danger-outline close-session-btn" data-id="${session.id}" style="padding: 6px 12px; font-size: 0.8rem;">Clôturer la session</button>
            </div>
        `;

        const copyBtn = card.querySelector('.copy-btn');
        if (copyBtn) {
            copyBtn.addEventListener('click', () => {
                const codeToCopy = copyBtn.getAttribute('data-code');
                navigator.clipboard.writeText(codeToCopy);
                alert(`Code ${codeToCopy} copié dans le presse-papier !`);
            });
        }

        const closeBtn = card.querySelector('.close-session-btn');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                closeSession(closeBtn.getAttribute('data-id'));
            });
        }

        card.querySelectorAll('.reset-etu-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                openResetStudentPwdModal(btn.getAttribute('data-etu'));
            });
        });

        container.appendChild(card);
    });
}

async function closeSession(id) {
    if (!confirm("Voulez-vous vraiment clôturer cette session ?")) return;

    try {
        const res = await adminFetch(`/api/admin/sessions/${id}/close`, { method: 'POST' });
        if (!res.ok) {
            alert("Erreur lors de la clôture de la session.");
            return;
        }

        closedSessionIds.add(String(id));
        const card = document.querySelector(`.session-fin-card[data-session-id="${id}"]`);
        if (card) card.remove();

        const container = document.getElementById('sessions-container');
        if (container && container.children.length === 0) {
            container.innerHTML = `<p class="text-secondary">Aucune session active.</p>`;
        }

        loadAdminSessions();
    } catch (err) {
        console.error("Erreur fermeture session", err);
    }
}

// ==========================================
// AFFICHAGE EN DIRECT POUR LE PROFESSEUR
// ==========================================
async function loadLivePortfolios() {
    const tbody = document.getElementById('live-students-body');
    if (!tbody) return;

    try {
        const res = await adminFetch('/api/admin/live-portfolios');
        const data = await res.json();

        if (res.ok && data.success) {
            tbody.innerHTML = '';

            if (data.participants.length === 0) {
                tbody.innerHTML = '<tr><td colspan="3" style="text-align: center; color: #94A3B8; padding: 10px;">Aucun élève actuellement connecté.</td></tr>';
                return;
            }

            data.participants.forEach(p => {
                const tr = document.createElement('tr');
                tr.style.borderBottom = '1px solid #2A2E39';
                tr.innerHTML = `
                    <td style="padding: 10px;"><strong>${p.name}</strong></td>
                    <td style="padding: 10px;">${new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(p.cash)}</td>
                    <td style="padding: 10px; color: var(--color-primary);">${new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(p.value)}</td>
                `;
                tbody.appendChild(tr);
            });
        }
    } catch (err) {
        console.error("Erreur chargement portefeuilles en direct", err);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const adminToken = sessionStorage.getItem('tradelab_admin_token');
    const liveBody = document.getElementById('live-students-body');

    if (adminToken && liveBody && typeof io !== 'undefined') {
        const socket = io();
        loadLivePortfolios();
        socket.on('update_prof_dashboard', () => {
            loadLivePortfolios();
        });
    }
});

// ==========================================
// 6. FONCTION : GESTION DE L'AFFICHAGE DU PROFIL (Menu déroulant)
// ==========================================
function updateAuthUI() {
    const loginBtn = document.querySelector('.nav-auth button, .nav-auth a')
        || Array.from(document.querySelectorAll('a, button, .btn')).find(el =>
            ['connexion', 'se connecter', 'log in'].includes(el.textContent.trim().toLowerCase())
        );

    if (!loginBtn) return;

    const adminToken = sessionStorage.getItem('tradelab_admin_token');
    const studentToken = localStorage.getItem('tradelab_token');
    const studentDataStr = localStorage.getItem('tradelab_participant');
    const accountDataStr = localStorage.getItem('tradelab_student_account');

    let pseudo = "";
    let subLabel = "";
    let role = "";
    let initials = "";

    if (adminToken) {
        role = "admin";
        pseudo = "Professeur";
        subLabel = "Administrateur";
        initials = "PR";
    } else if (studentToken && studentDataStr) {
        role = "student";
        try {
            const part = JSON.parse(studentDataStr);
            const acc = accountDataStr ? JSON.parse(accountDataStr) : null;
            pseudo = acc ? acc.name : part.name;
            subLabel = acc ? `Étu : ${acc.studentNumber}` : "Élève (Simulation)";
            initials = pseudo.substring(0, 2).toUpperCase();
        } catch (e) {}
    } else if (accountDataStr) {
        role = "student_account";
        try {
            const acc = JSON.parse(accountDataStr);
            pseudo = acc.name;
            subLabel = `Étu : ${acc.studentNumber}`;
            initials = pseudo.substring(0, 2).toUpperCase();
        } catch (e) {}
    }

    if (role) {
        loginBtn.style.display = 'none';

        const profileContainer = document.createElement('div');
        profileContainer.style.position = 'relative';
        profileContainer.style.display = 'inline-block';
        profileContainer.style.marginLeft = '15px';

        const linkStyle = "display: block; padding: 10px; color: white; text-decoration: none; border-radius: 6px; font-size: 0.9rem; transition: 0.2s; margin-bottom: 2px;";
        const hoverFx = "onmouseover=\"this.style.background='#2A2E39'\" onmouseout=\"this.style.background='transparent'\"";

        let menuLinks = "";
        if (role === 'admin') {
            menuLinks = `
                <a href="/admin/sessions/" style="${linkStyle}" ${hoverFx}>
                    <i class="fa-solid fa-gauge" style="margin-right: 8px; width: 16px; text-align: center;"></i> Espace Professeur
                </a>
            `;
        } else {
            menuLinks = `
                <a href="/rejoindre/" style="${linkStyle}" ${hoverFx}>
                    <i class="fa-solid fa-layer-group" style="margin-right: 8px; width: 16px; text-align: center;"></i> Mes Sessions
                </a>
                ${role === 'student' ? `
                <a href="/portefeuille/index.html" style="${linkStyle}" ${hoverFx}>
                    <i class="fa-solid fa-wallet" style="margin-right: 8px; width: 16px; text-align: center;"></i> Mon Portefeuille
                </a>` : ''}
                <a href="/parametre/parametre.html" style="${linkStyle}" ${hoverFx}>
                    <i class="fa-solid fa-gear" style="margin-right: 8px; width: 16px; text-align: center;"></i> Paramètres
                </a>
            `;
        }

        profileContainer.innerHTML = `
            <div class="profile-circle" style="width: 40px; height: 40px; border-radius: 50%; background: #22C55E; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: bold; cursor: pointer; user-select: none; box-shadow: 0 2px 10px rgba(34, 197, 94, 0.2);">
                ${initials}
            </div>
            <div class="profile-dropdown" style="display: none; position: absolute; right: 0; top: 50px; background: #151924; border: 1px solid #2A2E39; border-radius: 8px; width: 220px; box-shadow: 0 10px 25px rgba(0,0,0,0.5); z-index: 9999; padding: 10px;">
                <div style="padding: 10px; border-bottom: 1px solid #2A2E39; margin-bottom: 5px;">
                    <strong style="color: white; display: block; font-size: 1rem;">${pseudo}</strong>
                    <span style="font-size: 0.8rem; color: #94A3B8;">${subLabel}</span>
                </div>
                
                ${menuLinks}
                
                <div style="height: 1px; background: #2A2E39; margin: 5px 0;"></div>
                
                <button id="logout-btn" style="${linkStyle} width: 100%; text-align: left; background: transparent; border: none; color: #EF4444; cursor: pointer; font-family: inherit;" ${hoverFx}>
                    <i class="fa-solid fa-arrow-right-from-bracket" style="margin-right: 8px; width: 16px; text-align: center;"></i> Déconnexion
                </button>
            </div>
        `;

        loginBtn.parentNode.insertBefore(profileContainer, loginBtn.nextSibling);

        const circle = profileContainer.querySelector('.profile-circle');
        const dropdown = profileContainer.querySelector('.profile-dropdown');
        
        circle.addEventListener('click', (e) => {
            e.stopPropagation();
            dropdown.style.display = dropdown.style.display === 'none' ? 'block' : 'none';
        });

        document.addEventListener('click', () => {
            dropdown.style.display = 'none';
        });

        const logoutBtn = profileContainer.querySelector('#logout-btn');
        logoutBtn.addEventListener('click', () => {
            sessionStorage.removeItem('tradelab_admin_token');
            localStorage.removeItem('tradelab_account_token');
            localStorage.removeItem('tradelab_student_account');
            localStorage.removeItem('tradelab_token');
            localStorage.removeItem('tradelab_participant');
            localStorage.removeItem('tradelab_active_session_id');
            localStorage.removeItem('tradelab_active_session_name');
            window.location.href = '/index.html'; 
        });
    }
}

// ==========================================
// 7. INITIALISATION GLOBALE DU SITE
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    updateAuthUI();
    traduirePage(lireReglages().langue);
    fetchFrenchNews();
    initTradingViewCalendar();
    syncYahooMarketData();
    setInterval(syncYahooMarketData, 60000);
    isLive = true;
    marketInterval = setInterval(tickMarket, 2000);
    
    // --- Carrousels TEI (page trader-et-investir) ---
    const actionsContainerTEI   = document.getElementById('actions-container-TEI');
    const indicesContainerTEI   = document.getElementById('indices-container-TEI');
    const devisesContainerTEI   = document.getElementById('devises-container-TEI');
    const indicesContainer      = document.getElementById('indices-container');
    const devisesContainer      = document.getElementById('devises-container');

    if (actionsContainerTEI) actionsContainerTEI.innerHTML = marketData.actions.map(a => createCard(a, 'actions')).join('');
    if (indicesContainerTEI) indicesContainerTEI.innerHTML = marketData.indices.map(i => createCard(i, 'indices')).join('');
    if (devisesContainerTEI) devisesContainerTEI.innerHTML = marketData.devises.map(d => createCard(d, 'devises')).join('');
    if (indicesContainer)    indicesContainer.innerHTML    = marketData.indices.map(i => createCard(i, 'indices')).join('');
    if (devisesContainer)    devisesContainer.innerHTML    = marketData.devises.map(d => createCard(d, 'devises')).join('');

    // --- Page actions (détail) ---
    const actionsContainer = document.getElementById('actions-container');
    if (actionsContainer) {
        actionsContainer.innerHTML = marketData.actions.map(createCardHTML).join('');
        if (typeof cardsHTML !== 'undefined') actionsContainer.innerHTML += cardsHTML;
        buildActionsNav(marketData.actions);
    }

    // --- Pages indices / devises (détail) ---
    const indicesDetail = document.getElementById('indices-detail-container');
    if (indicesDetail) {
        indicesDetail.innerHTML = marketData.indices.map(createCardHTML).join('');
        buildActionsNav(marketData.indices);
    }
    const devisesDetail = document.getElementById('devises-detail-container');
    if (devisesDetail) {
        devisesDetail.innerHTML = marketData.devises.map(createCardHTML).join('');
        buildActionsNav(marketData.devises);
    }

    // ------------------------------------

    traduirePage(lireReglages().langue);
    initialiserCarrousels();

    if (document.getElementById('leaderboard-body')) {
        initLeaderboard();
    }
    if (document.getElementById('sessions-container')) {
        initAdminSessions();
    }
    if (document.getElementById('tableCurrentStock')) {
        initPortfolio();
    }

    const navLogoBtn = document.getElementById('nav-logo-btn');
    if (navLogoBtn) {
        navLogoBtn.addEventListener('click', () => window.location.href = '/index.html');
    }

    const btnLoginNav = document.getElementById('btn-login-nav');
    if (btnLoginNav) {
        btnLoginNav.addEventListener('click', () => window.location.href = '/rejoindre/');
    }

    const toggleBtn = document.getElementById('toggle-password');
    const passwordInput = document.getElementById('password');
    if (toggleBtn && passwordInput) {
        toggleBtn.addEventListener('click', () => {
            const type = passwordInput.type === 'password' ? 'text' : 'password';
            passwordInput.type = type;
            const icon = toggleBtn.querySelector('i');
            if (type === 'text') {
                icon.classList.remove('fa-eye');
                icon.classList.add('fa-eye-slash');
            } else {
                icon.classList.remove('fa-eye-slash');
                icon.classList.add('fa-eye');
            }
        });
    }

    const profForm = document.getElementById('prof-form');
    if (profForm) {
        const champ = document.getElementById('password-field');
        const erreur = document.getElementById('password-error');
        const bouton = document.getElementById('submit-btn');

        profForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            champ.classList.remove('has-error');
            erreur.innerText = '';
            
            bouton.disabled = true;
            bouton.innerText = 'Connexion...';

            let result;
            try {
                result = await loginProf(passwordInput.value);
            } catch (err) {
                console.error(err);
                result = { ok: false, message: "Erreur serveur." };
            }

            if (result && result.ok) {
                window.location.href = '/admin/sessions/';
            } else {
                erreur.innerText = result ? result.message : "Identifiants incorrects.";
                champ.classList.add('has-error');
                
                bouton.disabled = false;
                bouton.innerText = "Accéder à l'espace professeur";
            }
        });
    }
});

// ==========================================
// 8. PARCOURS ÉLÈVE : NUMÉRO ÉTU (8 CHIFFRES) + MDP & SESSIONS REJOINTES
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    const authBox = document.getElementById('student-auth-box');
    const sessionsHub = document.getElementById('student-sessions-hub');
    if (!authBox || !sessionsHub) return;

    const errorAlert = document.getElementById('auth-error-alert');
    const errorMessage = document.getElementById('auth-error-message');

    const tabLogin = document.getElementById('tab-login');
    const tabRegister = document.getElementById('tab-register');
    const loginForm = document.getElementById('student-login-form');
    const registerForm = document.getElementById('student-register-form');

    const joinedList = document.getElementById('joined-sessions-list');
    const joinNewCodeForm = document.getElementById('join-new-code-form');
    const hubLogoutBtn = document.getElementById('hub-logout-btn');

    const formatEuro = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n || 0);

    function isValidStudentNumber(num) {
        return /^[12](1[89]|2[0-7])\d{5}$/.test(String(num || '').replace(/\s+/g, ''));
    }

    function showError(msg) {
        errorMessage.textContent = msg;
        errorAlert.classList.remove('hidden');
    }

    function clearError() {
        errorAlert.classList.add('hidden');
    }

    function resetToStudentLogin(msg) {
        localStorage.removeItem('tradelab_account_token');
        localStorage.removeItem('tradelab_student_account');
        sessionsHub.classList.add('hidden');
        authBox.classList.remove('hidden');
        if (msg) showError(msg);
    }

    tabLogin.addEventListener('click', () => {
        clearError();
        loginForm.classList.remove('hidden');
        registerForm.classList.add('hidden');
        tabLogin.className = 'btn-primary';
        tabRegister.className = 'btn-outline';
    });

    tabRegister.addEventListener('click', () => {
        clearError();
        registerForm.classList.remove('hidden');
        loginForm.classList.add('hidden');
        tabRegister.className = 'btn-primary';
        tabLogin.className = 'btn-outline';
    });

    function activateSessionAndRedirect(data) {
        localStorage.setItem('tradelab_active_session_id', data.sessionId);
        localStorage.setItem('tradelab_active_session_name', data.sessionName);
        localStorage.setItem('tradelab_participant', JSON.stringify(data.participant));
        localStorage.setItem('tradelab_token', data.token);
        window.location.href = '../index.html';
    }

    function renderJoinedSessions(sessions) {
        const activeSessionId = localStorage.getItem('tradelab_active_session_id');
        joinedList.innerHTML = '';

        if (!sessions || sessions.length === 0) {
            joinedList.innerHTML = `
                <p style="color: #94A3B8; font-size: 0.9rem; background: #0E1117; padding: 14px; border-radius: 8px;">
                    Vous n'avez encore rejoint aucune session. Entrez le code donné par votre professeur ci-dessous.
                </p>
            `;
            return;
        }

        sessions.forEach(s => {
            const isCurrent = String(s.sessionId) === String(activeSessionId);
            const card = document.createElement('div');
            card.style.cssText = 'display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; background: #0E1117; border: 1px solid #2A2E39; border-radius: 10px; padding: 14px 16px;';

            card.innerHTML = `
                <div>
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                        <strong style="color: #fff; font-size: 1rem;">${s.sessionName}</strong>
                        <span style="font-size: 0.75rem; padding: 2px 8px; border-radius: 999px; background: ${s.isActive ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)'}; color: ${s.isActive ? '#22C55E' : '#EF4444'};">
                            ${s.isActive ? 'Active' : 'Clôturée'}
                        </span>
                        ${isCurrent ? '<span style="font-size: 0.75rem; color: #3B82F6;">(Session en cours)</span>' : ''}
                    </div>
                    <div style="color: #94A3B8; font-size: 0.85rem;">
                        Du ${s.startDate} au ${s.endDate} • Portefeuille : <strong style="color: #fff;">${formatEuro(s.currentValue)}</strong>
                    </div>
                </div>
                <div>
                    ${s.isActive
                        ? `<button type="button" class="btn-primary resume-session-btn" data-session-id="${s.sessionId}" style="padding: 8px 16px; border-radius: 8px; cursor: pointer;">
                             Reprendre <i class="fa-solid fa-arrow-right"></i>
                           </button>`
                        : `<span style="color: #64748B; font-size: 0.85rem;">Terminée</span>`
                    }
                </div>
            `;
            joinedList.appendChild(card);
        });

        joinedList.querySelectorAll('.resume-session-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                clearError();
                const sessionId = btn.dataset.sessionId;
                const accountToken = localStorage.getItem('tradelab_account_token');

                if (!accountToken || accountToken === 'undefined' || accountToken === 'null') {
                    resetToStudentLogin("Session expirée. Veuillez vous reconnecter.");
                    return;
                }

                btn.disabled = true;
                btn.textContent = 'Ouverture...';

                try {
                    const res = await fetch('/api/student/select-session', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': 'Bearer ' + accountToken
                        },
                        body: JSON.stringify({ sessionId })
                    });
                    const data = await res.json();

                    if (res.status === 401 || res.status === 403) {
                        resetToStudentLogin("Session expirée (" + (data.message || "Jeton invalide") + "). Veuillez vous reconnecter.");
                        return;
                    }

                    if (!res.ok || !data.success) {
                        showError(data.message || "Impossible de reprendre cette session.");
                        btn.disabled = false;
                        btn.textContent = 'Reprendre';
                        return;
                    }
                    activateSessionAndRedirect(data);
                } catch (err) {
                    showError("Erreur réseau.");
                    btn.disabled = false;
                }
            });
        });
    }

    function openSessionsHub(student, sessions) {
        authBox.classList.add('hidden');
        sessionsHub.classList.remove('hidden');
        document.getElementById('hub-student-welcome').textContent = `Bonjour, ${student.name}`;
        document.getElementById('hub-student-number').textContent = `Numéro étudiant : ${student.studentNumber}`;
        renderJoinedSessions(sessions);
    }

    const savedAccountToken = localStorage.getItem('tradelab_account_token');
    const savedAccountStr = localStorage.getItem('tradelab_student_account');
    if (savedAccountToken && savedAccountToken !== 'undefined' && savedAccountToken !== 'null' && savedAccountStr) {
        try {
            const student = JSON.parse(savedAccountStr);
            openSessionsHub(student, []);
            fetch('/api/student/my-sessions', {
                headers: { 'Authorization': 'Bearer ' + savedAccountToken }
            })
                .then(async r => {
                    const data = await r.json();
                    if (r.ok && data.success) {
                        renderJoinedSessions(data.sessions);
                    } else {
                        resetToStudentLogin("Veuillez vous reconnecter avec votre numéro étudiant.");
                    }
                })
                .catch(() => {});
        } catch (e) {
            resetToStudentLogin();
        }
    }

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearError();

        const studentNumber = document.getElementById('login-etu').value.replace(/\s+/g, '');
        if (!isValidStudentNumber(studentNumber)) {
            showError("Numéro étudiant invalide : renseignez vos 8 chiffres (ex : 12402285).");
            return;
        }

        const btn = document.getElementById('login-submit-btn');
        btn.disabled = true;
        btn.textContent = 'Connexion...';

        try {
            const res = await fetch('/api/student/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    studentNumber,
                    password: document.getElementById('login-pass').value
                })
            });
            const data = await res.json();
            if (!res.ok || !data.success || !data.accountToken) {
                showError(data.message || "Identifiants incorrects.");
                return;
            }
            localStorage.setItem('tradelab_account_token', data.accountToken);
            localStorage.setItem('tradelab_student_account', JSON.stringify(data.student));
            openSessionsHub(data.student, data.sessions);
        } catch (err) {
            showError("Erreur de communication avec le serveur.");
        } finally {
            btn.disabled = false;
            btn.textContent = 'Se connecter';
        }
    });

    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearError();

        const studentNumber = document.getElementById('reg-etu').value.replace(/\s+/g, '');
        if (!isValidStudentNumber(studentNumber)) {
            showError("Numéro étudiant invalide : renseignez vos 8 chiffres (ex : 12402285).");
            return;
        }

        const btn = document.getElementById('reg-submit-btn');
        btn.disabled = true;
        btn.textContent = 'Création...';

        try {
            const res = await fetch('/api/student/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    studentNumber,
                    name: document.getElementById('reg-name').value,
                    password: document.getElementById('reg-pass').value
                })
            });
            const data = await res.json();
            if (!res.ok || !data.success || !data.accountToken) {
                showError(data.message || "Impossible de créer le compte.");
                return;
            }
            localStorage.setItem('tradelab_account_token', data.accountToken);
            localStorage.setItem('tradelab_student_account', JSON.stringify(data.student));
            openSessionsHub(data.student, []);
        } catch (err) {
            showError("Erreur de communication avec le serveur.");
        } finally {
            btn.disabled = false;
            btn.textContent = 'Créer mon compte';
        }
    });

    joinNewCodeForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearError();
        const codeInput = document.getElementById('new-session-code');
        const btn = document.getElementById('join-code-btn');
        const accountToken = localStorage.getItem('tradelab_account_token');

        if (!accountToken || accountToken === 'undefined' || accountToken === 'null') {
            resetToStudentLogin("Votre session de connexion a expiré. Reconnectez-vous.");
            return;
        }

        btn.disabled = true;
        btn.textContent = 'Vérification...';

        try {
            const res = await fetch('/api/student/join-with-code', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + accountToken
                },
                body: JSON.stringify({ code: codeInput.value })
            });
            const data = await res.json();

            if (res.status === 401 || res.status === 403) {
                resetToStudentLogin("Session expirée (" + (data.message || "Jeton invalide") + "). Veuillez vous reconnecter.");
                return;
            }

            if (!res.ok || !data.success) {
                showError(data.message || "Code invalide.");
                return;
            }
            activateSessionAndRedirect(data);
        } catch (err) {
            showError("Erreur réseau.");
        } finally {
            btn.disabled = false;
            btn.textContent = 'Rejoindre';
        }
    });

    hubLogoutBtn.addEventListener('click', () => {
        localStorage.removeItem('tradelab_account_token');
        localStorage.removeItem('tradelab_student_account');
        localStorage.removeItem('tradelab_token');
        localStorage.removeItem('tradelab_participant');
        localStorage.removeItem('tradelab_active_session_id');
        localStorage.removeItem('tradelab_active_session_name');
        sessionsHub.classList.add('hidden');
        authBox.classList.remove('hidden');
    });
});


// ==========================================
// 9. PORTEFEUILLE : Gestion des graphiques et exports
// ==========================================
document.addEventListener("DOMContentLoaded", function() {
    window.addEventListener("scroll", function() {
        const scrollBtn = document.getElementById("scrollTopBtn");
        if (!scrollBtn) return;

        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        scrollBtn.style.display = scrollTop > 600 ? "flex" : "none";
    });

    function normalizeSheet(ws) {
        const clean = (s) => String(s).replace(/\s+/g, ' ').trim();
        const range = XLSX.utils.decode_range(ws['!ref']);

        for (let R = range.s.r + 1; R <= range.e.r; ++R) {
            for (let C = range.s.c; C <= range.e.c; ++C) {
                const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })];
                if (!cell || cell.v === undefined || cell.v === null) continue;

                const txt = clean(cell.v);
                let m;

                if ((m = txt.match(/^(\d{2})\/(\d{2})\/(\d{4})$/))) {
                    cell.t = 'n';
                    cell.v = Date.UTC(+m[3], +m[2] - 1, +m[1]) / 86400000 + 25569;
                    cell.z = 'dd/mm/yyyy';
                }
                else if ((m = txt.match(/^(-?[\d\s]+(?:,\d+)?)\s*([$€£])$/))) {
                    cell.t = 'n';
                    cell.v = parseFloat(m[1].replace(/\s/g, '').replace(',', '.'));
                    cell.z = '#,##0.00 "' + m[2] + '"';
                }
                else if ((m = txt.match(/^([+-]?\d+(?:,\d+)?)\s*%$/))) {
                    cell.t = 'n';
                    cell.v = parseFloat(m[1].replace(',', '.')) / 100;
                    cell.z = '+0.0%;-0.0%;0.0%';
                }
                else if (/^-?\d+$/.test(txt.replace(/\s/g, ''))) {
                    cell.t = 'n';
                    cell.v = parseInt(txt.replace(/\s/g, ''), 10);
                    cell.z = '0';
                }
                else {
                    cell.t = 's';
                    cell.v = txt;
                }

                cell.w = txt;
                delete cell.f;
            }
        }
    }

    const thinBorder = {
        top: { style: 'thin', color: { rgb: 'BFBFBF' } },
        bottom: { style: 'thin', color: { rgb: 'BFBFBF' } },
        left: { style: 'thin', color: { rgb: 'BFBFBF' } },
        right: { style: 'thin', color: { rgb: 'BFBFBF' } }
    };

    const headerStyle = {
        font: { name: 'Calibri', sz: 12, bold: true, color: { rgb: 'FFFFFF' } },
        fill: { patternType: 'solid', fgColor: { rgb: '1D6F42' } },
        alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
        border: thinBorder
    };

    const cellStyleOdd = {
        font: { name: 'Calibri', sz: 11, color: { rgb: '000000' } },
        fill: { patternType: 'solid', fgColor: { rgb: 'FFFFFF' } },
        alignment: { vertical: 'center', wrapText: true },
        border: thinBorder
    };

    const cellStyleEven = {
        font: { name: 'Calibri', sz: 11, color: { rgb: '000000' } },
        fill: { patternType: 'solid', fgColor: { rgb: 'E8F5E9' } },
        alignment: { vertical: 'center', wrapText: true },
        border: thinBorder
    };

    function formatWorksheet(ws) {
        const range = XLSX.utils.decode_range(ws['!ref']);

        for (let R = range.s.r; R <= range.e.r; ++R) {
            for (let C = range.s.c; C <= range.e.c; ++C) {
                const addr = XLSX.utils.encode_cell({ r: R, c: C });
                if (!ws[addr]) continue;

                if (R === 0) {
                    ws[addr].s = headerStyle;
                } else {
                    ws[addr].s = (R % 2 === 0) ? cellStyleEven : cellStyleOdd;
                }
            }
        }

        const colWidths = [];
        for (let C = range.s.c; C <= range.e.c; ++C) {
            let maxLen = 10;
            for (let R = range.s.r; R <= range.e.r; ++R) {
                const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })];
                if (cell && (cell.w || cell.v)) {
                    const valStr = String(cell.w || cell.v);
                    if (valStr.length > maxLen) maxLen = valStr.length;
                }
            }
            colWidths.push({ wch: Math.min(maxLen + 4, 60) });
        }
        ws['!cols'] = colWidths;

        ws['!rows'] = [{ hpt: 24 }];
        ws['!autofilter'] = { ref: ws['!ref'] };
    }

    let btnExport = document.getElementById('btnExportGlobalExcel');
    if (btnExport) {
        btnExport.addEventListener('click', function () {

            const lignes = Array.from(document.querySelectorAll('#tableCurrentStock tbody tr, #tableTradeHistory tbody tr'))
            .filter(tr => !tr.querySelector('td[colspan]'));
            if(!lignes.length){
                alert('Aucune donnée à exporter.');
                return;
            }
            let wb = XLSX.utils.book_new();
            let tableCurrent = document.getElementById('tableCurrentStock');
            let tableHistory = document.getElementById('tableTradeHistory');

            if (tableCurrent && tableHistory) {
                let wsCurrent = XLSX.utils.table_to_sheet(tableCurrent, { raw: true });
                let wsHistory = XLSX.utils.table_to_sheet(tableHistory, { raw: true });

                normalizeSheet(wsCurrent);
                normalizeSheet(wsHistory);

                formatWorksheet(wsCurrent);
                formatWorksheet(wsHistory);

                XLSX.utils.book_append_sheet(wb, wsCurrent, "Portefeuille Actuel");
                XLSX.utils.book_append_sheet(wb, wsHistory, "Historique Opérations");

                const today = new Date().toISOString().slice(0, 10);
                XLSX.writeFile(wb, "portefeuille_" + today + ".xlsx");
            }
        });
    }

    function exportTablesToPDF() {

        const lignes = Array.from(document.querySelectorAll('#tableCurrentStock tbody tr, #tableTradeHistory tbody tr'))
        .filter(tr => !tr.querySelector('td[colspan]'));
        if(!lignes.length){
            alert('Aucune donnée à exporter.');
            return;
        }

        if (!window.jspdf) {
            alert("jsPDF n'est pas chargé : vérifie le chemin du fichier.");
            return;
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
        const clean = (s) => String(s).replace(/\s+/g, ' ').trim();

        function readTable(table) {
            const head = [[...table.querySelectorAll('thead th')].map((th) => clean(th.textContent))];
            const body = [...table.querySelectorAll('tbody tr')].map((tr) =>
                [...tr.querySelectorAll('td')].map((td) => clean(td.textContent))
            );
            return { head, body };
        }

        function drawTable(options) {
            if (typeof doc.autoTable === 'function') doc.autoTable(options);
            else if (window.autoTable) window.autoTable(doc, options);
            else throw new Error("jsPDF-AutoTable n'est pas chargé.");
        }

        const baseOptions = {
            theme: 'grid',
            margin: { left: 14, right: 14 },
            styles: { font: 'helvetica', fontSize: 9, cellPadding: 2.5, valign: 'middle' },
            headStyles: { fillColor: [29, 111, 66], textColor: 255, fontStyle: 'bold', halign: 'center' },
            alternateRowStyles: { fillColor: [232, 245, 233] }
        };

        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text('Rapport de portefeuille', 14, 16);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text("Date d'export : " + new Date().toLocaleDateString('fr-FR'), 14, 22);

        const actions = readTable(document.getElementById('tableCurrentStock'));
        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.text('Mes Actions', 14, 32);

        drawTable({
            ...baseOptions,
            startY: 35,
            head: actions.head,
            body: actions.body,
            columnStyles: {
                2: { halign: 'right' },
                3: { halign: 'right' },
                4: { halign: 'right' },
                5: { halign: 'right' },
                6: { halign: 'right', fontStyle: 'bold' }
            },
            didParseCell: (data) => {
                if (data.section === 'body' && data.column.index === 6) {
                    const txt = data.cell.raw;
                    if (txt.startsWith('+')) data.cell.styles.textColor = [27, 128, 56];
                    else if (txt.startsWith('-')) data.cell.styles.textColor = [192, 0, 0];
                }
            }
        });

        const history = readTable(document.getElementById('tableTradeHistory'));
        const y = doc.lastAutoTable.finalY + 14;

        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.text('Historique des Opérations', 14, y);

        drawTable({
            ...baseOptions,
            startY: y + 3,
            head: history.head,
            body: history.body,
            columnStyles: {
                0: { halign: 'center', cellWidth: 24 },
                2: { halign: 'center', cellWidth: 20 },
                3: { halign: 'right', cellWidth: 22 },
                4: { halign: 'right', cellWidth: 30 },
                5: { halign: 'right', cellWidth: 32 },
                6: { cellWidth: 'auto' }
            }
        });

        const pages = doc.getNumberOfPages();
        for (let i = 1; i <= pages; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setFont('helvetica', 'normal');
            doc.text('Page ' + i + ' / ' + pages, doc.internal.pageSize.getWidth() - 14,
                    doc.internal.pageSize.getHeight() - 8, { align: 'right' });
        }

        const today = new Date().toISOString().slice(0, 10);
        doc.save('portefeuille_' + today + '.pdf');
    }

    let btnExportPDF = document.getElementById('btnExportGlobalPDF');
    if (btnExportPDF) {
        btnExportPDF.addEventListener('click', function () {
            try {
                exportTablesToPDF();
            } catch (err) {
                alert('Erreur export PDF : ' + err.message);
            }
        });
    }
});

async function initPortfolio() {
    if (!document.getElementById('tableCurrentStock')) return;

    const NOMS = { 'AAPL': 'Apple Inc.', 'MC.PA': 'LVMH', 'TSLA': 'Tesla' };
    const PERIODES = { '1S': 7, '1M': 30, '1A': 365 };
    const COULEURS = ['#1D6F42', '#2E86DE', '#F39C12', '#8E44AD', '#E74C3C', '#16A085', '#7F8C8D', '#D35400'];
    const nom = (s) => NOMS[s] || s;
    const eur = (v) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(v);
    const pct = (v, d) => (v > 0 ? '+' : '') +
        new Intl.NumberFormat('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v) + ' %';
    const dateCourte = (iso) => new Date(iso).toLocaleDateString('fr-FR');
    const dateLongue = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
    const dateHeure = (iso) => new Date(iso).toLocaleDateString('fr-FR') + ' ' + new Date(iso).toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'});
    const $ = (id) => document.getElementById(id);
    let series = [];
    let donnees = null;
    let jours = 365;

    function set(id, texte, classe) {
        const e = $(id);
        if (!e) return;
        e.textContent = texte;
        if (classe) e.className = classe;
    }

    function el(tag, classe, texte) {
        const e = document.createElement(tag);
        if (classe) e.className = classe;
        if (texte !== undefined) e.textContent = texte;
        return e;
    }

    function remplirTableau(selecteur, lignes, nbColonnes, messageVide) {
        const tbody = document.querySelector(selecteur + ' tbody');
        if (!tbody) return;
        tbody.replaceChildren();
        if (!lignes.length) {
            const td = el('td', '', messageVide);
            td.colSpan = nbColonnes;
            td.style.cssText = 'text-align:center;color:#94A3B8;padding:15px;';
            const tr = el('tr');
            tr.appendChild(td);
            tbody.appendChild(tr);
            return;
        }
        lignes.forEach(cellules => {
            const tr = el('tr');
            cellules.forEach(([contenu, classe]) => {
                const td = el('td', classe);
                if (contenu instanceof Node) td.appendChild(contenu);
                else td.textContent = contenu;
                tr.appendChild(td);
            });
            tbody.appendChild(tr);
        });
    }

    function graphique(canvasId, type, labels, valeurs, style) {
        const canvas = $(canvasId);
        if (!canvas || typeof Chart === 'undefined') return;
        const ancien = Chart.getChart ? Chart.getChart(canvas) : null;
        if (ancien) {
            ancien.data.labels = labels;
            ancien.data.datasets[0].data = valeurs;
            ancien.update();
            return;
        }
        new Chart(canvas, {
            type: type,
            data: { labels: labels, datasets: [Object.assign({ data: valeurs }, style)] },
            options: { responsive: true, maintainAspectRatio: false }
        });
    }

    function dessinerCourbe() {
        if(!series.length) return;
        const limite = Date.now() - jours * 86400000;
        let points = series.filter(p => new Date(p.date) >= limite);
        if (points.length < 2) points = series.slice(-2);
        graphique('portfolioPerformanceChart', 'line',
            points.map(p => dateCourte(p.date)),
            points.map(p => p.value),
            { label: 'Valeur du portefeuille', borderColor: '#1D6F42',
              backgroundColor: 'rgba(29,111,66,0.12)', fill: true, tension: 0.3 });
    }

    function vide(message) {
        ['portfolio-user-name', 'kpi-total', 'kpi-total-pct', 'kpi-cash', 'kpi-initial',
         'kpi-gain', 'kpi-gain-pct', 'kpi-rank', 'kpi-rank-total'].forEach(id => set(id, '—'));
        remplirTableau('#tableCurrentStock', [], 7, message);
        remplirTableau('#tableTradeHistory', [], 7, message);
        const liste = document.querySelector('.journal-list');
        if (liste) {
            liste.replaceChildren();
            const p = el('p', 'journal-text', message);
            p.style.color = '#94A3B8';
            liste.appendChild(p);
        }
        if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
    }
    
    function afficher(d) {
        donnees = d;
        const gain = d.totalValue - d.capital;
        const gainPct = d.capital > 0 ? (gain / d.capital) * 100 : 0;
        const classe = gain >= 0 ? 'gain' : 'perte';

        set('portfolio-user-name', d.name);
        set('kpi-total', eur(d.totalValue));
        set('kpi-total-pct', pct(gainPct, 2), classe);
        set('kpi-cash', eur(d.cash));
        set('kpi-initial', 'Sur ' + eur(d.capital));
        set('kpi-gain', (gain > 0 ? '+' : '') + eur(gain));
        set('kpi-gain-pct', pct(gainPct, 2), classe);
        set('kpi-rank-total', 'sur ' + d.total + ' participants');
        const rang = $('kpi-rank');
        if (rang) rang.replaceChildren(String(d.rank), el('sup', '', d.rank === 1 ? 'er' : 'e'));

        series = d.series;
        dessinerCourbe();
        graphique('assetAllocationChart', 'doughnut', d.allocation.labels, d.allocation.values,
                  { backgroundColor: COULEURS });

        remplirTableau('#tableCurrentStock', d.positions.map(p => [
            [nom(p.symbole)],
            [el('span', 'stock-ticker', p.symbole)],
            [String(p.quantite)],
            [eur(p.prix_achat), 'price'],
            [eur(p.prix_actuel), 'price'],
            [eur(p.valeur), 'price'],
            [pct(p.pourcentage, 1), p.pourcentage >= 0 ? 'gain' : 'perte']
        ]), 7, 'Aucune position active.');

        remplirTableau('#tableTradeHistory', d.history.map(o => [
            [dateHeure(o.date)],
            [nom(o.symbole) + ' (' + o.symbole + ')'],
            [o.side === 'buy' ? 'Achat' : 'Vente'],
            [String(o.quantite)],
            [eur(o.prix), 'price'],
            [eur(o.montant), 'price'],
            [o.commentaire]
        ]), 7, 'Aucune opération.');

        const liste = document.querySelector('.journal-list');
        if (liste) {
            liste.replaceChildren();
            const notes = d.history.filter(o => o.commentaire);
            if (!notes.length) {
                const p = el('p', 'journal-text', 'Aucune note pour le moment.');
                p.style.color = '#94A3B8';
                liste.appendChild(p);
            }
            notes.forEach(o => {
                const carte = el('div', 'journal-card');
                const meta = el('div', 'journal-meta');
                meta.appendChild(el('span', 'journal-stock', nom(o.symbole) + ' (' + o.symbole + ')'));
                meta.appendChild(el('span', 'journal-date', dateLongue(o.date)));
                carte.appendChild(meta);
                carte.appendChild(el('p', 'journal-text', '« ' + o.commentaire + ' »'));
                const pied = el('div', 'journal-footer');
                pied.appendChild(el('span', '', (o.side === 'buy' ? 'Achat : ' : 'Vente : ') + eur(o.prix)));
                carte.appendChild(pied);
                liste.appendChild(carte);
            });
        }
        if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
    }

    // Commentaires sur les opérations 
    const dialogue = $('dialogCommentaire');
    const choixOperation = $('commentaireOperation');
    const champTexte = $('commentaireTexte');
    const erreurCommentaire = $('commentaireErreur');

    function libelleOperation(o) {
        return dateHeure(o.date) + ' - ' + (o.side === 'buy' ? 'Achat' : 'Vente') + ' ' +
               o.quantite + ' ' + o.symbole + (o.commentaire ? ' (déjà commentée)' : '');
    }

    function remplirTexte() {
        const o = donnees.history.find(x => String(x.id) === choixOperation.value);
        champTexte.value = o ? o.commentaire : '';
    }

    function ouvrirDialogue() {
        if (!donnees || !donnees.history.length) {
            alert('Aucune opération à commenter.');
            return;
        }
        choixOperation.replaceChildren();
        donnees.history.forEach(o => {
            const option = el('option', '', libelleOperation(o));
            option.value = o.id;
            choixOperation.appendChild(option);
        });
        remplirTexte();
        erreurCommentaire.textContent = '';
        dialogue.showModal();
    }

    async function enregistrerCommentaire() {
        const texte = champTexte.value.trim();
        if (!texte) {
            erreurCommentaire.textContent = 'Écris un commentaire avant d\'enregistrer.';
            return;
        }

        const token = localStorage.getItem('tradelab_token');
        try {
            const res = await fetch('/api/student/orders/' + encodeURIComponent(choixOperation.value) + '/comment', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
                body: JSON.stringify({ commentaire: texte })
            });
            const json = await res.json();
            if (!res.ok || !json.success) {
                erreurCommentaire.textContent = json.message || 'Impossible d\'enregistrer le commentaire.';
                return;
            }

            const o = donnees.history.find(x => String(x.id) === choixOperation.value);
            if (o) o.commentaire = texte;
            dialogue.close();
            afficher(donnees);
        } catch (err) {
            console.error('[commentaire]', err);
            erreurCommentaire.textContent = 'Erreur d\'enregistrement.';
        }
    }

    if (dialogue && $('btnAjouterCommentaire')) {
        $('btnAjouterCommentaire').addEventListener('click', ouvrirDialogue);
        choixOperation.addEventListener('change', remplirTexte);
        $('btnCommentaireEnregistrer').addEventListener('click', enregistrerCommentaire);
        $('btnCommentaireAnnuler').addEventListener('click', () => dialogue.close());
    }

    document.querySelectorAll('.time-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.time-btn').forEach(b => b.classList.toggle('active', b === btn));
            jours = PERIODES[btn.dataset.period];
            dessinerCourbe();
        });
    });

    const token = localStorage.getItem('tradelab_token');
    if (!token) {
        vide('Connecte-toi pour voir ton portefeuille.');
        return;
    }

    vide('Chargement...');

    try {
        const res = await fetch('/api/student/portfolio', {
            headers: { 'Authorization': 'Bearer ' + token }
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
            vide(json.message || 'Impossible de charger le portefeuille.');
            return;
        }
        afficher(json.data);
    } catch (err) {
        console.error('[portefeuille]', err);
        vide('Erreur de chargement.');
    }
}


// ==========================================
// 10.bis VALIDATION AVANT ENVOI D'ORDRE
// ==========================================
function getPositionQuantite(symbole) {
    const positions = StudentWorkspace.portfolioData?.positions || [];
    const pos = positions.find(p => p.symbole === symbole);
    return pos ? Number(pos.quantite) : 0;
}

function getCashDisponible() {
    return Number(StudentWorkspace.portfolioData?.cash ?? 0);
}

// ==========================================
// 10. PASSAGE D'ORDRES (Achat / Vente pour les élèves)
// ==========================================
document.addEventListener('click', async (e) => {
    const buyBtn  = e.target.closest('.btn-action-buy, .stock-btn--buy');
    const sellBtn = e.target.closest('.btn-action-sell, .stock-btn--sell');
    const btn = buyBtn || sellBtn;
    if (!btn) return;

    e.preventDefault();

    const isBuy  = Boolean(buyBtn);
    const ticker = (btn.getAttribute('href') || '').replace(/^#(achat|vente)-/, '');
    const action = marketData.actions.find(a => a.ticker === ticker);
    if (!action) return alert("Action introuvable.");

    const token = localStorage.getItem('tradelab_token');
    const participantStr = localStorage.getItem('tradelab_participant');
    if (!token || !participantStr) {
        return alert("Vous n'êtes pas connecté à une session.");
    }

    const possede = getPositionQuantite(ticker);

    if (!isBuy && possede <= 0) {
        return alert(`❌ Vous ne possédez aucune action ${ticker}. Vente impossible.`);
    }

    const promptMsg = isBuy
        ? `Combien d'actions ${ticker} voulez-vous acheter au prix de ${action.prix} ${action.devise} ?`
        : `Combien d'actions ${ticker} voulez-vous vendre ? (Vous en possédez ${possede})`;

    const saisie = prompt(promptMsg);
    if (!saisie) return;

    const quantite = parseInt(saisie, 10);
    if (!Number.isFinite(quantite) || quantite <= 0) {
        return alert("Quantité invalide.");
    }

    if (!isBuy && quantite > possede) {
        return alert(`❌ Vous ne pouvez vendre que ${possede} action(s) ${ticker}.`);
    }

    if (isBuy) {
        const cout = quantite * action.prix;
        const cash = getCashDisponible();
        if (cout > cash) {
            return alert(`❌ Fonds insuffisants. Coût: ${cout.toFixed(2)} € — Cash: ${cash.toFixed(2)} €.`);
        }
    }

    const participantId = JSON.parse(participantStr).id;

    try {
        const response = await fetch('/api/student/orders', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + token
            },
            body: JSON.stringify({
                participantId,
                symbole: ticker,
                side: isBuy ? 'buy' : 'sell',
                quantite,
                prix: action.prix
            })
        });

        const data = await response.json();
        if (response.ok && data.success) {
            alert(`✅ Ordre exécuté ! Vous avez ${isBuy ? 'acheté' : 'vendu'} ${quantite} × ${ticker}.`);
            await StudentWorkspace.loadPortfolioFromApi();
            StudentWorkspace.syncWithTeacher(
                `${isBuy ? 'Achat' : 'Vente'} ${quantite} ${ticker}`,
                { side: isBuy ? 'BUY' : 'SELL', symbol: ticker, qty: quantite, price: action.prix }
            );
        } else {
            alert(data.message || "Erreur lors de la transaction.");
        }
    } catch (err) {
        console.error(err);
        alert("Erreur de connexion au serveur.");
    }
});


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


function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}
function injectScrollTopButton() {
    if (document.getElementById('scrollTopBtn')) return;

    const buttonHTML = `
        <button id="scrollTopBtn" onclick="scrollToTop()" title="Remonter en haut">
            <img src="https://biggbde.fr/assets/svg/angle-up-svgrepo-com.svg" alt="Angled Up Arrow SVG ; AUTHOR: FortAwesome" class="scroll-icon" />
        </button>
    `;

    const target = document.querySelector('footer.app-footer') || document.querySelector('footer') || document.body;
    target.insertAdjacentHTML('beforeend', buttonHTML);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectScrollTopButton);
} else {
    injectScrollTopButton();
}

// ==========================================
// 11. PAGE ACTUALITÉS (Filtres & Grille complète)
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    const fullNewsContainer = document.getElementById('full-news-container');
    if (!fullNewsContainer) return;

    let allNews = [];
    let currentFilters = { category: 'all', sector: 'all', geo: 'all', search: '' };
    const keywords = {
        category: {
            bourse: ['bourse', 'cac 40', 'wall street', 'action', 'nasdaq', 'dow jones', 'dividende', 'taux'],
            eco: ['inflation', 'chômage', 'croissance', 'pib', 'bce', 'fed', 'taux', 'banque centrale'],
            finance: ['bénéfice', 'chiffre d\'affaires', 'fusion', 'acquisition', 'faillite', 'résultats']
        },
        sector: {
            tech: ['apple', 'microsoft', 'google', 'tesla', 'nvidia', 'tech', 'intelligence artificielle', 'ia', 'amazon', 'meta'],
            energie: ['pétrole', 'gaz', 'total', 'nucléaire', 'renouvelable', 'électricité'],
            luxe: ['lvmh', 'kering', 'hermès', 'luxe', 'beauté', 'l\'oréal'],
            banque: ['banque', 'bnp', 'société générale', 'crédit', 'assurance']
        },
        geo: {
            france: ['france', 'macron', 'paris', 'gouvernement', 'français', 'cac 40'],
            usa: ['etats-unis', 'américain', 'usa', 'washington', 'fed', 'biden', 'trump'],
            europe: ['europe', 'ue', 'bruxelles', 'allemagne', 'bce'],
            asie: ['chine', 'japon', 'asie', 'tokyo', 'pékin']
        }
    };

    function extractTags(text) {
        text = text.toLowerCase();
        let tags = { category: [], sector: [], geo: [] };

        for (const [key, words] of Object.entries(keywords.category)) {
            if (words.some(w => text.includes(w))) tags.category.push(key);
        }
        for (const [key, words] of Object.entries(keywords.sector)) {
            if (words.some(w => text.includes(w))) tags.sector.push(key);
        }
        for (const [key, words] of Object.entries(keywords.geo)) {
            if (words.some(w => text.includes(w))) tags.geo.push(key);
        }
        return tags;
    }

    async function loadFullNews() {
        try {
            const response = await fetch('/api/news');
            if (!response.ok) throw new Error('HTTP erreur');
            
            const xmlText = await response.text();
            const xmlDoc = new DOMParser().parseFromString(xmlText, 'text/xml');
            const items = xmlDoc.querySelectorAll('item');

            items.forEach(item => {
                const title = item.querySelector('title')?.textContent || '';
                const link = item.querySelector('link')?.textContent || '#';
                const description = item.querySelector('description')?.textContent.replace(/(<([^>]+)>)/gi, "") || '';
                const pubDate = item.querySelector('pubDate')?.textContent;
                
                let imageUrl = 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&q=80&w=600'; 
                const enclosure = item.querySelector('enclosure');
                if (enclosure && enclosure.getAttribute('url')) {
                    imageUrl = enclosure.getAttribute('url');
                }

                const dateObj = pubDate ? new Date(pubDate) : new Date();
                const combinedText = title + " " + description;
                
                allNews.push({
                    title,
                    link,
                    description: description.substring(0, 150) + '...',
                    dateFormatted: dateObj.toLocaleDateString('fr-FR'),
                    imageUrl,
                    tags: extractTags(combinedText),
                    searchString: combinedText.toLowerCase()
                });
            });

            applyFilters();

        } catch (error) {
            console.error(error);
            fullNewsContainer.innerHTML = '<p style="color: #EF4444; grid-column: 1 / -1;">Impossible de charger les actualités.</p>';
            if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
        }
    }

    function renderGrid(newsArray) {
        fullNewsContainer.innerHTML = '';

        if (newsArray.length === 0) {
            fullNewsContainer.innerHTML = '<p style="color: #94A3B8; grid-column: 1 / -1;">Aucun article ne correspond à vos critères.</p>';
            if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
            return;
        }

        let html = '';
        newsArray.forEach(news => {
            let visibleTagsHtml = '';
            if (news.tags.sector.length > 0) visibleTagsHtml += `<span class="tag-badge">${news.tags.sector[0]}</span>`;
            if (news.tags.geo.length > 0) visibleTagsHtml += `<span class="tag-badge">${news.tags.geo[0]}</span>`;

            html += `
                <a href="${news.link}" target="_blank" rel="noopener" class="news-card">
                    <div class="news-card-image" style="background-image: url('${news.imageUrl}')"></div>
                    <div class="news-card-body">
                        <div class="news-card-tags">${visibleTagsHtml}</div>
                        <h3 class="news-card-title">${news.title}</h3>
                        <p class="news-card-desc">${news.description}</p>
                    </div>
                    <div class="news-card-footer">
                        <span><i class="fa-regular fa-clock"></i> ${news.dateFormatted}</span>
                        <span style="color: var(--color-primary);">Lire l'article</span>
                    </div>
                </a>
            `;
        });
        fullNewsContainer.innerHTML = html;
        if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
    }

    function applyFilters() {
        const filtered = allNews.filter(news => {
            const matchCat = currentFilters.category === 'all' || news.tags.category.includes(currentFilters.category);
            const matchSec = currentFilters.sector === 'all' || news.tags.sector.includes(currentFilters.sector);
            const matchGeo = currentFilters.geo === 'all' || news.tags.geo.includes(currentFilters.geo);
            const matchSearch = currentFilters.search === '' || news.searchString.includes(currentFilters.search);
            return matchCat && matchSec && matchGeo && matchSearch;
        });
        renderGrid(filtered);
    }

    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const parent = e.target.closest('.filter-options');
            const type = parent.id.replace('filter-', ''); 
            
            parent.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');

            currentFilters[type] = e.target.getAttribute('data-value');
            applyFilters();
        });
    });

    const searchInput = document.getElementById('news-search');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            currentFilters.search = e.target.value.toLowerCase();
            applyFilters();
        });
    }

    loadFullNews();
});

// ==========================================
// 12. TEMPS RÉEL : CONNEXION DES ÉLÈVES & SUIVI PROFESSEUR
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    const studentDataStr = localStorage.getItem('tradelab_participant');
    
    if (studentDataStr && typeof io !== 'undefined') {
        try {
            const participant = JSON.parse(studentDataStr);
            const socket = io();
            
            socket.on('connect', () => {
                socket.emit('student_login', participant.id);
                console.log("Connecté au serveur en direct !");
            });
        } catch (e) {
            console.error("Erreur de connexion socket élève :", e);
        }
    }
});

document.addEventListener('DOMContentLoaded', () => {
    const tbody = document.getElementById('live-students-body');
    if (!tbody || typeof io === 'undefined') return;

    const socket = io();
    const students = new Map();
    let selectedStudentId = null;

    const filterSelect = document.getElementById('filter-status');
    const detailModal = document.getElementById('student-detail-modal');
    const tradesFeed = document.getElementById('live-trades-feed');

    const formatEuro = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n || 0);

    function isStudentInactive(s) {
        if (!s.isOnline) return true;
        const noHistory = !s.history || s.history.length === 0;
        const inactiveTime = s.lastActionAt && (Date.now() - new Date(s.lastActionAt).getTime() > 180000);
        return noHistory || inactiveTime;
    }

    function renderStudentsTable() {
        const filter = filterSelect ? filterSelect.value : 'all';
        let online = 0, active = 0, idle = 0;

        students.forEach(s => {
            if (s.isOnline) online++;
            if (isStudentInactive(s)) idle++;
            else active++;
        });

        document.getElementById('count-online').textContent = online;
        document.getElementById('count-active').textContent = active;
        document.getElementById('count-idle').textContent = idle;

        const list = Array.from(students.values()).filter(s => {
            if (filter === 'active') return !isStudentInactive(s);
            if (filter === 'idle') return isStudentInactive(s);
            return true;
        });

        if (list.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7">Aucun élève trouvé.</td></tr>';
            return;
        }

        tbody.innerHTML = list.map(s => {
            const initCap = s.initialCapital || 100000;
            const perf = (((s.totalValue - initCap) / initCap) * 100).toFixed(2);
            const statusText = !s.isOnline ? 'Hors ligne' : (isStudentInactive(s) ? 'Inactif' : 'Actif');

            return `
                <tr>
                    <td><strong>${s.name}</strong></td>
                    <td>${statusText}</td>
                    <td>${s.lastAction || 'Consultation'}</td>
                    <td>${formatEuro(s.cash)}</td>
                    <td>${formatEuro(s.totalValue)}</td>
                    <td>${perf > 0 ? '+' : ''}${perf} %</td>
                    <td>
                        <button type="button" class="btn-outline" onclick="openStudentDetail('${s.id}')">Voir</button>
                    </td>
                </tr>
            `;
        }).join('');

        if (selectedStudentId && students.has(selectedStudentId)) {
            updateStudentModal(students.get(selectedStudentId));
        }
    }

    function updateStudentModal(s) {
        const initCap = s.initialCapital || 100000;
        const perf = (((s.totalValue - initCap) / initCap) * 100).toFixed(2);

        document.getElementById('detail-student-name').textContent = s.name;
        document.getElementById('detail-cash').textContent = formatEuro(s.cash);
        document.getElementById('detail-total').textContent = formatEuro(s.totalValue);
        document.getElementById('detail-perf').textContent = `${perf > 0 ? '+' : ''}${perf} %`;

        document.getElementById('detail-portfolio-body').innerHTML = (s.portfolio && s.portfolio.length)
            ? s.portfolio.map(p => `<tr><td>${p.symbol}</td><td>${p.qty}</td><td>${formatEuro(p.avgPrice)}</td><td>${formatEuro(p.currentValue)}</td></tr>`).join('')
            : '<tr><td colspan="4">Aucune action en portefeuille</td></tr>';

        document.getElementById('detail-orders-body').innerHTML = (s.pendingOrders && s.pendingOrders.length)
            ? s.pendingOrders.map(o => `<tr><td>${o.side}</td><td>${o.symbol}</td><td>${o.qty}</td><td>${formatEuro(o.price)}</td></tr>`).join('')
            : '<tr><td colspan="4">Aucun ordre en cours</td></tr>';

        document.getElementById('detail-history-body').innerHTML = (s.history && s.history.length)
            ? s.history.map(h => `<tr><td>${new Date(h.timestamp).toLocaleTimeString('fr-FR')}</td><td>${h.side}</td><td>${h.symbol}</td><td>${h.qty}</td><td>${formatEuro(h.price)}</td></tr>`).join('')
            : '<tr><td colspan="5">Aucune transaction</td></tr>';

        const wlEl = document.getElementById('detail-watchlist-list');
        if (wlEl) {
            wlEl.innerHTML = (s.watchlist && s.watchlist.length)
                ? s.watchlist.map(w => `<li><strong>${w.symbol}</strong> - ${w.asset_name || ''}</li>`).join('')
                : '<li>Aucune action dans la watchlist</li>';
        }
    }

    window.openStudentDetail = (id) => {
        selectedStudentId = id;
        const s = students.get(id);
        if (!s) return;
        updateStudentModal(s);
        detailModal.classList.remove('hidden');
    };

    document.getElementById('close-detail-modal')?.addEventListener('click', () => {
        detailModal.classList.add('hidden');
        selectedStudentId = null;
    });

    filterSelect?.addEventListener('change', renderStudentsTable);

    socket.emit('teacher:watch');

    socket.on('students:list', (data) => {
        students.clear();
        data.forEach(s => students.set(s.id, s));
        renderStudentsTable();
    });

    socket.on('student:updated', (student) => {
        students.set(student.id, student);
        renderStudentsTable();
    });

    socket.on('student:trade', (trade) => {
        if (tradesFeed.firstElementChild?.textContent.includes('En attente')) {
            tradesFeed.innerHTML = '';
        }
        const li = document.createElement('li');
        li.textContent = `[${new Date().toLocaleTimeString('fr-FR')}] ${trade.studentName} : ${trade.side} ${trade.qty} ${trade.symbol} à ${formatEuro(trade.price)}`;
        tradesFeed.prepend(li);
    });
});

// ==========================================
// 13. ACCUEIL ÉLÈVE VIERGE, ÉTOILES WATCHLIST & SYNCHRO LIVE
// ==========================================
function findMarketAsset(symbol) {
    if (typeof marketData === 'undefined') return null;
    const allAssets = [
        ...(marketData.actions || []),
        ...(marketData.indices || []),
        ...(marketData.devises || [])
    ];
    return allAssets.find(a => a.ticker === symbol) || null;
}

function refreshWatchlistStars() {
    const savedSymbols = new Set((StudentWorkspace.watchlist || []).map(w => w.symbol));
    document.querySelectorAll('.btn-star-wl').forEach(btn => {
        const isFav = savedSymbols.has(btn.dataset.wlTicker);
        btn.classList.toggle('is-active', isFav);
        btn.title = isFav ? 'Retirer de la watchlist' : 'Ajouter à la watchlist';
        const icon = btn.querySelector('i');
        if (icon) {
            icon.className = isFav ? 'fa-solid fa-star' : 'fa-regular fa-star';
        }
    });
}

const StudentWorkspace = {
    sessionId: null,
    participantId: null,
    studentName: null,
    token: null,
    watchlist: [],
    portfolioData: null,
    socket: typeof io !== 'undefined' ? io() : null,

    getStorageKey() {
        return `tradelab_wl_${this.sessionId}_${this.participantId}`;
    },

    saveLocalWatchlist() {
        if (this.sessionId && this.participantId) {
            localStorage.setItem(this.getStorageKey(), JSON.stringify(this.watchlist));
        }
    },

    async init() {
        const token = localStorage.getItem('tradelab_token');
        const partStr = localStorage.getItem('tradelab_participant');
        if (!token || !partStr) return false;

        const participant = JSON.parse(partStr);
        const rawSession = localStorage.getItem('tradelab_active_session_id');

        this.token = token;
        this.participantId = String(participant.id || participant.participantId || participant.name || 'default');
        this.sessionId = (rawSession && rawSession !== 'undefined' && rawSession !== 'null')
            ? String(rawSession)
            : String(participant.sessionId || participant.session_id || 'default');
        this.studentName = participant.name;

        try {
            const cached = localStorage.getItem(this.getStorageKey());
            if (cached) this.watchlist = JSON.parse(cached);
        } catch (e) {}

        refreshWatchlistStars();

        await Promise.all([
            this.loadWatchlist(),
            this.loadPortfolioFromApi()
        ]);

        refreshWatchlistStars();
        this.syncWithTeacher('En ligne sur TradeLab');
        return true;
    },

    async loadWatchlist() {
        if (!sbClient) return;
        const { data, error } = await sbClient
            .from('watchlists')
            .select('symbol, asset_name')
            .eq('session_id', this.sessionId)
            .eq('participant_id', this.participantId)
            .order('added_at', { ascending: true });

        if (error) {
            console.warn('Lecture Supabase watchlists :', error.message);
            return;
        }

        if (Array.isArray(data) && data.length > 0) {
            const merged = new Map(this.watchlist.map(w => [w.symbol, w]));
            data.forEach(w => merged.set(w.symbol, w));
            this.watchlist = Array.from(merged.values());
            this.saveLocalWatchlist();
        }
    },

    async loadPortfolioFromApi() {
        try {
            const res = await fetch('/api/student/portfolio', {
                headers: { 'Authorization': 'Bearer ' + this.token }
            });
            const json = await res.json();
            if (res.ok && json.success) {
                this.portfolioData = json.data;
            }
        } catch (err) {
            console.error('Erreur chargement portefeuille accueil :', err);
        }
    },

    async addToWatchlist(symbol) {
        const cleanSymbol = symbol.trim().toUpperCase();
        if (!cleanSymbol || this.watchlist.some(w => w.symbol === cleanSymbol)) return;

        const found = findMarketAsset(cleanSymbol);
        const assetName = found ? found.nom : cleanSymbol;

        this.watchlist.push({ symbol: cleanSymbol, asset_name: assetName });
        this.saveLocalWatchlist();
        refreshWatchlistStars();
        this.syncWithTeacher(`Ajout watchlist : ${cleanSymbol}`);

        if (sbClient) {
            const { error } = await sbClient
                .from('watchlists')
                .insert({
                    session_id: this.sessionId,
                    participant_id: this.participantId,
                    symbol: cleanSymbol,
                    asset_name: assetName
                });
            if (error) console.warn('Insert Supabase watchlist :', error.message);
        }
    },

    async removeFromWatchlist(symbol) {
        this.watchlist = this.watchlist.filter(w => w.symbol !== symbol);
        this.saveLocalWatchlist();
        refreshWatchlistStars();
        this.syncWithTeacher(`Retrait watchlist : ${symbol}`);

        if (sbClient) {
            const { error } = await sbClient
                .from('watchlists')
                .delete()
                .eq('session_id', this.sessionId)
                .eq('participant_id', this.participantId)
                .eq('symbol', symbol);
            if (error) console.warn('Delete Supabase watchlist :', error.message);
        }
    },

    syncWithTeacher(lastAction, trade = null) {
        if (!this.socket) return;
        const d = this.portfolioData || {};

        this.socket.emit('student:sync-state', {
            id: this.participantId,
            sessionId: this.sessionId,
            name: this.studentName,
            isOnline: true,
            lastAction,
            lastActionAt: new Date().toISOString(),
            initialCapital: d.capital || 100000,
            cash: d.cash ?? (d.capital || 100000),
            totalValue: d.totalValue ?? (d.capital || 100000),
            watchlist: this.watchlist,
            portfolio: (d.positions || []).map(p => ({
                symbol: p.symbole,
                qty: p.quantite,
                avgPrice: p.prix_achat,
                currentValue: p.valeur
            })),
            history: (d.history || []).map(h => ({
                timestamp: h.date,
                side: h.side === 'buy' ? 'BUY' : 'SELL',
                symbol: h.symbole,
                qty: h.quantite,
                price: h.prix
            }))
        });

        if (trade) {
            this.socket.emit('student:trade', {
                studentName: this.studentName,
                ...trade
            });
        }
    }
};

document.addEventListener('click', async (e) => {
    const starBtn = e.target.closest('.btn-star-wl');
    if (!starBtn) return;

    e.preventDefault();
    e.stopPropagation();

    if (!StudentWorkspace.participantId) {
        alert("Connectez-vous à une session pour ajouter des actions à votre watchlist.");
        return;
    }

    const ticker = starBtn.dataset.wlTicker;
    starBtn.disabled = true;

    try {
        const exists = StudentWorkspace.watchlist.some(w => w.symbol === ticker);
        if (exists) {
            await StudentWorkspace.removeFromWatchlist(ticker);
        } else {
            await StudentWorkspace.addToWatchlist(ticker);
        }
        if (typeof window.renderHomeWorkspace === 'function') {
            window.renderHomeWorkspace();
        }
    } finally {
        starBtn.disabled = false;
    }
});

document.addEventListener('DOMContentLoaded', async () => {
    const portfolioBody = document.getElementById('home-portfolio-body');
    const watchlistList = document.getElementById('home-watchlist-list');

    const isConnected = await StudentWorkspace.init();
    if (!portfolioBody && !watchlistList) return;

    const formatEuro = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n || 0);

    window.renderHomeWorkspace = function () {
        if (portfolioBody) {
            const positions = StudentWorkspace.portfolioData?.positions || [];
            if (!isConnected || positions.length === 0) {
                portfolioBody.innerHTML = `
                    <tr>
                        <td colspan="5">Aucune position en cours. Passez un premier ordre d'achat pour démarrer votre portefeuille.</td>
                    </tr>
                `;
            } else {
                portfolioBody.innerHTML = positions.map(p => {
                    const diff = (p.prix_actuel - p.prix_achat) * p.quantite;
                    const cssClass = diff >= 0 ? 'change-up' : 'change-down';
                    const sign = diff >= 0 ? '+' : '';
                    return `
                        <tr>
                            <td><div class="asset-info"><strong>${p.symbole}</strong><span>${p.symbole}</span></div></td>
                            <td>${p.quantite}</td>
                            <td>${formatEuro(p.prix_achat)}</td>
                            <td class="price">${formatEuro(p.prix_actuel)}</td>
                            <td class="${cssClass}">${sign}${formatEuro(diff)} (${sign}${Number(p.pourcentage || 0).toFixed(1)}%)</td>
                        </tr>
                    `;
                }).join('');
            }
        }

        if (watchlistList) {
            if (!isConnected || StudentWorkspace.watchlist.length === 0) {
                watchlistList.innerHTML = `<p>Votre watchlist est vide. Cliquez sur l'étoile ☆ d'une action pour la suivre ici.</p>`;
            } else {
                watchlistList.innerHTML = StudentWorkspace.watchlist.map(w => {
                    const marketItem = findMarketAsset(w.symbol);
                    const priceText = marketItem ? `${marketItem.prix} ${marketItem.devise}` : '--';

                    return `
                        <div class="watchlist-item">
                            <div class="wl-info">
                                <span class="wl-name">${w.asset_name || w.symbol}</span>
                                <span class="wl-ticker">${w.symbol}</span>
                            </div>
                            <div class="wl-stats">
                                <span class="price">${priceText}</span>
                                <button type="button" class="btn-star-wl is-active" data-wl-ticker="${w.symbol}" title="Retirer de la watchlist">
                                    <i class="fa-solid fa-star"></i>
                                </button>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }

        if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
    };

    window.renderHomeWorkspace();
});

// ==========================================
// 14. PARAMÈTRES (thème, langue, accessibilité)
// ==========================================
const dico = {
  "Accueil": "Home",
  "Trader & Investir": "Trade & Invest",
  "Actions": "Stocks",
  "Actus" : "News",
  "Indices": "Indices",
  "Devises": "Currencies",
  "Portefeuille": "Portfolio",
  "Mon Portefeuille": "My Portfolio",
  "Classement": "Leaderboard",
  "Actualités": "News",
  "Paramètres": "Settings",
  "Connexion": "Log in",
  "Se connecter": "Log in",
  "Déconnexion": "Log out",
  "Espace Professeur": "Teacher Dashboard",
  "Professeur": "Teacher",
  "Administrateur": "Administrator",
  "Élève (Simulation)": "Student (Simulation)",
  "Bienvenue sur TradeLab": "Welcome to TradeLab",
  "Simulateur boursier": "Stock Market Simulator",
  "Votre portefeuille": "Your portfolio",
  "Mon portefeuille": "My portfolio",
  "Ma Watchlist": "My Watchlist",
  "Watchlist": "Watchlist",
  "Actualités récentes": "Recent news",
  "Agenda économique": "Economic calendar",
  "Voir tout": "View all",
  "Trader": "Trade",
  "Chargement des actualités...": "Loading news...",
  "Aucune position en cours. Passez un premier ordre d'achat pour démarrer votre portefeuille.": "No open positions. Place your first buy order to start your portfolio.",
  "Votre watchlist est vide. Cliquez sur l'étoile ☆ d'une action pour la suivre ici.": "Your watchlist is empty. Click the ☆ star on a stock to track it here.",
  "Ajouter à la watchlist": "Add to watchlist",
  "Retirer de la watchlist": "Remove from watchlist",
  "Personnalisez votre expérience sur TradeLab": "Customize your experience on TradeLab",
  "Apparence": "Appearance",
  "Thème": "Theme",
  "Thème sombre": "Dark theme",
  "Thème clair": "Light theme",
  "Sombre": "Dark",
  "Clair": "Light",
  "Langue": "Language",
  "Langue de l'interface": "Interface language",
  "Français": "French",
  "Anglais": "English",
  "Accessibilité": "Accessibility",
  "Taille du texte": "Text size",
  "Normal": "Normal",
  "Grand": "Large",
  "Très grand": "Extra large",
  "Contraste élevé": "High contrast",
  "Renforcer les contrastes": "Increase contrast",
  "Classement général": "Overall ranking",
  "Rang": "Rank",
  "Participant": "Participant",
  "Performance": "Performance",
  "Valeur du portefeuille": "Portfolio value",
  "Positions": "Positions",
  "Précédent": "Previous",
  "Suivant": "Next",
  "Rechercher un participant...": "Search a participant...",
  "Rechercher un trader...": "Search a trader...",
  "Aucun participant": "No participants",
  "Rejoindre une session": "Join a session",
  "Connexion étudiant": "Student login",
  "Première inscription": "First registration",
  "Accès étudiant": "Student access",
  "Numéro étudiant": "Student number",
  "Mot de passe": "Password",
  "Créer mon accès étudiant": "Create my student account",
  "Prénom et Nom": "First and Last name",
  "Choisir un mot de passe": "Choose a password",
  "Créer mon compte": "Create my account",
  "Mes Sessions": "My Sessions",
  "Sessions déjà rejointes": "Previously joined sessions",
  "Rejoindre une nouvelle session": "Join a new session",
  "Rejoindre": "Join",
  "Reprendre": "Resume",
  "Code de session": "Session code",
  "Valider le code": "Validate code",
  "Commencer la simulation": "Start simulation",
  "Retour": "Back",
  "Accéder à l'espace professeur": "Access teacher dashboard",
  "Mes sessions": "My sessions",
  "Créer une session": "Create a session",
  "Clôturer la session": "Close session",
  "Aucune session active.": "No active sessions.",
  "Compte Virtuel": "Virtual account",
  "Valeur Totale": "Total value",
  "Solde Disponible": "Available balance",
  "Gains / Pertes": "Gains / Losses",
  "Évolution du portefeuille": "Portfolio performance",
  "Répartition des actifs": "Asset allocation",
  "1S": "1W",
  "1A": "1Y",
  "Exporter en Excel": "Export to Excel",
  "Exporter en PDF": "Export to PDF",
  "Mes Actions": "My stocks",
  "Action": "Stock",
  "Symbole": "Symbol",
  "Quantité": "Quantity",
  "Prix d'Achat Moyen": "Average purchase price",
  "Prix Actuel": "Current price",
  "Gain / Perte": "Gain / Loss",
  "Historique des Opérations": "Transaction history",
  "Prix unitaire": "Unit price",
  "Montant Total": "Total amount",
  "Commentaire / Justification": "Comment / Justification",
  "Achat": "Buy",
  "Vente": "Sell",
  "Journal de Trading": "Trading journal",
  "Raisonnement des investissements": "Investment reasoning",
  "Aucune position active.": "No active positions.",
  "Aucune opération.": "No transactions.",
  "Aucune note pour le moment.": "No notes yet.",
  "Connecte-toi pour voir ton portefeuille.": "Log in to see your portfolio.",
  "Chargement...": "Loading...",
  "Impossible de charger le portefeuille.": "Unable to load the portfolio.",
  "Erreur de chargement.": "Loading error.",
  "Aller à": "Go to",
  "1J": "1D",
  "7J": "7D",
  "1J:": "1D:",
  "7J:": "7D:",
  "1 Jour:": "1 Day:",
  "1 Mois:": "1 Month:",
  "Cap. Boursière": "Market cap",
  "Résultat Net": "Net income",
  "Dividendes": "Dividends",
  "Évol. Dividendes": "Dividend growth",
  "Ratio Actifs/Cap": "Assets/Cap ratio",
  "Cotation": "Quotation",
  "Variation 1 jour": "1-day change",
  "Variation 7 jours": "7-day change",
  "Variation 1 mois": "1-month change",
  "Variation 6 mois": "6-month change",
  "Paire de devises": "Currency pair",
  "Indice boursier": "Stock index",
  "Actualités & Marchés": "News & Markets",
  "Toute l'information financière en temps réel": "All financial news in real time",
  "Catégorie": "Category",
  "Tout": "All",
  "Bourse & Marchés": "Stocks & Markets",
  "Économie": "Economy",
  "Finance d'entreprise": "Corporate finance",
  "Secteurs": "Sectors",
  "Tous les secteurs": "All sectors",
  "Technologie": "Technology",
  "Énergie": "Energy",
  "Luxe & Consommation": "Luxury & Consumer goods",
  "Banque & Assurance": "Banking & Insurance",
  "Zones Géographiques": "Geographic areas",
  "Monde entier": "Worldwide",
  "États-Unis": "United States",
  "Asie": "Asia",
  "Rechercher un article...": "Search an article...",
  "Analyse et chargement des flux en cours...": "Analyzing and loading feeds...",
  "Aucun article ne correspond à vos critères.": "No article matches your criteria.",
  "Impossible de charger les actualités.": "Unable to load the news.",
  "Lire l'article": "Read the article",
  "Mentions légales": "Legal Notice",
  "Mentions Légales": "Legal Notice",
  "Conditions générales d'utilisation": "Terms of Use",
  "Politique de confidentialité": "Privacy Policy",
  "Informations juridiques et réglementaires": "Legal and regulatory information",
  "Documents officiels relatifs au projet de SAE sur une simulation boursière": "Official documents about the SAE project on a stock market simulation",
  "Dernière mise-à-jour des mentions légales : 16/11/2026": "Last update of the legal notice: 16/11/2026",
  "Avertissement financier": "Financial disclaimer",
  "Ce site internet est un simulateur boursier à vocation exclusivement éducative et ludique. Toutes les transactions, portefeuilles, capitaux, gains ou pertes affichés sur ce site sont strictement fictifs. Les données, analyses ou graphiques financiers présentés ne constituent en aucun cas des conseils en investissement, des recommandations ou des incitations financières à investir sur de vrais marchés. Les éditeurs du site déclinent toute responsabilité en cas de pertes financières réelles subies par l'utilisateur en dehors de cette simulation.": "This website is a stock market simulator for educational and entertainment purposes only. All transactions, portfolios, capital, gains or losses shown on this site are strictly fictional. The financial data, analyses or charts presented are in no way investment advice, recommendations or financial incentives to invest in real markets. The site publishers accept no responsibility for any real financial losses suffered by the user outside this simulation.",
  "Date de mise en vigueur :": "Effective date:",
  "2 Octobre 2026": "October 2, 2026",
  "Édition du site": "Site publisher",
  "Étudiante BUT2 Informatique": "2nd-year BUT Computer Science student",
  "Étudiant BUT2 Informatique": "2nd-year BUT Computer Science student",
  "Établissement :": "Institution:",
  "site de Bourg-en-Bresse": "Bourg-en-Bresse campus",
  "Adresse de l'IUT :": "IUT address:",
  "Tuteur du projet :": "Project tutor:",
  "Contact de l'enseignant.e :": "Teacher's contact:",
  "Hébergement de la plateforme": "Platform hosting",
  "Hébergeur :": "Host:",
  "https://iutbg-gitlab.iutbourg.univ-lyon1.fr/ (Serveur de l'IUT)": "https://iutbg-gitlab.iutbourg.univ-lyon1.fr/ (IUT server)",
  "Siège Social :": "Registered office:",
  "Nature Pédagogique du service": "Educational nature of the service",
  "Ce site internet est réalisé dans un but strictement pédagogique et universitaire dans le cadre d'une SAE (Situation d'Apprentissage et d'Évaluation) en BUT Informatique.": "This website is built for strictly educational and academic purposes as part of a SAE (Learning and Assessment Situation) in the BUT Computer Science program.",
  "Il ne s'agit pas d'un service commercial ou professionnel.": "It is not a commercial or professional service.",
  "Aucun produit ou service réel n'est vendu sur cette plateforme.": "No real product or service is sold on this platform.",
  "Conditions Générales d'Utilisation (CGU)": "Terms of Use",
  "Article 1 : Objet": "Article 1: Purpose",
  "Les présentes CGU ont pour objet de définir les modalités d'accès et d'utilisation du simulateur boursier.": "These Terms of Use define how the stock market simulator can be accessed and used.",
  "Article 2 : Utilisation du service et compte": "Article 2: Use of the service and account",
  "L'accès à l'application est entièrement gratuit. Pour participer à la simulation, l'utilisateur doit s'identifier en renseignant un pseudonyme et un code fourni par l'enseignant.e.": "Access to the application is completely free. To take part in the simulation, users must identify themselves with a nickname and a code provided by the teacher.",
  "Article 3 : Valeur des actifs et des cours financiers": "Article 3: Value of assets and financial prices",
  "L'argent utilisé au sein du simulateur n'a aucune valeur financière dans le monde réel. Aucun gain ou solde ne peut être converti, valorisé ou retiré. Les cours de bourse utilisés proviennent d'une fusion entre base simulée, et données de": "The money used in the simulator has no financial value in the real world. No gain or balance can be converted, valued or withdrawn. The stock prices used come from a mix of simulated data and data from",
  ", et peuvent comporter des erreurs, latences ou décalages techniques. Ils ne doivent en aucun cas servir d'appui pour du trading réel.": ", and may contain errors, delays or technical gaps. They must never be used as a basis for real trading.",
  "Article 4 : Responsabilité technique": "Article 4: Technical responsibility",
  "S'agissant d'un travail étudiant en cours de développement, le site est fourni \"en l'état\". Les créateurs ne garantissent pas la stabilité de la plateforme, la sauvegarde permanente des portefeuilles de simulation ou l'absence de bugs. Le site peut être réinitialisé, modifié ou fermé définitivement sans préavis.": "As this is a student project under development, the site is provided \"as is\". The creators do not guarantee the stability of the platform, the permanent saving of simulation portfolios or the absence of bugs. The site may be reset, modified or permanently closed without notice.",
  "Politique de Confidentialité (RGPD)": "Privacy Policy (GDPR)",
  "Article 1 : Données personnelles collectées": "Article 1: Personal data collected",
  "Dans le cadre de l'utilisation de l'application, les données suivantes peuvent être collectées : Identifiant, nom, prénom, données de jeu (historique des ordres d'achat/vente fictifs, historique de la valeur du portefeuille virtuel).": "When using the application, the following data may be collected: username, last name, first name, game data (history of fictional buy/sell orders, history of the virtual portfolio value).",
  "Article 2 : Finalité des traitements": "Article 2: Purpose of processing",
  "Le traitement de ces données est strictement nécessaire pour assurer le fonctionnement technique du simulateur (reconnexion au portefeuille virtuel) et permettre l'évaluation académique du projet par le corps enseignant du BUT Informatique. Aucune donnée collectée n'est partagée, vendue ou transmise à des tiers.": "Processing this data is strictly necessary to ensure the technical operation of the simulator (reconnecting to the virtual portfolio) and to allow the academic assessment of the project by the BUT Computer Science teaching staff. No collected data is shared, sold or passed on to third parties.",
  "Article 3 : Conservation et Suppression": "Article 3: Retention and deletion",
  "Les données sont conservées comme le souhaite l'enseignant.e utilisant l'outil. Si il/elle souhaite les conserver ou les supprimer, tel est son choix.": "The data is kept as the teacher using the tool wishes. Whether to keep or delete it is their choice.",
  "Article 4 : Cookies techniques": "Article 4: Technical cookies",
  "Le site utilise uniquement des cookies de session strictement nécessaires au maintien de la connexion de l'utilisateur. Aucun cookie de pistage publicitaire n'est déposé.": "The site only uses session cookies that are strictly necessary to keep the user logged in. No advertising tracking cookies are used.",
  "Article 5 : Vos Droits": "Article 5: Your rights",
  "Conformément aux réglementations sur la protection des données (RGPD), tout utilisateur dispose d'un droit d'accès, de modification ou de suppression de ses informations en contactant l'enseignant.e à l'adresse :": "In accordance with data protection regulations (GDPR), every user has the right to access, modify or delete their information by contacting the teacher at:"
};

const dicoLower = Object.fromEntries(
  Object.entries(dico).map(([k, v]) => [k.toLowerCase(), v])
);

const debuts = {
  "Acheter ": "Buy ",
  "Vendre ": "Sell ",
  "Trader ": "Trade ",
  "Publié le ": "Published on "
};

function normaliserLangue(val) {
  if (!val) return "fr";
  const v = String(val).trim().toLowerCase();
  if (v === "en" || v.startsWith("en-") || v === "anglais" || v === "english") return "en";
  return "fr";
}

function trouverTraduction(fr) {
  let en = dico[fr] || dicoLower[fr.toLowerCase()];
  if (!en) {
    for (const debut in debuts) {
      if (fr.startsWith(debut)) {
        en = debuts[debut] + fr.slice(debut.length);
        break;
      }
    }
  }
  return en;
}

function traduirePage(langue) {
  if (!document.body) return;
  const lang = normaliserLangue(langue);

  const parcours = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        const tag = node.parentElement?.tagName;
        if (tag === "SCRIPT" || tag === "STYLE") return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    }
  );

  let noeud;
  while ((noeud = parcours.nextNode())) {
    if (noeud.original === undefined) noeud.original = noeud.nodeValue;

    const fr = noeud.original.replace(/\s+/g, " ").trim();
    if (fr === "") continue;

    const en = trouverTraduction(fr);
    if (en) {
      const avant = noeud.original.match(/^\s*/)[0];
      const apres = noeud.original.match(/\s*$/)[0];
      noeud.nodeValue = lang === "en" ? avant + en + apres : noeud.original;
    }
  }

  document.querySelectorAll("[placeholder]").forEach(el => {
    if (el.dataset.origPlaceholder === undefined) el.dataset.origPlaceholder = el.placeholder;
    const en = trouverTraduction(el.dataset.origPlaceholder.trim());
    if (en) el.placeholder = lang === "en" ? en : el.dataset.origPlaceholder;
  });

  document.querySelectorAll("[title]").forEach(el => {
    if (el.dataset.origTitle === undefined) el.dataset.origTitle = el.title;
    const en = trouverTraduction(el.dataset.origTitle.trim());
    if (en) el.title = lang === "en" ? en : el.dataset.origTitle;
  });
}

function lireReglages() {
  return {
    theme: localStorage.getItem("theme") || "sombre",
    langue: normaliserLangue(localStorage.getItem("langue")),
    taille: localStorage.getItem("taille") || "normal",
    contraste: localStorage.getItem("contraste") === "oui"
  };
}

function appliquerReglages() {
  const r = lireReglages();
  const html = document.documentElement;

  html.classList.toggle("clair", r.theme === "clair");
  html.classList.toggle("contraste", r.contraste);
  html.classList.remove("grand", "tresgrand");
  if (r.taille !== "normal") {
    html.classList.add(r.taille);
  }

  html.lang = r.langue;
  html.classList.add("pret");
  traduirePage(r.langue);
  if (typeof initTradingViewCalendar === "function") initTradingViewCalendar();
}

function initParametresUI() {
  appliquerReglages();

  const selectTheme = document.getElementById("theme");
  const selectLangue = document.getElementById("langue");
  const selectTaille = document.getElementById("taille");
  const caseContraste = document.getElementById("contraste");
  const r = lireReglages();

  if (selectTheme) {
    selectTheme.value = r.theme;
    selectTheme.addEventListener("change", function () {
      localStorage.setItem("theme", selectTheme.value);
      appliquerReglages();
    });
  }

  if (selectLangue) {
    const optionCible = Array.from(selectLangue.options).find(
      opt => normaliserLangue(opt.value) === r.langue || normaliserLangue(opt.textContent) === r.langue
    );
    if (optionCible) selectLangue.value = optionCible.value;

    selectLangue.addEventListener("change", function () {
      const nouvelleLangue = normaliserLangue(selectLangue.value);
      localStorage.setItem("langue", nouvelleLangue);
      appliquerReglages();
    });
  }

  if (selectTaille) {
    selectTaille.value = r.taille;
    selectTaille.addEventListener("change", function () {
      localStorage.setItem("taille", selectTaille.value);
      appliquerReglages();
    });
  }

  if (caseContraste) {
    caseContraste.checked = r.contraste;
    caseContraste.addEventListener("change", function () {
      localStorage.setItem("contraste", caseContraste.checked ? "oui" : "non");
      appliquerReglages();
    });
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initParametresUI);
} else {
  initParametresUI();
}