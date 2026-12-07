const express = require('express');
const path = require('path');
const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

const http = require('http');
const { Server } = require('socket.io');

const app = express();
const PORT = process.env.PORT || 3000;
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// ==========================================
// CONNEXION SUPABASE
//===========================================

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_KEY) {
    console.error("❌ Variables SUPABASE_URL et SUPABASE_KEY manquantes (Render > Environment).");
    process.exit(1);
}

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

// ==========================================
// MIDDLEWARES
// ========================

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

// ==========================================
// TEMPS RÉEL (SOCKET.IO)
// ==========================================

let connectedStudents = {};

io.on('connection', (socket) => {
    socket.on('student_login', (participantId) => {
        connectedStudents[socket.id] = participantId;
        console.log(`🟢 Élève connecté (Socket: ${socket.id}, ID: ${participantId})`);
        
        io.emit('update_prof_dashboard');
    });

    socket.on('disconnect', () => {
        if (connectedStudents[socket.id]) {
            console.log(`🔴 Élève déconnecté (ID: ${connectedStudents[socket.id]})`);
            delete connectedStudents[socket.id];
            io.emit('update_prof_dashboard');
        }
    });
});
// ========================================================
// SÉCURITÉ ET IDENTIFICATION (Professeur & Élèves)
// ========================================================

// Mot de passe et clé secrète (récupérés depuis Render, ou valeur par défaut)
const ADMIN_PASS = process.env.ADMIN_PASSWORD || 'test124';
const SECRET_KEY = process.env.AUTH_SECRET || 'super_secret_tradelab_2026';

// Fonction pour fabriquer un jeton sécurisé
function creerJeton(data) {
    const payload = Buffer.from(JSON.stringify(data)).toString('base64');
    const signature = crypto.createHmac('sha256', SECRET_KEY).update(payload).digest('base64');
    return `${payload}.${signature}`;
}

// Middleware pour vérifier l'identité à chaque requête
function verifierJeton(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ success: false, message: "Non autorisé" });

    try {
        const [payload, signature] = token.split('.');
        const expectedSignature = crypto.createHmac('sha256', SECRET_KEY).update(payload).digest('base64');
        if (signature === expectedSignature) {
            req.user = JSON.parse(Buffer.from(payload, 'base64').toString('utf8'));
            return next();
        }
    } catch (e) {}
    return res.status(403).json({ success: false, message: "Jeton invalide" });
}

// ==========================================
// OUTILS
// ==========================================

// Convertit une ligne Supabase en objet attendu par le site (mêmes noms qu'avant)
function toParticipant(p) {
    return {
        id: p.id,
        name: p.name,
        email: p.email,
        value: Number(p.value),
        cash: Number(p.cash),
        positions: p.positions,
        status: p.status
    };
}

function toSession(s, participants = []) {
    return {
        id: s.id,
        name: s.name,
        code: s.code,
        startDate: s.start_date,
        endDate: s.end_date,
        initialCapital: Number(s.initial_capital),
        adminId: s.admin_id,
        isActive: s.is_active,
        participants: participants.map(toParticipant)
    };
}

function generateSecureCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars[crypto.randomInt(chars.length)];
    }
    return code;
}

// Renvoie une erreur JSON propre si quelque chose plante
const wrap = (fn) => (req, res) =>
    fn(req, res).catch((error) => {
        console.error("❌ Erreur :", error);
        res.status(500).json({ success: false, message: "Erreur serveur." });
    });

async function findSessionByCode(code) {
    const { data, error } = await supabase.from('tl_sessions').select('*').eq('code', code).maybeSingle();
    if (error) throw error;
    return data;
}

async function getParticipants(sessionId) {
    const { data, error } = await supabase
        .from('tl_participants')
        .select('*')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true });
    if (error) throw error;
    return data.map(toParticipant);
}

// Récupère une URL externe avec un petit cache mémoire (évite de marteler les sites sources)
const cache = {};

async function cachedFetch(key, urls, ttlMs) {
    const hit = cache[key];
    if (hit && Date.now() - hit.t < ttlMs) return hit.body;

    const liste = Array.isArray(urls) ? urls : [urls];
    let derniereErreur = null;

    // On essaie chaque URL à tour de rôle jusqu'à ce qu'une réponde
    for (const url of liste) {
        try {
            const r = await fetch(url, {
                headers: { 'User-Agent': 'Mozilla/5.0 (TradeLab)' },
                signal: AbortSignal.timeout(8000)
            });
            if (!r.ok) throw new Error(`HTTP ${r.status} (${url})`);
            const body = await r.text();
            cache[key] = { t: Date.now(), body };
            return body;
        } catch (e) {
            derniereErreur = e;
            console.error('⚠️ Source indisponible :', e.message);
        }
    }

    // Toutes les sources ont échoué : on renvoie l'ancien cache s'il existe, même périmé
    if (hit) return hit.body;
    throw derniereErreur;
}


// ==========================================
// ROUTES API - AUTHENTIFICATION
// ==========================================

// 1. ROUTE : Connexion du professeur
app.post('/api/auth/admin-login', (req, res) => {
    const { password } = req.body;
    if (password === ADMIN_PASS) {
        return res.json({ success: true, token: creerJeton({ role: 'admin' }) });
    }
    res.status(401).json({ success: false, message: "Mot de passe incorrect" });
});

// SÉCURITÉ : Protéger TOUTES les routes /api/admin/...
// Ce bloc empêche quiconque d'accéder aux routes admin sans être le professeur
app.use('/api/admin', verifierJeton, (req, res, next) => {
    if (req.user.role !== 'admin') return res.status(403).json({ success: false, message: "Accès refusé" });
    next();
});

// ==========================================
// ROUTES API - ADMIN ET SESSIONS
// ==========================================

app.get('/api/test', (req, res) => {
    res.json({
        success: true,
        message: "API TradeLab opérationnelle",
        date: new Date().toISOString()
    });
});

// ADMIN — VOIR LES PORTEFEUILLES EN DIRECT
app.get('/api/admin/live-portfolios', wrap(async (req, res) => {
    const activeParticipantIds = [...new Set(Object.values(connectedStudents))];

    if (activeParticipantIds.length === 0) {
        return res.json({ success: true, participants: [] });
    }
    const { data, error } = await supabase
        .from('tl_participants')
        .select('*')
        .in('id', activeParticipantIds);

    if (error) throw error;
    res.json({
        success: true,
        participants: data.map(toParticipant)
    });
}));


// ADMIN — RÉCUPÉRER LES SESSIONS
app.get('/api/admin/sessions', wrap(async (req, res) => {
    const { data, error } = await supabase
        .from('tl_sessions')
        .select('*, tl_participants(*)')
        .order('created_at', { ascending: true });
    if (error) throw error;
    res.json(data.map(s => toSession(s, s.tl_participants || [])));
}));

// ADMIN — CRÉER UNE SESSION
app.post('/api/admin/sessions', wrap(async (req, res) => {
    console.log("POST /api/admin/sessions", req.body);

    const { name, startDate, endDate, initialCapital } = req.body;

    if (!name || !startDate || !endDate || !initialCapital) {
        return res.status(400).json({ success: false, message: "Tous les champs sont obligatoires." });
    }

    if (new Date(endDate) < new Date(startDate)) {
        return res.status(400).json({ success: false, message: "La date de fin doit être après la date de début." });
    }

    const capital = Number(initialCapital);
    if (!Number.isFinite(capital) || capital <= 0) {
        return res.status(400).json({ success: false, message: "Le capital initial doit être supérieur à 0." });
    }

    // On réessaie si le code (ou l'id) existe déjà
    let created = null;
    for (let essai = 0; essai < 5 && !created; essai++) {
        const { data, error } = await supabase
            .from('tl_sessions')
            .insert({
                id: `sess_${Date.now()}`,
                name: name.trim(),
                code: generateSecureCode(),
                start_date: startDate,
                end_date: endDate,
                initial_capital: capital
            })
            .select()
            .single();

        if (!error) created = data;
        else if (error.code !== '23505') throw error; // 23505 = doublon
    }

    if (!created) {
        return res.status(500).json({ success: false, message: "Impossible de générer un code unique." });
    }

    console.log("✅ Session créée :", created.id, created.code);
    res.status(201).json({
        success: true,
        message: "Session créée avec succès.",
        session: toSession(created, [])
    });
}));

// ADMIN — FERMER UNE SESSION
app.post('/api/admin/sessions/:id/close', wrap(async (req, res) => {
    const { data, error } = await supabase
        .from('tl_sessions')
        .update({ is_active: false })
        .eq('id', req.params.id)
        .select();
    if (error) throw error;

    if (!data || data.length === 0) {
        return res.status(404).json({ success: false, message: "Session introuvable." });
    }

    console.log("🔒 Session clôturée :", req.params.id);
    res.json({ success: true, message: "Session clôturée avec succès." });
}));


// ==========================================
// ROUTES API - PARCOURS ÉLÈVE
// ==========================================

// ÉLÈVE — REJOINDRE UNE SESSION (ancienne route)
app.post('/api/student/join', wrap(async (req, res) => {
    const { email, sessionCode } = req.body;

    if (!email || !sessionCode) {
        return res.status(400).json({ success: false, message: "Email et code de session obligatoires." });
    }

    const session = await findSessionByCode(sessionCode.trim().toUpperCase());

    if (!session) {
        return res.status(404).json({ success: false, message: "Code de session invalide." });
    }

    if (!session.is_active) {
        return res.status(400).json({ success: false, message: "Cette session est terminée." });
    }

    const { data: existing, error: errExisting } = await supabase
        .from('tl_participants')
        .select('id')
        .eq('session_id', session.id)
        .eq('email', email)
        .maybeSingle();
    if (errExisting) throw errExisting;

    if (existing) {
        return res.status(400).json({ success: false, message: "Vous avez déjà rejoint cette session." });
    }

    const { error } = await supabase.from('tl_participants').insert({
        id: `el_${Date.now()}`,
        session_id: session.id,
        name: email.split('@')[0],
        email,
        value: session.initial_capital,
        cash: session.initial_capital,
        positions: 0,
        status: "🟢 Connecté"
    });
    if (error) throw error;

    res.json({
        success: true,
        message: "Session rejointe avec succès !",
        sessionId: session.id,
        sessionName: session.name,
        code: session.code
    });
}));

// PARCOURS ÉLÈVE : Étape 1 — Vérification et prévisualisation du code
app.post('/api/student/verify-code', wrap(async (req, res) => {
    const { code } = req.body;

    if (!code || !code.trim()) {
        return res.status(400).json({ success: false, error: 'empty', message: "Veuillez entrer un code de session." });
    }

    const session = await findSessionByCode(code.toUpperCase().trim());

    if (!session) {
        return res.status(404).json({ success: false, error: 'invalid', message: "Code invalide ou expiré. Vérifiez votre code et réessayez." });
    }

    if (!session.is_active) {
        return res.status(400).json({ success: false, error: 'deactivated', message: "Cette session a été désactivée ou est terminée." });
    }

    const today = new Date().toISOString().split('T')[0];
    if (session.end_date && today > session.end_date) {
        return res.status(400).json({ success: false, error: 'expired', message: "Ce code a expiré." });
    }

    res.json({
        success: true,
        session: {
            id: session.id,
            name: session.name,
            startDate: session.start_date,
            endDate: session.end_date,
            initialCapital: Number(session.initial_capital),
            institution: "TradeLab Academic Platform"
        }
    });
}));

// PARCOURS ÉLÈVE : Étape 2 — Initialisation officielle de la session de l'étudiant
app.post('/api/student/start-simulation', wrap(async (req, res) => {
    const { sessionId, studentName } = req.body;

    const { data: session, error: errSession } = await supabase
        .from('tl_sessions')
        .select('*')
        .eq('id', sessionId)
        .maybeSingle();
    if (errSession) throw errSession;

    if (!session || !session.is_active) {
        return res.status(400).json({ success: false, message: "Session invalide ou inactive." });
    }

    const name = studentName && studentName.trim() ? studentName.trim() : `Étudiant_${Math.floor(Math.random() * 900 + 100)}`;
    const email = `${name.toLowerCase().replace(/\s+/g, '')}@etudiant.fr`;

    let { data: participant, error: errPart } = await supabase
        .from('tl_participants')
        .select('*')
        .eq('session_id', session.id)
        .eq('email', email)
        .maybeSingle();
    if (errPart) throw errPart;

    if (!participant) {
        const { data, error } = await supabase
            .from('tl_participants')
            .insert({
                id: `el_${Date.now()}`,
                session_id: session.id,
                name,
                email,
                value: session.initial_capital,
                cash: session.initial_capital,
                positions: 0,
                status: "🟢 Connecté"
            })
            .select()
            .single();
        if (error) throw error;
        participant = data;
    }

    // --- NOUVEAU : On génère le jeton (token) pour l'élève et on lui envoie ---
    res.json({
        success: true,
        sessionId: session.id,
        sessionName: session.name,
        participant: toParticipant(participant),
        token: creerJeton({ role: 'student', participantId: participant.id, sessionId: session.id })
    });
}));

// ==========================================
// ROUTES API - ORDRES (Achat/Vente Élève)
// ==========================================

app.post('/api/student/orders', verifierJeton, wrap(async (req, res) => {
    // on ignore req.body.participantId
    // On utilise UNIQUEMENT l'ID du token signé
    const participantId = req.user.participantId;
    if (!participantId) {
        return res.status(401).json({ success: false, message: "Jeton élève invalide." });
    }

    const { symbole, side, quantite, prix } = req.body;

    // validations strictes
    if (!symbole || typeof symbole !== 'string' || !symbole.trim()) {
        return res.status(400).json({ success: false, message: "Symbole manquant." });
    }
    if (side !== 'buy' && side !== 'sell') {
        return res.status(400).json({ success: false, message: "Type d'ordre invalide." });
    }
    const qte = Number(quantite);
    const px  = Number(prix);
    if (!Number.isInteger(qte) || qte <= 0 || qte > 100000) {
        return res.status(400).json({ success: false, message: "Quantité invalide (entier > 0 requis)." });
    }
    if (!Number.isFinite(px) || px <= 0 || px > 1000000) {
        return res.status(400).json({ success: false, message: "Prix invalide." });
    }
    const symbol = symbole.trim().toUpperCase();

    // A. Charger l'élève
    const { data: part, error: errPart } = await supabase
        .from('tl_participants').select('*').eq('id', participantId).single();
    if (errPart || !part) {
        return res.status(404).json({ success: false, message: "Élève introuvable." });
    }

    // B. Vérifier que la session est toujours ouverte
    const { data: session } = await supabase
        .from('tl_sessions').select('is_active').eq('id', part.session_id).single();
    if (!session || !session.is_active) {
        return res.status(400).json({ success: false, message: "La session est clôturée." });
    }

    const montant = qte * px;

    // C. vérifier cash suffisant
    if (side === 'buy' && Number(part.cash) < montant) {
        return res.status(400).json({
            success: false,
            message: `Fonds insuffisants. Coût : ${montant.toFixed(2)} € — Cash : ${Number(part.cash).toFixed(2)} €.`
        });
    }

    // D. reconstituer la position réelle depuis tl_orders
    if (side === 'sell') {
        const { data: orders, error: errOrders } = await supabase
            .from('tl_orders')
            .select('side, quantite, symbole')
            .eq('participant_id', participantId)
            .eq('statut', 'execute');
        if (errOrders) throw errOrders;

        // On filtre en JS sur le symbole uppercase (robuste à la casse des vieux ordres)
        let possede = 0;
        for (const o of orders || []) {
            if (String(o.symbole).toUpperCase() !== symbol) continue;
            const q = Number(o.quantite) || 0;
            possede += (o.side === 'buy' ? q : -q);
        }

        if (qte > possede) {
            return res.status(400).json({
                success: false,
                message: possede > 0
                    ? `Vous ne possédez que ${possede} × ${symbol}. Vente refusée.`
                    : `Vous ne possédez aucune action ${symbol}. Vente refusée.`
            });
        }
    }

    // E. Insérer l'ordre (toujours en MAJUSCULES pour cohérence)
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

    // F. Mettre à jour le cash
    const nouveauCash = side === 'buy'
        ? Number(part.cash) - montant
        : Number(part.cash) + montant;
    const { error: errUpdate } = await supabase
        .from('tl_participants').update({ cash: nouveauCash }).eq('id', participantId);
    if (errUpdate) throw errUpdate;

    console.log(`💸 ${participantId} : ${side.toUpperCase()} ${qte} × ${symbol} @ ${px} (cash=${nouveauCash.toFixed(2)})`);

    res.json({
        success: true,
        message: "Ordre exécuté",
        cash: nouveauCash
    });
}));

// ==========================
// ROUTES API - Portefeuille 
// ==========================

app.get('/api/student/portfolio', verifierJeton, wrap(async (req, res) => {
    // L'id vient du jeton (un élève ne peut pas lire le portefeuille d'un autre)
    const id = req.user.participantId;
    if (!id) return res.status(400).json({ success: false, message: "ID manquant." });

    const { data: participant } = await supabase
        .from('tl_participants').select('*').eq('id', id).single();
    if (!participant) return res.status(404).json({ success: false, message: "Participant introuvable." });

    const { data: session } = await supabase
        .from('tl_sessions').select('*').eq('id', participant.session_id).single();
    if (!session) return res.status(404).json({ success: false, message: "Session introuvable." });

    // Ordres exécutés de l'élève
    const { data: orders } = await supabase
        .from('tl_orders').select('*')
        .eq('participant_id', id).eq('statut', 'execute')
        .order('created_at', { ascending: true });

    // Tous les participants de la session (pour le classement)
    const { data: peers } = await supabase
        .from('tl_participants').select('id, value')
        .eq('session_id', participant.session_id);
    const tous = peers || [];

    const capital = Number(session.initial_capital);
    const positions = {};
    const history = [];
    const series = [{ date: session.created_at || orders?.[0]?.created_at || new Date().toISOString(), value: capital }];
    let realise = 0;     // gains réalisés (ventes)

    (orders || []).forEach(o => {
        const qte = Number(o.quantite);
        const prix = Number(o.prix);

        history.unshift({
            date: o.created_at, symbole: o.symbole, side: o.side,
            quantite: qte, prix: prix, montant: qte * prix,
            commentaire: o.commentaire || ''
        });

        const p = positions[o.symbole] || (positions[o.symbole] = { symbole: o.symbole, quantite: 0, cout: 0 });
        if (o.side === 'buy') {
            p.quantite += qte;
            p.cout += qte * prix;
        } else {
            const pru = p.quantite > 0 ? p.cout / p.quantite : 0;      // prix moyen
            realise += Math.min(qte, p.quantite) * (prix - pru);
            p.quantite = Math.max(0, p.quantite - qte);
            p.cout = p.quantite * pru;
        }
        series.push({ date: o.created_at, value: capital + realise });
    });

    // Prix actuel = dernier prix d'échange du symbole dans la session
    const ouvertes = Object.values(positions).filter(p => p.quantite > 0);
    const dernierPrix = {};
    if (ouvertes.length) {
        const { data: derniers } = await supabase
            .from('tl_orders').select('symbole, prix')
            .in('participant_id', tous.map(p => p.id))
            .in('symbole', ouvertes.map(p => p.symbole))
            .eq('statut', 'execute')
            .order('created_at', { ascending: false })
            .limit(1000);
        (derniers || []).forEach(o => {
            if (!(o.symbole in dernierPrix)) dernierPrix[o.symbole] = Number(o.prix);
        });
    }

    const lignes = ouvertes.map(p => {
        const prixAchat = p.cout / p.quantite;
        const prixActuel = dernierPrix[p.symbole] ?? prixAchat;
        const valeur = p.quantite * prixActuel;
        return {
            symbole: p.symbole,
            quantite: p.quantite,
            prix_achat: prixAchat,
            prix_actuel: prixActuel,
            valeur: valeur,
            pourcentage: p.cout > 0 ? ((valeur - p.cout) / p.cout) * 100 : 0
        };
    });

    const cash = Number(participant.cash);
    const totalValue = cash + lignes.reduce((s, l) => s + l.valeur, 0);
    series.push({ date: new Date().toISOString(), value: totalValue });

    // Enregistre ma valeur (sert au classement) puis calcule mon rang
    await supabase.from('tl_participants')
        .update({ value: totalValue, positions: lignes.length }).eq('id', id);
    const rank = 1 + tous.filter(p => String(p.id) !== String(id) && Number(p.value) > totalValue).length;

    res.json({
        success: true,
        data: {
            name: participant.pseudo || participant.name || participant.nom ||
                  participant.username || participant.prenom || 'Participant',
            cash: cash,
            capital: capital,
            totalValue: totalValue,
            rank: rank,
            total: tous.length,
            positions: lignes,
            history: history,
            series: series,
            allocation: {
                labels: [...lignes.map(l => l.symbole), ...(cash > 0 ? ['Liquidités'] : [])],
                values: [...lignes.map(l => l.valeur), ...(cash > 0 ? [cash] : [])]
            }
        }
    });
}));

// ==========================================
// ROUTES API - DIVERS
// ==========================================

// CLASSEMENT (première session active)
app.get('/api/leaderboard', wrap(async (req, res) => {
    const { data: active, error } = await supabase
        .from('tl_sessions')
        .select('id')
        .eq('is_active', true)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();
    if (error) throw error;

    if (!active) {
        return res.json([]);
    }
    res.json(await getParticipants(active.id));
}));

app.get('/api/sessions/:sessionId/leaderboard', wrap(async (req, res) => {
    const { data: session, error } = await supabase
        .from('tl_sessions')
        .select('id, name')
        .eq('id', req.params.sessionId)
        .maybeSingle();
    if (error) throw error;

    if (!session) {
        return res.status(404).json({ error: "Session introuvable." });
    }

    const participants = await getParticipants(session.id);
    res.json({
        sessionName: session.name,
        totalParticipants: participants.length,
        participants
    });
}));

// Liste des flux à fusionner : ajoute les tiens ici
const NEWS_FEEDS = [
    'https://services.lesechos.fr/rss/les-echos-finance-marches.xml',
    'https://www.lefigaro.fr/rss/figaro_economie.xml',
    'https://www.lemonde.fr/economie/rss_full.xml'
];

async function getMergedNews() {
    const hit = cache['news-merged'];
    if (hit && Date.now() - hit.t < 5 * 60e3) return hit.body;

    // On interroge tous les flux en parallèle ; un flux en panne n'empêche pas les autres
    const results = await Promise.allSettled(NEWS_FEEDS.map(async (url) => {
        const r = await fetch(url, {
            headers: { 'User-Agent': 'Mozilla/5.0 (TradeLab)' },
            signal: AbortSignal.timeout(8000)
        });
        if (!r.ok) throw new Error(`HTTP ${r.status} (${url})`);
        return r.text();
    }));

    const items = [];
    const vus = new Set();

    results.forEach((res) => {
        if (res.status !== 'fulfilled') {
            console.error('⚠️ Flux indisponible :', res.reason.message);
            return;
        }
        (res.value.match(/<item[\s>][\s\S]*?<\/item>/g) || []).forEach((bloc) => {
            const lien = (bloc.match(/<link>(?:<!\[CDATA\[)?\s*(.*?)\s*(?:\]\]>)?<\/link>/) || [])[1];
            if (!lien || vus.has(lien)) return;      // évite les doublons
            vus.add(lien);
            const date = new Date((bloc.match(/<pubDate>(.*?)<\/pubDate>/) || [])[1] || 0);
            items.push({ bloc, time: date.getTime() || 0 });
        });
    });

    if (items.length === 0) {
        if (hit) return hit.body;                    // tout est en panne : ancien cache
        throw new Error('Aucun flux disponible');
    }

    items.sort((a, b) => b.time - a.time);           // les plus récents d'abord
    const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>${items.map(i => i.bloc).join('\n')}</channel></rss>`;

    cache['news-merged'] = { t: Date.now(), body };
    return body;
}

app.get('/api/news', async (req, res) => {
    try {
        res.type('application/xml').send(await getMergedNews());
    } catch (e) {
        console.error('Erreur /api/news :', e.message);
        res.status(502).json({ message: "Impossible de récupérer les actualités." });
    }
});

// AGENDA ÉCONOMIQUE (cache de 15 min)
app.get('/api/calendar', async (req, res) => {
    try {
        const json = await cachedFetch('calendar',
            'https://nfs.faireconomy.media/ff_calendar_thisweek.json', 15 * 60e3);
        res.type('application/json').send(json);
    } catch (e) {
        console.error('Erreur /api/calendar :', e.message);
        res.status(502).json({ message: "Impossible de récupérer l'agenda." });
    }
});

const yfModule = require('yahoo-finance2').default;
const yahooFinance = typeof yfModule === 'function' ? new yfModule() : yfModule;

const YAHOO_MAP = {
    // Actions
    'AAPL': 'AAPL',
    'MC.PA': 'MC.PA',
    'TTE': 'TTE.PA',
    'MSFT': 'MSFT',
    'TSLA': 'TSLA',
    'AMZN': 'AMZN',
    'NVDA': 'NVDA',
    'GOOGL': 'GOOGL',
    // Indices
    '^FCHI': '^FCHI',
    '^GSPC': '^GSPC',
    '^IXIC': '^IXIC',
    '^DJI': '^DJI',
    '^GDAXI': '^GDAXI',
    '^FTSE': '^FTSE',
    '^N225': '^N225',
    '^HSI': '^HSI',
    // Devises
    'EUR/USD': 'EURUSD=X',
    'EUR/JPY': 'EURJPY=X',
    'GBP/USD': 'GBPUSD=X',
    'EUR/GBP': 'EURGBP=X',
    'USD/JPY': 'USDJPY=X',
    'AUD/USD': 'AUDUSD=X',
    'EUR/CHF': 'EURCHF=X',
    'USD/CAD': 'USDCAD=X'
};

let marketCache = { timestamp: 0, data: null };

// Cours en direct (Actions + Indices + Devises) avec cache de 60s
app.get('/api/market/all', async (req, res) => {
    const now = Date.now();
    if (marketCache.data && now - marketCache.timestamp < 60_000) {
        return res.json({ success: true, cached: true, quotes: marketCache.data });
    }

    try {
        const yahooSymbols = Object.values(YAHOO_MAP);
        const results = await yahooFinance.quote(yahooSymbols);
        const byYahooSymbol = Object.fromEntries(results.map(q => [q.symbol, q]));
        const quotes = {};

        for (const [appTicker, ySymbol] of Object.entries(YAHOO_MAP)) {
            const q = byYahooSymbol[ySymbol];
            if (!q || typeof q.regularMarketPrice !== 'number') continue;

            quotes[appTicker] = {
                price: q.regularMarketPrice,
                changePct: Number((q.regularMarketChangePercent || 0).toFixed(2)),
                peRatio: q.trailingPE ? Number(q.trailingPE.toFixed(1)) : null
            };
        }

        marketCache = { timestamp: now, data: quotes };
        res.json({ success: true, cached: false, quotes });
    } catch (err) {
        console.error('Erreur Yahoo Finance :', err.message);
        res.status(502).json({ success: false, message: 'Données indisponibles' });
    }
});

// Courbes historiques réelles (1J, 7J, 1M, 6M, 1A)
app.get('/api/market/chart/:ticker', async (req, res) => {
    const ySymbol = YAHOO_MAP[req.params.ticker] || req.params.ticker;
    const period = req.query.period || '1y';

    const ranges = {
        '1d':  { days: 1,   interval: '15m' },
        '7d':  { days: 7,   interval: '1h' },
        '1mo': { days: 30,  interval: '1d' },
        '6mo': { days: 182, interval: '1d' },
        '1y':  { days: 365, interval: '1wk' }
    };
    const cfg = ranges[period] || ranges['1y'];
    const period1 = new Date(Date.now() - cfg.days * 86400_000);

    try {
        const result = await yahooFinance.chart(ySymbol, { period1, interval: cfg.interval });
        const prices = (result.quotes || [])
            .map(p => p.close)
            .filter(v => typeof v === 'number');

        res.json({ success: true, prices });
    } catch (err) {
        res.status(502).json({ success: false });
    }
});

// ==========================================
// ROUTE CATCH-ALL (DOIT TOUJOURS ÊTRE EN DERNIER)
// ==========================================

app.get('/{*path}', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// ==========================================
// DÉMARRAGE
// ==========================================

server.listen(PORT, () => {
    console.log('');
    console.log('====================================');
    console.log('🚀 TradeLab démarré');
    console.log(`🌐 http://localhost:${PORT}`);
    console.log(`🧪 http://localhost:${PORT}/api/test`);
    console.log('====================================');
    console.log('');
});