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
// ==========================================

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_KEY) {
    console.error("❌ Variables SUPABASE_URL et SUPABASE_KEY manquantes (Render > Environment).");
    process.exit(1);
}

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

// ==========================================
// MIDDLEWARES
// ==========================================

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

// ==========================================
// TEMPS RÉEL (SOCKET.IO)
// ==========================================

let connectedStudents = {};
let liveQuotesCache = {};

io.on('connection', (socket) => {
    // Envoie immédiatement les derniers cours connus au nouvel arrivant
    if (Object.keys(liveQuotesCache).length > 0) {
        socket.emit('market:update', liveQuotesCache);
    }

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

const ADMIN_PASS = process.env.ADMIN_PASSWORD || 'test124';
const SECRET_KEY = process.env.AUTH_SECRET || 'super_secret_tradelab_2026';

function creerJeton(data) {
    const payload = Buffer.from(JSON.stringify(data)).toString('base64');
    const signature = crypto.createHmac('sha256', SECRET_KEY).update(payload).digest('base64');
    return `${payload}.${signature}`;
}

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

function toParticipant(p) {
    return {
        id: p.id,
        studentNumber: p.student_number || null,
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

const cache = {};

async function cachedFetch(key, urls, ttlMs) {
    const hit = cache[key];
    if (hit && Date.now() - hit.t < ttlMs) return hit.body;

    const liste = Array.isArray(urls) ? urls : [urls];
    let derniereErreur = null;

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

    if (hit) return hit.body;
    throw derniereErreur;
}


// ==========================================
// ROUTES API - AUTHENTIFICATION ADMIN
// ==========================================

app.post('/api/auth/admin-login', (req, res) => {
    const { password } = req.body;
    if (password === ADMIN_PASS) {
        return res.json({ success: true, token: creerJeton({ role: 'admin' }) });
    }
    res.status(401).json({ success: false, message: "Mot de passe incorrect" });
});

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

app.get('/api/admin/sessions', wrap(async (req, res) => {
    const { data, error } = await supabase
        .from('tl_sessions')
        .select('*, tl_participants(*)')
        .order('created_at', { ascending: true });
    if (error) throw error;
    res.json(data.map(s => toSession(s, s.tl_participants || [])));
}));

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
        else if (error.code !== '23505') throw error;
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

app.post('/api/admin/students/:studentNumber/reset-password', wrap(async (req, res) => {
    const rawNum = String(req.params.studentNumber || '').replace(/\s+/g, '');
    const newPassword = String(req.body.newPassword || '');

    if (!isValidStudentNumber(rawNum)) {
        return res.status(400).json({
            success: false,
            message: "Numéro étudiant invalide (8 chiffres requis, ex : 12402285)."
        });
    }
    if (newPassword.length < 4) {
        return res.status(400).json({
            success: false,
            message: "Le nouveau mot de passe doit contenir au moins 4 caractères."
        });
    }

    const { data: student, error: errFind } = await supabase
        .from('tl_students')
        .select('student_number, name')
        .eq('student_number', rawNum)
        .maybeSingle();
    if (errFind) throw errFind;

    if (!student) {
        return res.status(404).json({
            success: false,
            message: `Aucun compte étudiant trouvé pour le numéro ${rawNum}.`
        });
    }

    const { error: errUpdate } = await supabase
        .from('tl_students')
        .update({ password_hash: hashPassword(newPassword) })
        .eq('student_number', rawNum);
    if (errUpdate) throw errUpdate;

    console.log(`🔑 Mot de passe réinitialisé par le professeur pour ${student.name} (${rawNum})`);
    res.json({
        success: true,
        message: `Mot de passe mis à jour pour ${student.name} (${rawNum}).`
    });
}));


// ==========================================
// OUTILS MOTS DE PASSE & NUMÉRO ÉTUDIANT
// ==========================================

function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
    if (!stored || !stored.includes(':')) return false;
    const [salt, key] = stored.split(':');
    const keyBuffer = Buffer.from(key, 'hex');
    const derivedKey = crypto.scryptSync(password, salt, 64);
    return keyBuffer.length === derivedKey.length && crypto.timingSafeEqual(keyBuffer, derivedKey);
}

// Vérifie le format à 8 chiffres (ex : 12402285 -> 1/2 + année 18..27 + 5 chiffres)
function isValidStudentNumber(num) {
    return /^[12](1[89]|2[0-7])\d{5}$/.test(num);
}

async function getStudentJoinedSessions(studentNumber) {
    const { data: participations, error: errPart } = await supabase
        .from('tl_participants')
        .select('*')
        .eq('student_number', studentNumber)
        .order('created_at', { ascending: false });
    if (errPart) throw errPart;

    if (!participations || participations.length === 0) return [];

    const sessionIds = [...new Set(participations.map(p => p.session_id))];
    const { data: sessions, error: errSess } = await supabase
        .from('tl_sessions')
        .select('*')
        .in('id', sessionIds);
    if (errSess) throw errSess;

    const sessionMap = Object.fromEntries((sessions || []).map(s => [s.id, s]));

    return participations
        .filter(p => sessionMap[p.session_id])
        .map(p => {
            const s = sessionMap[p.session_id];
            return {
                participantId: p.id,
                sessionId: s.id,
                sessionName: s.name,
                code: s.code,
                startDate: s.start_date,
                endDate: s.end_date,
                initialCapital: Number(s.initial_capital),
                currentValue: Number(p.value),
                cash: Number(p.cash),
                isActive: Boolean(s.is_active)
            };
        });
}

// ==========================================
// ROUTES API - PARCOURS ÉLÈVE SÉCURISÉ
// ==========================================

// 1. Inscription étudiant (Numéro étu à 8 chiffres + Nom + Mot de passe)
app.post('/api/student/register', wrap(async (req, res) => {
    const rawNum = String(req.body.studentNumber || '').replace(/\s+/g, '');
    const name = String(req.body.name || '').trim();
    const password = String(req.body.password || '');

    if (!rawNum || !name || !password) {
        return res.status(400).json({ success: false, message: "Tous les champs sont obligatoires." });
    }
    if (!isValidStudentNumber(rawNum)) {
        return res.status(400).json({
            success: false,
            message: "Numéro étudiant invalide (8 chiffres requis, ex : 12402285)."
        });
    }
    if (password.length < 4) {
        return res.status(400).json({ success: false, message: "Le mot de passe doit contenir au moins 4 caractères." });
    }

    const { data: existing } = await supabase
        .from('tl_students')
        .select('student_number')
        .eq('student_number', rawNum)
        .maybeSingle();

    if (existing) {
        return res.status(409).json({ success: false, message: "Ce numéro étudiant possède déjà un compte. Connectez-vous." });
    }

    const { error } = await supabase.from('tl_students').insert({
        student_number: rawNum,
        name,
        password_hash: hashPassword(password)
    });
    if (error) throw error;

    const accountToken = creerJeton({ role: 'student_account', studentNumber: rawNum, name });

    res.status(201).json({
        success: true,
        accountToken,
        student: { studentNumber: rawNum, name },
        sessions: []
    });
}));

// 2. Connexion étudiant (Numéro étu à 8 chiffres + Mot de passe)
app.post('/api/student/login', wrap(async (req, res) => {
    const rawNum = String(req.body.studentNumber || '').replace(/\s+/g, '');
    const password = String(req.body.password || '');

    if (!rawNum || !password) {
        return res.status(400).json({ success: false, message: "Numéro étudiant et mot de passe requis." });
    }
    if (!isValidStudentNumber(rawNum)) {
        return res.status(400).json({
            success: false,
            message: "Numéro étudiant invalide (8 chiffres requis, ex : 12402285)."
        });
    }

    const { data: student, error } = await supabase
        .from('tl_students')
        .select('*')
        .eq('student_number', rawNum)
        .maybeSingle();
    if (error) throw error;

    if (!student || !verifyPassword(password, student.password_hash)) {
        return res.status(401).json({ success: false, message: "Numéro étudiant ou mot de passe incorrect." });
    }

    const sessions = await getStudentJoinedSessions(student.student_number);
    const accountToken = creerJeton({
        role: 'student_account',
        studentNumber: student.student_number,
        name: student.name
    });

    res.json({
        success: true,
        accountToken,
        student: { studentNumber: student.student_number, name: student.name },
        sessions
    });
}));

// 3. Récupérer les sessions déjà rejointes par l'étudiant connecté
app.get('/api/student/my-sessions', verifierJeton, wrap(async (req, res) => {
    const studentNumber = req.user.studentNumber;
    if (!studentNumber) {
        return res.status(401).json({ success: false, message: "Compte étudiant requis." });
    }
    const sessions = await getStudentJoinedSessions(studentNumber);
    res.json({ success: true, sessions });
}));

// 4. Reprendre une session déjà rejointe (sans remettre le code)
app.post('/api/student/select-session', verifierJeton, wrap(async (req, res) => {
    const studentNumber = req.user.studentNumber;
    const { sessionId } = req.body;

    if (!studentNumber || !sessionId) {
        return res.status(400).json({ success: false, message: "Session invalide." });
    }

    const { data: participant, error: errPart } = await supabase
        .from('tl_participants')
        .select('*')
        .eq('session_id', sessionId)
        .eq('student_number', studentNumber)
        .maybeSingle();
    if (errPart) throw errPart;

    if (!participant) {
        return res.status(403).json({ success: false, message: "Vous n'êtes pas inscrit à cette session." });
    }

    const { data: session } = await supabase
        .from('tl_sessions')
        .select('*')
        .eq('id', sessionId)
        .single();

    if (!session || !session.is_active) {
        return res.status(400).json({ success: false, message: "Cette session est clôturée." });
    }

    res.json({
        success: true,
        sessionId: session.id,
        sessionName: session.name,
        participant: toParticipant(participant),
        token: creerJeton({
            role: 'student',
            participantId: participant.id,
            sessionId: session.id,
            studentNumber
        })
    });
}));

// 5. Rejoindre une NOUVELLE session avec son code (étudiant connecté)
app.post('/api/student/join-with-code', verifierJeton, wrap(async (req, res) => {
    const studentNumber = req.user.studentNumber;
    const code = String(req.body.code || '').trim().toUpperCase();

    if (!studentNumber) {
        return res.status(401).json({ success: false, message: "Veuillez d'abord vous connecter avec votre numéro étudiant." });
    }
    if (!code) {
        return res.status(400).json({ success: false, message: "Veuillez entrer un code de session." });
    }

    const session = await findSessionByCode(code);
    if (!session) {
        return res.status(404).json({ success: false, message: "Code de session invalide." });
    }
    if (!session.is_active) {
        return res.status(400).json({ success: false, message: "Cette session est terminée." });
    }

    const today = new Date().toISOString().split('T')[0];
    if (session.end_date && today > session.end_date) {
        return res.status(400).json({ success: false, message: "Ce code de session a expiré." });
    }

    const { data: student } = await supabase
        .from('tl_students')
        .select('name')
        .eq('student_number', studentNumber)
        .single();

    const studentName = student?.name || req.user.name || studentNumber;
    const email = `${studentNumber}@etu.tradelab.fr`;

    // Vérifie si l'étudiant a déjà rejoint cette session auparavant
    let { data: participant, error: errPart } = await supabase
        .from('tl_participants')
        .select('*')
        .eq('session_id', session.id)
        .eq('student_number', studentNumber)
        .maybeSingle();
    if (errPart) throw errPart;

    if (!participant) {
        const { data, error } = await supabase
            .from('tl_participants')
            .insert({
                id: `el_${Date.now()}`,
                session_id: session.id,
                student_number: studentNumber,
                name: `${studentName} (${studentNumber})`,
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

    res.json({
        success: true,
        sessionId: session.id,
        sessionName: session.name,
        participant: toParticipant(participant),
        token: creerJeton({
            role: 'student',
            participantId: participant.id,
            sessionId: session.id,
            studentNumber
        })
    });
}));

// ==========================================
// ROUTES API - ORDRES (Achat/Vente Élève)
// ==========================================

app.post('/api/student/orders', verifierJeton, wrap(async (req, res) => {
    const participantId = req.user.participantId;
    if (!participantId) {
        return res.status(401).json({ success: false, message: "Jeton élève invalide." });
    }

    const { symbole, side, quantite, prix } = req.body;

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

    const { data: part, error: errPart } = await supabase
        .from('tl_participants').select('*').eq('id', participantId).single();
    if (errPart || !part) {
        return res.status(404).json({ success: false, message: "Élève introuvable." });
    }

    const { data: session } = await supabase
        .from('tl_sessions').select('is_active').eq('id', part.session_id).single();
    if (!session || !session.is_active) {
        return res.status(400).json({ success: false, message: "La session est clôturée." });
    }

    const montant = qte * px;

    if (side === 'buy' && Number(part.cash) < montant) {
        return res.status(400).json({
            success: false,
            message: `Fonds insuffisants. Coût : ${montant.toFixed(2)} € — Cash : ${Number(part.cash).toFixed(2)} €.`
        });
    }

    if (side === 'sell') {
        const { data: orders, error: errOrders } = await supabase
            .from('tl_orders')
            .select('side, quantite, symbole')
            .eq('participant_id', participantId)
            .eq('statut', 'execute');
        if (errOrders) throw errOrders;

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
    const id = req.user.participantId;
    if (!id) return res.status(400).json({ success: false, message: "ID manquant." });

    const { data: participant } = await supabase
        .from('tl_participants').select('*').eq('id', id).single();
    if (!participant) return res.status(404).json({ success: false, message: "Participant introuvable." });

    const { data: session } = await supabase
        .from('tl_sessions').select('*').eq('id', participant.session_id).single();
    if (!session) return res.status(404).json({ success: false, message: "Session introuvable." });

    const { data: orders } = await supabase
        .from('tl_orders').select('*')
        .eq('participant_id', id).eq('statut', 'execute')
        .order('created_at', { ascending: true });

    const { data: peers } = await supabase
        .from('tl_participants').select('id, value')
        .eq('session_id', participant.session_id);
    const tous = peers || [];

    const capital = Number(session.initial_capital);
    const positions = {};
    const history = [];
    const series = [{ date: session.created_at || orders?.[0]?.created_at || new Date().toISOString(), value: capital }];
    let realise = 0;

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
            const pru = p.quantite > 0 ? p.cout / p.quantite : 0;
            realise += Math.min(qte, p.quantite) * (prix - pru);
            p.quantite = Math.max(0, p.quantite - qte);
            p.cout = p.quantite * pru;
        }
        series.push({ date: o.created_at, value: capital + realise });
    });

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

const NEWS_FEEDS = [
    'https://services.lesechos.fr/rss/les-echos-finance-marches.xml',
    'https://www.lefigaro.fr/rss/figaro_economie.xml',
    'https://www.lemonde.fr/economie/rss_full.xml'
];

async function getMergedNews() {
    const hit = cache['news-merged'];
    if (hit && Date.now() - hit.t < 5 * 60e3) return hit.body;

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
            if (!lien || vus.has(lien)) return;
            vus.add(lien);
            const date = new Date((bloc.match(/<pubDate>(.*?)<\/pubDate>/) || [])[1] || 0);
            items.push({ bloc, time: date.getTime() || 0 });
        });
    });

    if (items.length === 0) {
        if (hit) return hit.body;
        throw new Error('Aucun flux disponible');
    }

    items.sort((a, b) => b.time - a.time);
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

// ==========================================
// MARCHÉS EN TEMPS RÉEL (YAHOO FINANCE + SOCKET.IO)
// ==========================================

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

const YAHOO_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    'Accept': 'application/json'
};

async function fetchYahooChartJson(ySymbol, queryStr) {
    const encoded = encodeURIComponent(ySymbol);
    const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];

    for (const host of hosts) {
        try {
            const r = await fetch(`https://${host}/v8/finance/chart/${encoded}?${queryStr}`, {
                headers: YAHOO_HEADERS,
                signal: AbortSignal.timeout(7000)
            });
            if (r.ok) return await r.json();
        } catch (e) {}
    }
    return null;
}

async function fetchLiveMarket() {
    const quotes = {};

    await Promise.allSettled(
        Object.entries(YAHOO_MAP).map(async ([appTicker, ySymbol]) => {
            const data = await fetchYahooChartJson(ySymbol, 'interval=1m&range=1d');
            const meta = data?.chart?.result?.[0]?.meta;
            if (!meta || typeof meta.regularMarketPrice !== 'number') return;

            const price = meta.regularMarketPrice;
            const prevClose = meta.chartPreviousClose || meta.previousClose || price;
            const changePct = prevClose ? Number((((price - prevClose) / prevClose) * 100).toFixed(2)) : 0;

            quotes[appTicker] = { price, changePct };
        })
    );

    if (Object.keys(quotes).length > 0) {
        liveQuotesCache = quotes;
        io.emit('market:update', quotes);
    }
}

// Lancement immédiat au démarrage + rafraîchissement toutes les 10 secondes
fetchLiveMarket();
setInterval(fetchLiveMarket, 10000);

// Cours en direct (Actions + Indices + Devises)
app.get('/api/market/all', async (req, res) => {
    if (Object.keys(liveQuotesCache).length === 0) {
        await fetchLiveMarket();
    }
    if (Object.keys(liveQuotesCache).length === 0) {
        return res.status(502).json({ success: false, message: 'Données indisponibles' });
    }
    res.json({ success: true, quotes: liveQuotesCache });
});

// Courbes historiques réelles (1J, 7J, 1M, 6M, 1A)
app.get('/api/market/chart/:ticker', async (req, res) => {
    const ySymbol = YAHOO_MAP[req.params.ticker] || req.params.ticker;
    const period = req.query.period || '1y';

    const ranges = {
        '1d':  { range: '1d',  interval: '15m' },
        '7d':  { range: '5d',  interval: '1h'  },
        '1mo': { range: '1mo', interval: '1d'  },
        '6mo': { range: '6mo', interval: '1d'  },
        '1y':  { range: '1y',  interval: '1wk' }
    };
    const cfg = ranges[period] || ranges['1y'];

    const data = await fetchYahooChartJson(ySymbol, `range=${cfg.range}&interval=${cfg.interval}`);
    const closes = data?.chart?.result?.[0]?.indicators?.quote?.[0]?.close || [];
    const prices = closes.filter(v => typeof v === 'number' && !isNaN(v));

    if (prices.length < 2) {
        return res.status(502).json({ success: false, message: 'Données indisponibles' });
    }

    res.json({ success: true, prices });
});
// PALMARÈS DU JOUR (cours réels, cache de 5 min)
// ==========================================
const MOVERS_TICKERS = [
    { ticker: 'AAPL',   nom: 'Apple' },
    { ticker: 'MSFT',   nom: 'Microsoft' },
    { ticker: 'TSLA',   nom: 'Tesla' },
    { ticker: 'AMZN',   nom: 'Amazon' },
    { ticker: 'NVDA',   nom: 'NVIDIA' },
    { ticker: 'GOOGL',  nom: 'Alphabet' },
    { ticker: 'META',   nom: 'Meta' },
    { ticker: 'NFLX',   nom: 'Netflix' },
    { ticker: 'MC.PA',  nom: 'LVMH' },
    { ticker: 'TTE.PA', nom: 'TotalEnergies' },
    { ticker: 'CAP.PA', nom: 'Capgemini' },
    { ticker: 'RNO.PA', nom: 'Renault' },
    { ticker: 'CA.PA',  nom: 'Carrefour' }
];

async function getQuote(t) {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(t.ticker)}?range=1d&interval=1d`;
    const body = await cachedFetch(`quote-${t.ticker}`, url, 5 * 60e3);
    const meta = JSON.parse(body)?.chart?.result?.[0]?.meta;

    const prix = meta?.regularMarketPrice;
    const veille = meta?.previousClose ?? meta?.chartPreviousClose;
    if (!Number.isFinite(prix) || !Number.isFinite(veille) || veille <= 0) {
        throw new Error(`Données incomplètes pour ${t.ticker}`);
    }
    return {
        ticker: t.ticker,
        nom: t.nom,
        prix,
        devise: meta.currency,
        variation: ((prix - veille) / veille) * 100
    };
}

app.get('/api/movers', async (req, res) => {
    try {
        const results = await Promise.allSettled(MOVERS_TICKERS.map(getQuote));
        results.forEach(r => {
            if (r.status === 'rejected') console.error('⚠️ Cours indisponible :', r.reason.message);
        });

        const quotes = results.filter(r => r.status === 'fulfilled').map(r => r.value);
        if (quotes.length < 6) throw new Error(`Seulement ${quotes.length} cours récupérés`);

        quotes.sort((a, b) => b.variation - a.variation);
        const n = Math.min(3, Math.floor(quotes.length / 2));

        res.json({
            gainers: quotes.slice(0, n),
            losers: quotes.slice(-n).reverse(),
            updatedAt: new Date().toISOString()
        });
    } catch (e) {
        console.error('Erreur /api/movers :', e.message);
        res.status(502).json({ message: "Impossible de récupérer le palmarès." });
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