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
            console.error(' Source indisponible :', e.message);
        }
    }

    if (hit) return hit.body;
    throw derniereErreur;
}

module.exports = { cache, cachedFetch };
