const router = require('express').Router();
const crypto = require('crypto');
const supabase = require('../config/supabase');
const { verifierJeton } = require('../middleware/auth');
const { erreur, wrap } = require('../services/outils');

router.post('/orders', verifierJeton, wrap(async (req, res) => {
    const participantId = req.user.participantId;
    if (!participantId) return erreur(res, 401, "Jeton élève invalide.");

    const { symbole, side, quantite, prix } = req.body;

    if (!symbole || typeof symbole !== 'string' || !symbole.trim()) return erreur(res, 400, "Symbole manquant.");
    if (side !== 'buy' && side !== 'sell') return erreur(res, 400, "Type d'ordre invalide.");

    const qte = Number(quantite);
    const px = Number(prix);
    if (!Number.isInteger(qte) || qte <= 0 || qte > 100000) {
        return erreur(res, 400, "Quantité invalide (entier > 0 requis).");
    }
    if (!Number.isFinite(px) || px <= 0 || px > 1000000) return erreur(res, 400, "Prix invalide.");
    const symbol = symbole.trim().toUpperCase();

    const { data: part, error: errPart } = await supabase
        .from('tl_participants').select('*').eq('id', participantId).single();
    if (errPart || !part) return erreur(res, 404, "Élève introuvable.");

    const { data: session } = await supabase
        .from('tl_sessions').select('is_active').eq('id', part.session_id).single();
    if (!session || !session.is_active) return erreur(res, 400, "La session est clôturée.");

    const montant = qte * px;

    if (side === 'buy' && Number(part.cash) < montant) {
        return erreur(res, 400,
            `Fonds insuffisants. Coût : ${montant.toFixed(2)} € — Cash : ${Number(part.cash).toFixed(2)} €.`);
    }

    if (side === 'sell') {
        const { data: orders, error: errOrders } = await supabase
            .from('tl_orders').select('side, quantite, symbole')
            .eq('participant_id', participantId).eq('statut', 'execute');
        if (errOrders) throw errOrders;

        let possede = 0;
        for (const o of orders || []) {
            if (String(o.symbole).toUpperCase() !== symbol) continue;
            const q = Number(o.quantite) || 0;
            possede += (o.side === 'buy' ? q : -q);
        }

        if (qte > possede) {
            return erreur(res, 400, possede > 0
                ? `Vous ne possédez que ${possede} × ${symbol}. Vente refusée.`
                : `Vous ne possédez aucune action ${symbol}. Vente refusée.`);
        }
    }

    const { error: errInsert } = await supabase.from('tl_orders').insert({
        id: 'ord_' + crypto.randomUUID(),
        session_id: part.session_id,
        participant_id: participantId,
        symbole: symbol,
        side,
        quantite: qte,
        prix: px,
        statut: 'execute'
    });
    if (errInsert) throw errInsert;

    const nouveauCash = side === 'buy' ? Number(part.cash) - montant : Number(part.cash) + montant;
    const { error: errUpdate } = await supabase
        .from('tl_participants').update({ cash: nouveauCash }).eq('id', participantId);
    if (errUpdate) throw errUpdate;

    console.log(` ${participantId} : ${side.toUpperCase()} ${qte} × ${symbol} @ ${px}`);
    res.json({ success: true, message: "Ordre exécuté", cash: nouveauCash });
}));

module.exports = router;
