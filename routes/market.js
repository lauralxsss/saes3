const express = require('express');
const state = require('../services/state');

const YAHOO_MAP = {
    'AAPL': 'AAPL', 'MC.PA': 'MC.PA', 'TTE': 'TTE.PA', 'MSFT': 'MSFT',
    'TSLA': 'TSLA', 'AMZN': 'AMZN', 'NVDA': 'NVDA', 'GOOGL': 'GOOGL',
    '^FCHI': '^FCHI', '^GSPC': '^GSPC', '^IXIC': '^IXIC', '^DJI': '^DJI',
    '^GDAXI': '^GDAXI', '^FTSE': '^FTSE', '^N225': '^N225', '^HSI': '^HSI',
    'EUR/USD': 'EURUSD=X', 'EUR/JPY': 'EURJPY=X', 'GBP/USD': 'GBPUSD=X',
    'EUR/GBP': 'EURGBP=X', 'USD/JPY': 'USDJPY=X', 'AUD/USD': 'AUDUSD=X',
    'EUR/CHF': 'EURCHF=X', 'USD/CAD': 'USDCAD=X'
};

const YAHOO_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    'Accept': 'application/json'
};

async function fetchYahooChartJson(ySymbol, queryStr) {
    const encoded = encodeURIComponent(ySymbol);
    for (const host of ['query1.finance.yahoo.com', 'query2.finance.yahoo.com']) {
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

module.exports = (io) => {
    const router = express.Router();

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
            state.liveQuotes = quotes;
            io.emit('market:update', quotes);
        }
    }

    fetchLiveMarket();
    setInterval(fetchLiveMarket, 10000);

    router.get('/all', async (req, res) => {
        if (Object.keys(state.liveQuotes).length === 0) await fetchLiveMarket();
        if (Object.keys(state.liveQuotes).length === 0) {
            return res.status(502).json({ success: false, message: 'Données indisponibles' });
        }
        res.json({ success: true, quotes: state.liveQuotes });
    });

    router.get('/chart/:ticker', async (req, res) => {
        const ySymbol = YAHOO_MAP[req.params.ticker] || req.params.ticker;
        const ranges = {
            '1d':  { range: '1d',  interval: '15m' },
            '7d':  { range: '5d',  interval: '1h'  },
            '1mo': { range: '1mo', interval: '1d'  },
            '6mo': { range: '6mo', interval: '1d'  },
            '1y':  { range: '1y',  interval: '1wk' }
        };
        const cfg = ranges[req.query.period || '1y'] || ranges['1y'];

        const data = await fetchYahooChartJson(ySymbol, `range=${cfg.range}&interval=${cfg.interval}`);
        const closes = data?.chart?.result?.[0]?.indicators?.quote?.[0]?.close || [];
        const prices = closes.filter(v => typeof v === 'number' && !isNaN(v));

        if (prices.length < 2) {
            return res.status(502).json({ success: false, message: 'Données indisponibles' });
        }
        res.json({ success: true, prices });
    });

    return router;
};
