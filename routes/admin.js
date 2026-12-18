const router = require('express').Router();
const supabase = require('../config/supabase');
const state = require('../services/state');
const { verifierJeton, adminSeulement } = require('../middleware/auth');
const {
    erreur, wrap, toParticipant, toSession, generateSecureCode,
    hashPassword, isValidStudentNumber, MSG_NUM_INVALIDE
} = require('../services/outils');

router.use(verifierJeton, adminSeulement);

router.get('/live-portfolios', wrap(async (req, res) => {
    const ids = [...new Set(Object.values(state.connectedStudents))];
    if (ids.length === 0) return res.json({ success: true, participants: [] });

    const { data, error } = await supabase.from('tl_participants').select('*').in('id', ids);
    if (error) throw error;
    res.json({ success: true, participants: data.map(toParticipant) });
}));

router.get('/sessions', wrap(async (req, res) => {
    const { data, error } = await supabase
        .from('tl_sessions')
        .select('*, tl_participants(*)')
        .order('created_at', { ascending: true });
    if (error) throw error;
    res.json(data.map(s => toSession(s, s.tl_participants || [])));
}));

router.post('/sessions', wrap(async (req, res) => {
    const { name, startDate, endDate, initialCapital } = req.body;

    if (!name || !startDate || !endDate || !initialCapital) {
        return erreur(res, 400, "Tous les champs sont obligatoires.");
    }
    if (new Date(endDate) < new Date(startDate)) {
        return erreur(res, 400, "La date de fin doit être après la date de début.");
    }
    const capital = Number(initialCapital);
    if (!Number.isFinite(capital) || capital <= 0) {
        return erreur(res, 400, "Le capital initial doit être supérieur à 0.");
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
    if (!created) return erreur(res, 500, "Impossible de générer un code unique.");

    console.log(" Session créée :", created.id, created.code);
    res.status(201).json({
        success: true,
        message: "Session créée avec succès.",
        session: toSession(created, [])
    });
}));

router.post('/sessions/:id/close', wrap(async (req, res) => {
    const { data, error } = await supabase
        .from('tl_sessions')
        .update({ is_active: false })
        .eq('id', req.params.id)
        .select();
    if (error) throw error;
    if (!data || data.length === 0) return erreur(res, 404, "Session introuvable.");

    console.log(" Session clôturée :", req.params.id);
    res.json({ success: true, message: "Session clôturée avec succès." });
}));

router.post('/students/:studentNumber/reset-password', wrap(async (req, res) => {
    const num = String(req.params.studentNumber || '').replace(/\s+/g, '');
    const newPassword = String(req.body.newPassword || '');

    if (!isValidStudentNumber(num)) return erreur(res, 400, MSG_NUM_INVALIDE);
    if (newPassword.length < 4) {
        return erreur(res, 400, "Le nouveau mot de passe doit contenir au moins 4 caractères.");
    }

    const { data: student, error: errFind } = await supabase
        .from('tl_students')
        .select('student_number, name')
        .eq('student_number', num)
        .maybeSingle();
    if (errFind) throw errFind;
    if (!student) return erreur(res, 404, `Aucun compte étudiant trouvé pour le numéro ${num}.`);

    const { error: errUpdate } = await supabase
        .from('tl_students')
        .update({ password_hash: hashPassword(newPassword) })
        .eq('student_number', num);
    if (errUpdate) throw errUpdate;

    console.log(` Mot de passe réinitialisé pour ${student.name} (${num})`);
    res.json({ success: true, message: `Mot de passe mis à jour pour ${student.name} (${num}).` });
}));

module.exports = router;
