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
