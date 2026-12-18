// ==========================================
// CARTES & CARROUSELS (Page Trader & Investir)
// ==========================================
function formatVariation(valeur) {
    const isPositive = valeur.startsWith('+');
    return `<span class="${isPositive ? 'positive' : 'negative'}">${valeur}</span>`;
}

function getChangeClass(value) {
    return value.startsWith('+') ? 'change-up' : 'change-down';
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
            <a href="#" class="btn-trade">Trader ${actif.ticker}</a>
        `;
        container.appendChild(card);
    });
}

function createCard(item) {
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
            <a href="#trader-${item.ticker}" class="btn-trade">Trader ${item.ticker}</a>
        </div>
    `;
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
