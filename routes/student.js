const router = require('express').Router();
const supabase = require('../config/supabase');
const { creerJeton, verifierJeton } = require('../middleware/auth');
const { findSessionByCode, getStudentJoinedSessions } = require('../services/db');
const {
    erreur, wrap, toParticipant, hashPassword, verifyPassword,
    isValidStudentNumber, MSG_NUM_INVALIDE
} = require('../services/outils');

const jetonCompte = (studentNumber, name) =>
    creerJeton({ role: 'student_account', studentNumber, name });

const jetonSession = (participantId, sessionId, studentNumber) =>
    creerJeton({ role: 'student', participantId, sessionId, studentNumber });

router.post('/register', wrap(async (req, res) => {
    const num = String(req.body.studentNumber || '').replace(/\s+/g, '');
    const name = String(req.body.name || '').trim();
    const password = String(req.body.password || '');

    if (!num || !name || !password) return erreur(res, 400, "Tous les champs sont obligatoires.");
    if (!isValidStudentNumber(num)) return erreur(res, 400, MSG_NUM_INVALIDE);
    if (password.length < 4) return erreur(res, 400, "Le mot de passe doit contenir au moins 4 caractères.");

    const { data: existing } = await supabase
        .from('tl_students').select('student_number').eq('student_number', num).maybeSingle();
    if (existing) return erreur(res, 409, "Ce numéro étudiant possède déjà un compte. Connectez-vous.");

    const { error } = await supabase.from('tl_students').insert({
        student_number: num,
        name,
        password_hash: hashPassword(password)
    });
    if (error) throw error;

    res.status(201).json({
        success: true,
        accountToken: jetonCompte(num, name),
        student: { studentNumber: num, name },
        sessions: []
    });
}));

router.post('/login', wrap(async (req, res) => {
    const num = String(req.body.studentNumber || '').replace(/\s+/g, '');
    const password = String(req.body.password || '');

    if (!num || !password) return erreur(res, 400, "Numéro étudiant et mot de passe requis.");
    if (!isValidStudentNumber(num)) return erreur(res, 400, MSG_NUM_INVALIDE);

    const { data: student, error } = await supabase
        .from('tl_students').select('*').eq('student_number', num).maybeSingle();
    if (error) throw error;

    if (!student || !verifyPassword(password, student.password_hash)) {
        return erreur(res, 401, "Numéro étudiant ou mot de passe incorrect.");
    }

    res.json({
        success: true,
        accountToken: jetonCompte(student.student_number, student.name),
        student: { studentNumber: student.student_number, name: student.name },
        sessions: await getStudentJoinedSessions(student.student_number)
    });
}));

router.get('/my-sessions', verifierJeton, wrap(async (req, res) => {
    const studentNumber = req.user.studentNumber;
    if (!studentNumber) return erreur(res, 401, "Compte étudiant requis.");

    res.json({ success: true, sessions: await getStudentJoinedSessions(studentNumber) });
}));

router.post('/select-session', verifierJeton, wrap(async (req, res) => {
    const studentNumber = req.user.studentNumber;
    const { sessionId } = req.body;
    if (!studentNumber || !sessionId) return erreur(res, 400, "Session invalide.");

    const { data: participant, error } = await supabase
        .from('tl_participants').select('*')
        .eq('session_id', sessionId).eq('student_number', studentNumber)
        .maybeSingle();
    if (error) throw error;
    if (!participant) return erreur(res, 403, "Vous n'êtes pas inscrit à cette session.");

    const { data: session } = await supabase
        .from('tl_sessions').select('*').eq('id', sessionId).single();
    if (!session || !session.is_active) return erreur(res, 400, "Cette session est clôturée.");

    res.json({
        success: true,
        sessionId: session.id,
        sessionName: session.name,
        participant: toParticipant(participant),
        token: jetonSession(participant.id, session.id, studentNumber)
    });
}));

router.post('/join-with-code', verifierJeton, wrap(async (req, res) => {
    const studentNumber = req.user.studentNumber;
    const code = String(req.body.code || '').trim().toUpperCase();

    if (!studentNumber) return erreur(res, 401, "Veuillez d'abord vous connecter avec votre numéro étudiant.");
    if (!code) return erreur(res, 400, "Veuillez entrer un code de session.");

    const session = await findSessionByCode(code);
    if (!session) return erreur(res, 404, "Code de session invalide.");
    if (!session.is_active) return erreur(res, 400, "Cette session est terminée.");

    const today = new Date().toISOString().split('T')[0];
    if (session.end_date && today > session.end_date) {
        return erreur(res, 400, "Ce code de session a expiré.");
    }

    const { data: student } = await supabase
        .from('tl_students').select('name').eq('student_number', studentNumber).maybeSingle();
    const studentName = student?.name || req.user.name || studentNumber;

    let { data: participant, error: errPart } = await supabase
        .from('tl_participants').select('*')
        .eq('session_id', session.id).eq('student_number', studentNumber)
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
                email: `${studentNumber}@etu.tradelab.fr`,
                value: session.initial_capital,
                cash: session.initial_capital,
                positions: 0,
                status: " Connecté"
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
        token: jetonSession(participant.id, session.id, studentNumber)
    });
}));

module.exports = router;
