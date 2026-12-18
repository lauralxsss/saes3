const supabase = require('../config/supabase');
const { toParticipant } = require('./outils');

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

module.exports = { findSessionByCode, getParticipants, getStudentJoinedSessions };
