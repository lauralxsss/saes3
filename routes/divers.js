const router = require('express').Router();
const supabase = require('../config/supabase');
const { cache, cachedFetch } = require('../services/cache');
const { getParticipants } = require('../services/db');
const { wrap } = require('../services/outils');

router.get('/test', (req, res) => {
    res.json({ success: true, message: "API TradeLab opérationnelle", date: new Date().toISOString() });
});


router.get('/leaderboard', wrap(async (req, res) => {
    const { data: active, error } = await supabase
        .from('tl_sessions').select('id')
        .eq('is_active', true)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();
    if (error) throw error;

    res.json(active ? await getParticipants(active.id) : []);
}));

router.get('/sessions/:sessionId/leaderboard', wrap(async (req, res) => {
    const { data: session, error } = await supabase
        .from('tl_sessions').select('id, name')
        .eq('id', req.params.sessionId)
        .maybeSingle();
    if (error) throw error;
    if (!session) return res.status(404).json({ error: "Session introuvable." });

    const participants = await getParticipants(session.id);
    res.json({
        sessionName: session.name,
        totalParticipants: participants.length,
        participants
    });
}));

// ---------- Actualités (flux RSS fusionnés) ----------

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
            console.error(' Flux indisponible :', res.reason.message);
            return;
        }
        (res.value.match(/<item[\s>][\s\S]*?<\/item>/g) || []).forEach((bloc) => {
            const lien = (bloc.match(/<link>(?:<!\[CDATA\[)?\s*(.*?)\s*(?:\]\]>)?<\/link>/) || [])[1];
            if (!lien || vus.has(lien)) return; // pas de doublons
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

router.get('/news', async (req, res) => {
    try {
        res.type('application/xml').send(await getMergedNews());
    } catch (e) {
        console.error('Erreur /api/news :', e.message);
        res.status(502).json({ message: "Impossible de récupérer les actualités." });
    }
});

// ---------- Agenda économique ----------

router.get('/calendar', async (req, res) => {
    try {
        const json = await cachedFetch('calendar',
            'https://nfs.faireconomy.media/ff_calendar_thisweek.json', 15 * 60e3);
        res.type('application/json').send(json);
    } catch (e) {
        console.error('Erreur /api/calendar :', e.message);
        res.status(502).json({ message: "Impossible de récupérer l'agenda." });
    }
});

module.exports = router;
