// ==========================================
// 2. ACTUALITÉS & AGENDA ÉCONOMIQUE (Page d'accueil)
// ==========================================
async function fetchFrenchNews() {
    const newsContainer = document.getElementById('news-container');
    if (!newsContainer) return;

    newsContainer.innerHTML = '<p class="loading-text" style="color: #94A3B8;"><i class="fa-solid fa-spinner fa-spin"></i> Chargement des actualités...</p>';

    try {
        const response = await fetch('/api/news');
        if (!response.ok) throw new Error('HTTP ' + response.status);

        const xmlText = await response.text();
        const xmlDoc = new DOMParser().parseFromString(xmlText, 'text/xml');
        const items = xmlDoc.querySelectorAll('item');

        if (items.length === 0) throw new Error('Aucun article trouvé');

        let html = '';
        for (let i = 0; i < Math.min(5, items.length); i++) {
            const title = items[i].querySelector('title')?.textContent || 'Titre indisponible';
            const link = items[i].querySelector('link')?.textContent || '#';
            const pubDate = items[i].querySelector('pubDate')?.textContent;

            const dateObj = pubDate ? new Date(pubDate) : new Date();
            const date = dateObj.toLocaleDateString('fr-FR');

            html += `
                <div class="news-article" style="margin-bottom: 15px; border-bottom: 1px solid #2A2E39; padding-bottom: 10px;">
                    <h3 style="font-size: 16px; margin-bottom: 5px;">
                        <a href="${link}" target="_blank" rel="noopener" style="color: var(--color-primary, #3B82F6); text-decoration: none;">
                            ${title}
                        </a>
                    </h3>
                    <div style="font-size: 12px; color: #94A3B8;">Publié le ${date}</div>
                </div>
            `;
        }
        newsContainer.innerHTML = html;
        if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
    } catch (error) {
        console.error('Erreur RSS :', error);
        newsContainer.innerHTML = '<p style="color: #EF4444; font-size: 0.9rem;">Impossible de charger les actualités.</p>';
        if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
    }
}

function initTradingViewCalendar() {
    const container = document.getElementById('tv-eco-calendar');
    if (!container) return;

    const r = typeof lireReglages === 'function' ? lireReglages() : { theme: 'sombre', langue: 'fr' };
    const colorTheme = r.theme === 'clair' ? 'light' : 'dark';
    const locale = r.langue === 'en' ? 'en' : 'fr';
    const stateKey = `${colorTheme}-${locale}`;

    if (container.dataset.tvState === stateKey) return;
    container.dataset.tvState = stateKey;

    container.innerHTML = '<div class="tradingview-widget-container__widget"></div>';

    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-events.js';
    script.async = true;
    script.textContent = JSON.stringify({
        colorTheme: colorTheme,
        isTransparent: true,
        width: "100%",
        height: "420",
        locale: locale,
        importanceFilter: "0,1",
        countryFilter: "us,eu,fr,de,gb"
    });

    container.appendChild(script);
}

// ==========================================
// 11. PAGE ACTUALITÉS (Filtres & Grille complète)
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    const fullNewsContainer = document.getElementById('full-news-container');
    if (!fullNewsContainer) return;

    let allNews = [];
    let currentFilters = { category: 'all', sector: 'all', geo: 'all', search: '' };
    const keywords = {
        category: {
            bourse: ['bourse', 'cac 40', 'wall street', 'action', 'nasdaq', 'dow jones', 'dividende', 'taux'],
            eco: ['inflation', 'chômage', 'croissance', 'pib', 'bce', 'fed', 'taux', 'banque centrale'],
            finance: ['bénéfice', 'chiffre d\'affaires', 'fusion', 'acquisition', 'faillite', 'résultats']
        },
        sector: {
            tech: ['apple', 'microsoft', 'google', 'tesla', 'nvidia', 'tech', 'intelligence artificielle', 'ia', 'amazon', 'meta'],
            energie: ['pétrole', 'gaz', 'total', 'nucléaire', 'renouvelable', 'électricité'],
            luxe: ['lvmh', 'kering', 'hermès', 'luxe', 'beauté', 'l\'oréal'],
            banque: ['banque', 'bnp', 'société générale', 'crédit', 'assurance']
        },
        geo: {
            france: ['france', 'macron', 'paris', 'gouvernement', 'français', 'cac 40'],
            usa: ['etats-unis', 'américain', 'usa', 'washington', 'fed', 'biden', 'trump'],
            europe: ['europe', 'ue', 'bruxelles', 'allemagne', 'bce'],
            asie: ['chine', 'japon', 'asie', 'tokyo', 'pékin']
        }
    };

    function extractTags(text) {
        text = text.toLowerCase();
        let tags = { category: [], sector: [], geo: [] };

        for (const [key, words] of Object.entries(keywords.category)) {
            if (words.some(w => text.includes(w))) tags.category.push(key);
        }
        for (const [key, words] of Object.entries(keywords.sector)) {
            if (words.some(w => text.includes(w))) tags.sector.push(key);
        }
        for (const [key, words] of Object.entries(keywords.geo)) {
            if (words.some(w => text.includes(w))) tags.geo.push(key);
        }
        return tags;
    }

    async function loadFullNews() {
        try {
            const response = await fetch('/api/news');
            if (!response.ok) throw new Error('HTTP erreur');
            
            const xmlText = await response.text();
            const xmlDoc = new DOMParser().parseFromString(xmlText, 'text/xml');
            const items = xmlDoc.querySelectorAll('item');

            items.forEach(item => {
                const title = item.querySelector('title')?.textContent || '';
                const link = item.querySelector('link')?.textContent || '#';
                const description = item.querySelector('description')?.textContent.replace(/(<([^>]+)>)/gi, "") || '';
                const pubDate = item.querySelector('pubDate')?.textContent;
                
                let imageUrl = 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&q=80&w=600'; 
                const enclosure = item.querySelector('enclosure');
                if (enclosure && enclosure.getAttribute('url')) {
                    imageUrl = enclosure.getAttribute('url');
                }

                const dateObj = pubDate ? new Date(pubDate) : new Date();
                const combinedText = title + " " + description;
                
                allNews.push({
                    title,
                    link,
                    description: description.substring(0, 150) + '...',
                    dateFormatted: dateObj.toLocaleDateString('fr-FR'),
                    imageUrl,
                    tags: extractTags(combinedText),
                    searchString: combinedText.toLowerCase()
                });
            });

            applyFilters();

        } catch (error) {
            console.error(error);
            fullNewsContainer.innerHTML = '<p style="color: #EF4444; grid-column: 1 / -1;">Impossible de charger les actualités.</p>';
            if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
        }
    }

    function renderGrid(newsArray) {
        fullNewsContainer.innerHTML = '';

        if (newsArray.length === 0) {
            fullNewsContainer.innerHTML = '<p style="color: #94A3B8; grid-column: 1 / -1;">Aucun article ne correspond à vos critères.</p>';
            if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
            return;
        }

        let html = '';
        newsArray.forEach(news => {
            let visibleTagsHtml = '';
            if (news.tags.sector.length > 0) visibleTagsHtml += `<span class="tag-badge">${news.tags.sector[0]}</span>`;
            if (news.tags.geo.length > 0) visibleTagsHtml += `<span class="tag-badge">${news.tags.geo[0]}</span>`;

            html += `
                <a href="${news.link}" target="_blank" rel="noopener" class="news-card">
                    <div class="news-card-image" style="background-image: url('${news.imageUrl}')"></div>
                    <div class="news-card-body">
                        <div class="news-card-tags">${visibleTagsHtml}</div>
                        <h3 class="news-card-title">${news.title}</h3>
                        <p class="news-card-desc">${news.description}</p>
                    </div>
                    <div class="news-card-footer">
                        <span><i class="fa-regular fa-clock"></i> ${news.dateFormatted}</span>
                        <span style="color: var(--color-primary);">Lire l'article</span>
                    </div>
                </a>
            `;
        });
        fullNewsContainer.innerHTML = html;
        if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
    }

    function applyFilters() {
        const filtered = allNews.filter(news => {
            const matchCat = currentFilters.category === 'all' || news.tags.category.includes(currentFilters.category);
            const matchSec = currentFilters.sector === 'all' || news.tags.sector.includes(currentFilters.sector);
            const matchGeo = currentFilters.geo === 'all' || news.tags.geo.includes(currentFilters.geo);
            const matchSearch = currentFilters.search === '' || news.searchString.includes(currentFilters.search);
            return matchCat && matchSec && matchGeo && matchSearch;
        });
        renderGrid(filtered);
    }

    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const parent = e.target.closest('.filter-options');
            const type = parent.id.replace('filter-', ''); 
            
            parent.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');

            currentFilters[type] = e.target.getAttribute('data-value');
            applyFilters();
        });
    });

    const searchInput = document.getElementById('news-search');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            currentFilters.search = e.target.value.toLowerCase();
            applyFilters();
        });
    }

    loadFullNews();
});
