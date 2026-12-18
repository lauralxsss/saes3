// ==========================================
// 3. SIMULATEUR DE MARCHÉ (Effet Flash & Temps Réel Yahoo)
// ==========================================
let marketInterval;
let isLive = false;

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

            const card = document.getElementById(`trader-${item.ticker}`);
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
