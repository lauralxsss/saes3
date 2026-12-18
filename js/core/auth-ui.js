// ==========================================
// 6. FONCTION : GESTION DE L'AFFICHAGE DU PROFIL (Menu déroulant)
// ==========================================
function updateAuthUI() {
    const loginBtn = document.querySelector('.nav-auth button, .nav-auth a')
        || Array.from(document.querySelectorAll('a, button, .btn')).find(el =>
            ['connexion', 'se connecter', 'log in'].includes(el.textContent.trim().toLowerCase())
        );

    if (!loginBtn) return;

    const adminToken = sessionStorage.getItem('tradelab_admin_token');
    const studentToken = localStorage.getItem('tradelab_token');
    const studentDataStr = localStorage.getItem('tradelab_participant');
    const accountDataStr = localStorage.getItem('tradelab_student_account');

    let pseudo = "";
    let subLabel = "";
    let role = "";
    let initials = "";

    if (adminToken) {
        role = "admin";
        pseudo = "Professeur";
        subLabel = "Administrateur";
        initials = "PR";
    } else if (studentToken && studentDataStr) {
        role = "student";
        try {
            const part = JSON.parse(studentDataStr);
            const acc = accountDataStr ? JSON.parse(accountDataStr) : null;
            pseudo = acc ? acc.name : part.name;
            subLabel = acc ? `Étu : ${acc.studentNumber}` : "Élève (Simulation)";
            initials = pseudo.substring(0, 2).toUpperCase();
        } catch (e) {}
    } else if (accountDataStr) {
        role = "student_account";
        try {
            const acc = JSON.parse(accountDataStr);
            pseudo = acc.name;
            subLabel = `Étu : ${acc.studentNumber}`;
            initials = pseudo.substring(0, 2).toUpperCase();
        } catch (e) {}
    }

    if (role) {
        loginBtn.style.display = 'none';

        const profileContainer = document.createElement('div');
        profileContainer.style.position = 'relative';
        profileContainer.style.display = 'inline-block';
        profileContainer.style.marginLeft = '15px';

        const linkStyle = "display: block; padding: 10px; color: white; text-decoration: none; border-radius: 6px; font-size: 0.9rem; transition: 0.2s; margin-bottom: 2px;";
        const hoverFx = "onmouseover=\"this.style.background='#2A2E39'\" onmouseout=\"this.style.background='transparent'\"";

        let menuLinks = "";
        if (role === 'admin') {
            menuLinks = `
                <a href="/admin/sessions/" style="${linkStyle}" ${hoverFx}>
                    <i class="fa-solid fa-gauge" style="margin-right: 8px; width: 16px; text-align: center;"></i> Espace Professeur
                </a>
            `;
        } else {
            menuLinks = `
                <a href="/rejoindre/" style="${linkStyle}" ${hoverFx}>
                    <i class="fa-solid fa-layer-group" style="margin-right: 8px; width: 16px; text-align: center;"></i> Mes Sessions
                </a>
                ${role === 'student' ? `
                <a href="/portefeuille/index.html" style="${linkStyle}" ${hoverFx}>
                    <i class="fa-solid fa-wallet" style="margin-right: 8px; width: 16px; text-align: center;"></i> Mon Portefeuille
                </a>` : ''}
                <a href="/parametre/parametre.html" style="${linkStyle}" ${hoverFx}>
                    <i class="fa-solid fa-gear" style="margin-right: 8px; width: 16px; text-align: center;"></i> Paramètres
                </a>
            `;
        }

        profileContainer.innerHTML = `
            <div class="profile-circle" style="width: 40px; height: 40px; border-radius: 50%; background: #22C55E; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: bold; cursor: pointer; user-select: none; box-shadow: 0 2px 10px rgba(34, 197, 94, 0.2);">
                ${initials}
            </div>
            <div class="profile-dropdown" style="display: none; position: absolute; right: 0; top: 50px; background: #151924; border: 1px solid #2A2E39; border-radius: 8px; width: 220px; box-shadow: 0 10px 25px rgba(0,0,0,0.5); z-index: 9999; padding: 10px;">
                <div style="padding: 10px; border-bottom: 1px solid #2A2E39; margin-bottom: 5px;">
                    <strong style="color: white; display: block; font-size: 1rem;">${pseudo}</strong>
                    <span style="font-size: 0.8rem; color: #94A3B8;">${subLabel}</span>
                </div>
                
                ${menuLinks}
                
                <div style="height: 1px; background: #2A2E39; margin: 5px 0;"></div>
                
                <button id="logout-btn" style="${linkStyle} width: 100%; text-align: left; background: transparent; border: none; color: #EF4444; cursor: pointer; font-family: inherit;" ${hoverFx}>
                    <i class="fa-solid fa-arrow-right-from-bracket" style="margin-right: 8px; width: 16px; text-align: center;"></i> Déconnexion
                </button>
            </div>
        `;

        loginBtn.parentNode.insertBefore(profileContainer, loginBtn.nextSibling);

        const circle = profileContainer.querySelector('.profile-circle');
        const dropdown = profileContainer.querySelector('.profile-dropdown');
        
        circle.addEventListener('click', (e) => {
            e.stopPropagation();
            dropdown.style.display = dropdown.style.display === 'none' ? 'block' : 'none';
        });

        document.addEventListener('click', () => {
            dropdown.style.display = 'none';
        });

        const logoutBtn = profileContainer.querySelector('#logout-btn');
        logoutBtn.addEventListener('click', () => {
            sessionStorage.removeItem('tradelab_admin_token');
            localStorage.removeItem('tradelab_account_token');
            localStorage.removeItem('tradelab_student_account');
            localStorage.removeItem('tradelab_token');
            localStorage.removeItem('tradelab_participant');
            localStorage.removeItem('tradelab_active_session_id');
            localStorage.removeItem('tradelab_active_session_name');
            window.location.href = '/index.html'; 
        });
    }
}
