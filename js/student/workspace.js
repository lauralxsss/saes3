// ==========================================
// 13. ACCUEIL ÉLÈVE VIERGE, ÉTOILES WATCHLIST & SYNCHRO LIVE
// (findMarketAsset est défini dans market/market-data.js)
// ==========================================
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
