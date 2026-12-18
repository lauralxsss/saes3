// ==========================================
// DONNÉES DE MARCHÉ (actions, indices, devises)
// ==========================================
const marketData = {
    actions: [
        { nom: "Apple Inc.", ticker: "AAPL", prix: 175.50, devise: "$", hist: { "1J": "+1.2%", "7J": "+3.5%", "1M": "-2.1%", "6M": "+12.4%" },
            desc: "Apple conçoit, fabrique et commercialise des smartphones, ordinateurs et tablettes à l'échelle mondiale.",
            cap: "2 800 Md", res: "97.0 Md", resEvol: "+5.2%",
            div: "0.96 (0.5%)", divEvol: "+4.1%", per: "28.5", ratio: "0.12",
            chartData: [150, 155, 152, 160, 165, 162, 170, 175.50] },
        { nom: "LVMH", ticker: "MC.PA", prix: 840.20, devise: "€", hist: { "1J": "-0.8%", "7J": "-1.5%", "1M": "+4.2%", "6M": "+8.1%" },
            desc: "Leader mondial du luxe, LVMH possède des marques prestigieuses dans la mode, maroquinerie, parfums et spiritueux.",
            cap: "420 Md", res: "14.1 Md", resEvol: "+12.0%",
            div: "12.00 (1.4%)", divEvol: "+20.0%", per: "24.1", ratio: "0.28",
            chartData: [880, 875, 850, 860, 845, 830, 835, 840.20] },
        { nom: "TotalEnergies", ticker: "TTE", prix: 62.30, devise: "€", hist: { "1J": "+0.5%", "7J": "+2.1%", "1M": "+5.6%", "6M": "-1.2%" },
            desc: "Compagnie mondiale multi-énergies de production et de fourniture d'énergies : pétrole, biocarburants, gaz naturel et électricité.",
            cap: "155 Md", res: "20.5 Md", resEvol: "-4.2%",
            div: "3.01 (4.8%)", divEvol: "+7.1%", per: "7.5", ratio: "0.55",
            chartData: [55, 56, 58, 57, 59, 61, 60, 62.30] },
        { nom: "Microsoft", ticker: "MSFT", prix: 330.10, devise: "$", hist: { "1J": "+2.5%", "7J": "+1.1%", "1M": "+4.5%", "6M": "+15.2%" },
            desc: "Développe et prend en charge des logiciels, services, appareils et solutions à travers le monde. Leader dans le cloud.",
            cap: "2 500 Md", res: "72.7 Md", resEvol: "+11.4%",
            div: "2.72 (0.8%)", divEvol: "+9.7%", per: "34.2", ratio: "0.16",
            chartData: [300, 310, 305, 315, 320, 325, 322, 330.10] },
        { nom: "Tesla", ticker: "TSLA", prix: 210.80, devise: "$", hist: { "1J": "-1.2%", "7J": "-4.5%", "1M": "+8.2%", "6M": "-5.1%" },
            desc: "Tesla conçoit, développe, fabrique et commercialise des véhicules électriques haute performance ainsi que des solutions de stockage d'énergie solaire.",
            cap: "670 Md $", res: "12.6 Md $", resEvol: "+128.0%",
            div: "0.00 $ (0.0%)", divEvol: "0.0%", per: "53.1", ratio: "0.13",
            chartData: [230, 225, 215, 220, 212, 218, 210.80] },
        { nom: "Amazon", ticker: "AMZN", prix: 135.40, devise: "$", hist: { "1J": "+0.9%", "7J": "+2.8%", "1M": "-1.5%", "6M": "+9.4%" },
            desc: "Amazon est le leader mondial du commerce électronique, de l'informatique en nuage (AWS), du streaming numérique et de la logistique connectée.",
            cap: "1 400 Md $", res: "-2.7 Md $", resEvol: "-108.0%",
            div: "0.00 $ (0.0%)", divEvol: "0.0%", per: "105.4", ratio: "0.33",
            chartData: [125, 128, 130, 129, 132, 134, 135.40] },
        { nom: "NVIDIA", ticker: "NVDA", prix: 450.20, devise: "$", hist: { "1J": "+3.1%", "7J": "+6.2%", "1M": "+12.5%", "6M": "+45.8%" },
            desc: "NVIDIA est le pionnier du processeur graphique (GPU), révolutionnant le domaine de l'intelligence artificielle, du gaming et du calcul haute performance.",
            cap: "1 110 Md $", res: "4.3 Md $", resEvol: "-55.0%",
            div: "0.16 $ (0.04%)", divEvol: "0.0%", per: "112.5", ratio: "0.03",
            chartData: [380, 400, 395, 420, 415, 435, 450.20] },
        { nom: "Alphabet", ticker: "GOOGL", prix: 130.50, devise: "$", hist: { "1J": "+0.4%", "7J": "+1.5%", "1M": "+2.1%", "6M": "+11.2%" },
            desc: "Alphabet est la société mère de Google, spécialisée dans les services Internet, la publicité en ligne, le cloud computing et l'intelligence artificielle.",
            cap: "1 650 Md $", res: "60.0 Md $", resEvol: "-21.0%",
            div: "0.00 $ (0.0%)", divEvol: "0.0%", per: "27.6", ratio: "0.22",
            chartData: [120, 122, 125, 124, 128, 129, 130.50] }
    ],
    indices: [
        { nom: "CAC 40", ticker: "^FCHI", desc: "Principal indice boursier français : il regroupe les 40 plus grandes capitalisations cotées à Paris.", prix: 7350.45, devise: "pts", hist: { "1J": "+0.4%", "7J": "-0.2%", "1M": "+2.8%", "6M": "+5.4%" } },
        { nom: "S&P 500", ticker: "^GSPC", desc: "Indice qui suit 500 des plus grandes entreprises cotées aux États-Unis, référence du marché américain.", prix: 4500.10, devise: "pts", hist: { "1J": "+1.1%", "7J": "+2.3%", "1M": "-1.0%", "6M": "+10.2%" } },
        { nom: "NASDAQ", ticker: "^IXIC", desc: "Indice composite regroupant les sociétés cotées au NASDAQ, très orienté technologie.", prix: 14000.20, devise: "pts", hist: { "1J": "+1.5%", "7J": "+3.1%", "1M": "+2.5%", "6M": "+15.8%" } },
        { nom: "Dow Jones", ticker: "^DJI", desc: "Indice américain de 30 grandes entreprises industrielles et de services, l'un des plus anciens au monde.", prix: 34500.80, devise: "pts", hist: { "1J": "+0.2%", "7J": "+0.5%", "1M": "-0.5%", "6M": "+4.2%" } },
        { nom: "DAX", ticker: "^GDAXI", desc: "Indice phare de la bourse allemande : il suit les 40 plus grandes entreprises cotées à Francfort.", prix: 15800.60, devise: "pts", hist: { "1J": "+0.8%", "7J": "+1.2%", "1M": "+3.1%", "6M": "+7.5%" } },
        { nom: "FTSE 100", ticker: "^FTSE", desc: "Indice qui suit les 100 plus grandes capitalisations cotées à la bourse de Londres.", prix: 7400.30, devise: "pts", hist: { "1J": "-0.1%", "7J": "-0.5%", "1M": "+1.2%", "6M": "+2.1%" } },
        { nom: "Nikkei 225", ticker: "^N225", desc: "Indice de référence de la bourse de Tokyo, composé de 225 grandes entreprises japonaises.", prix: 32000.50, devise: "pts", hist: { "1J": "+1.2%", "7J": "+2.5%", "1M": "+4.8%", "6M": "+18.2%" } },
        { nom: "Hang Seng", ticker: "^HSI", desc: "Indice principal de la bourse de Hong Kong, qui suit les plus grandes entreprises qui y sont cotées.", prix: 18000.10, devise: "pts", hist: { "1J": "-1.5%", "7J": "-3.2%", "1M": "-5.5%", "6M": "-12.4%" } }
    ],
    devises: [
        { nom: "Euro / Dollar", ticker: "EUR/USD", desc: "Indique combien de dollars américains il faut pour acheter 1 euro.", prix: 1.0850, devise: "$", hist: { "1J": "-0.2%", "7J": "+0.5%", "1M": "-1.1%", "6M": "+2.3%" } },
        { nom: "Euro / Yen", ticker: "EUR/JPY", desc: "Indique combien de yens il faut pour acheter 1 euro.", prix: 158.40, devise: "¥", hist: { "1J": "+0.7%", "7J": "+1.2%", "1M": "+3.4%", "6M": "+6.8%" } },
        { nom: "Livre / Dollar", ticker: "GBP/USD", desc: "Indique combien de dollars américains il faut pour acheter 1 livre sterling.", prix: 1.2540, devise: "$", hist: { "1J": "+0.1%", "7J": "-0.4%", "1M": "+1.1%", "6M": "+3.3%" } },
        { nom: "Euro / Livre", ticker: "EUR/GBP", desc: "Indique combien de livres sterling il faut pour acheter 1 euro.", prix: 0.8650, devise: "£", hist: { "1J": "-0.1%", "7J": "+0.2%", "1M": "-0.5%", "6M": "-1.2%" } },
        { nom: "Dollar / Yen", ticker: "USD/JPY", desc: "Indique combien de yens il faut pour acheter 1 dollar américain.", prix: 145.20, devise: "¥", hist: { "1J": "+0.5%", "7J": "+1.1%", "1M": "+2.5%", "6M": "+8.4%" } },
        { nom: "Aussie / Dollar", ticker: "AUD/USD", desc: "Indique combien de dollars américains il faut pour acheter 1 dollar australien.", prix: 0.6420, devise: "$", hist: { "1J": "-0.4%", "7J": "-1.2%", "1M": "-2.1%", "6M": "-4.5%" } },
        { nom: "Euro / Suisse", ticker: "EUR/CHF", desc: "Indique combien de francs suisses il faut pour acheter 1 euro.", prix: 0.9540, devise: "CHF", hist: { "1J": "+0.2%", "7J": "+0.1%", "1M": "-0.8%", "6M": "-2.3%" } },
        { nom: "Dollar / CAD", ticker: "USD/CAD", desc: "Indique combien de dollars canadiens il faut pour acheter 1 dollar américain.", prix: 1.3520, devise: "CAD", hist: { "1J": "+0.3%", "7J": "+0.8%", "1M": "+1.5%", "6M": "+2.8%" } }
    ]
};

function findMarketAsset(symbol) {
    if (typeof marketData === 'undefined') return null;
    const allAssets = [
        ...(marketData.actions || []),
        ...(marketData.indices || []),
        ...(marketData.devises || [])
    ];
    return allAssets.find(a => a.ticker === symbol) || null;
}
