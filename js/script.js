// ==========================================
// 7. INITIALISATION GLOBALE DU SITE
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
   if (typeof updateAuthUI === 'function') updateAuthUI();
    if (typeof traduirePage === 'function' && typeof lireReglages === 'function') {
        traduirePage(lireReglages().langue);
    }
    if (typeof fetchFrenchNews === 'function') fetchFrenchNews();
    if (typeof initTradingViewCalendar === 'function') initTradingViewCalendar();
    if (typeof syncYahooMarketData === 'function') {
        syncYahooMarketData();
        setInterval(syncYahooMarketData, 60000);
    }
    if (typeof tickMarket === 'function') {
        isLive = true;
        marketInterval = setInterval(tickMarket, 2000);
    }
    
    const actionsContainerTEI = document.getElementById('actions-container-TEI');
    const actionsContainer = document.getElementById('actions-container');
    const indicesContainer = document.getElementById('indices-container');
    const devisesContainer = document.getElementById('devises-container');
    
    if (actionsContainerTEI) {
        actionsContainerTEI.innerHTML = marketData.actions.map(createCard).join('');
    }
    if (actionsContainer) {
        actionsContainer.innerHTML = marketData.actions.map(createCardHTML).join('');
        if (typeof cardsHTML !== 'undefined') actionsContainer.innerHTML += cardsHTML;
        buildActionsNav(marketData.actions);
    }
    const indicesDetail = document.getElementById('indices-detail-container');
    if (indicesDetail) {
        indicesDetail.innerHTML = marketData.indices.map(createCardHTML).join('');
        buildActionsNav(marketData.indices);
    }
    const devisesDetail = document.getElementById('devises-detail-container');
    if (devisesDetail) {
        devisesDetail.innerHTML = marketData.devises.map(createCardHTML).join('');
        buildActionsNav(marketData.devises);
    }
    if (indicesContainer) indicesContainer.innerHTML = marketData.indices.map(createCard).join('');
    if (devisesContainer) devisesContainer.innerHTML = marketData.devises.map(createCard).join('');

    if (typeof traduirePage === 'function' && typeof lireReglages === 'function') {
        traduirePage(lireReglages().langue);
    }
    if (typeof initialiserCarrousels === 'function') initialiserCarrousels();

    if (document.getElementById('leaderboard-body')) {
        initLeaderboard();
    }
    if (document.getElementById('sessions-container')) {
        initAdminSessions();
    }
    if (document.getElementById('tableCurrentStock')) {
        initPortfolio();
    }

    const navLogoBtn = document.getElementById('nav-logo-btn');
    if (navLogoBtn) {
        navLogoBtn.addEventListener('click', () => window.location.href = '/index.html');
    }

    const btnLoginNav = document.getElementById('btn-login-nav');
    if (btnLoginNav) {
        btnLoginNav.addEventListener('click', () => window.location.href = '/rejoindre/');
    }

    const toggleBtn = document.getElementById('toggle-password');
    const passwordInput = document.getElementById('password');
    if (toggleBtn && passwordInput) {
        toggleBtn.addEventListener('click', () => {
            const type = passwordInput.type === 'password' ? 'text' : 'password';
            passwordInput.type = type;
            const icon = toggleBtn.querySelector('i');
            if (type === 'text') {
                icon.classList.remove('fa-eye');
                icon.classList.add('fa-eye-slash');
            } else {
                icon.classList.remove('fa-eye-slash');
                icon.classList.add('fa-eye');
            }
        });
    }

    const profForm = document.getElementById('prof-form');
    if (profForm) {
        const champ = document.getElementById('password-field');
        const erreur = document.getElementById('password-error');
        const bouton = document.getElementById('submit-btn');

        profForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            champ.classList.remove('has-error');
            erreur.innerText = '';
            
            bouton.disabled = true;
            bouton.innerText = 'Connexion...';

            let result;
            try {
                result = await loginProf(passwordInput.value);
            } catch (err) {
                console.error(err);
                result = { ok: false, message: "Erreur serveur." };
            }

            if (result && result.ok) {
                window.location.href = '/admin/sessions/';
            } else {
                erreur.innerText = result ? result.message : "Identifiants incorrects.";
                champ.classList.add('has-error');
                
                bouton.disabled = false;
                bouton.innerText = "Accéder à l'espace professeur";
            }
        });
    }
});
