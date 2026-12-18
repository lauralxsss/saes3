// ==========================================
// 8. PARCOURS ÉLÈVE : NUMÉRO ÉTU (8 CHIFFRES) + MDP & SESSIONS REJOINTES
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    const authBox = document.getElementById('student-auth-box');
    const sessionsHub = document.getElementById('student-sessions-hub');
    if (!authBox || !sessionsHub) return;

    const errorAlert = document.getElementById('auth-error-alert');
    const errorMessage = document.getElementById('auth-error-message');

    const tabLogin = document.getElementById('tab-login');
    const tabRegister = document.getElementById('tab-register');
    const loginForm = document.getElementById('student-login-form');
    const registerForm = document.getElementById('student-register-form');

    const joinedList = document.getElementById('joined-sessions-list');
    const joinNewCodeForm = document.getElementById('join-new-code-form');
    const hubLogoutBtn = document.getElementById('hub-logout-btn');

    const formatEuro = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n || 0);

    function isValidStudentNumber(num) {
        return /^[12](1[89]|2[0-7])\d{5}$/.test(String(num || '').replace(/\s+/g, ''));
    }

    function showError(msg) {
        errorMessage.textContent = msg;
        errorAlert.classList.remove('hidden');
    }

    function clearError() {
        errorAlert.classList.add('hidden');
    }

    function resetToStudentLogin(msg) {
        localStorage.removeItem('tradelab_account_token');
        localStorage.removeItem('tradelab_student_account');
        sessionsHub.classList.add('hidden');
        authBox.classList.remove('hidden');
        if (msg) showError(msg);
    }

    tabLogin.addEventListener('click', () => {
        clearError();
        loginForm.classList.remove('hidden');
        registerForm.classList.add('hidden');
        tabLogin.className = 'btn-primary';
        tabRegister.className = 'btn-outline';
    });

    tabRegister.addEventListener('click', () => {
        clearError();
        registerForm.classList.remove('hidden');
        loginForm.classList.add('hidden');
        tabRegister.className = 'btn-primary';
        tabLogin.className = 'btn-outline';
    });

    function activateSessionAndRedirect(data) {
        localStorage.setItem('tradelab_active_session_id', data.sessionId);
        localStorage.setItem('tradelab_active_session_name', data.sessionName);
        localStorage.setItem('tradelab_participant', JSON.stringify(data.participant));
        localStorage.setItem('tradelab_token', data.token);
        window.location.href = '../index.html';
    }

    function renderJoinedSessions(sessions) {
        const activeSessionId = localStorage.getItem('tradelab_active_session_id');
        joinedList.innerHTML = '';

        if (!sessions || sessions.length === 0) {
            joinedList.innerHTML = `
                <p style="color: #94A3B8; font-size: 0.9rem; background: #0E1117; padding: 14px; border-radius: 8px;">
                    Vous n'avez encore rejoint aucune session. Entrez le code donné par votre professeur ci-dessous.
                </p>
            `;
            return;
        }

        sessions.forEach(s => {
            const isCurrent = String(s.sessionId) === String(activeSessionId);
            const card = document.createElement('div');
            card.style.cssText = 'display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; background: #0E1117; border: 1px solid #2A2E39; border-radius: 10px; padding: 14px 16px;';

            card.innerHTML = `
                <div>
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                        <strong style="color: #fff; font-size: 1rem;">${s.sessionName}</strong>
                        <span style="font-size: 0.75rem; padding: 2px 8px; border-radius: 999px; background: ${s.isActive ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)'}; color: ${s.isActive ? '#22C55E' : '#EF4444'};">
                            ${s.isActive ? 'Active' : 'Clôturée'}
                        </span>
                        ${isCurrent ? '<span style="font-size: 0.75rem; color: #3B82F6;">(Session en cours)</span>' : ''}
                    </div>
                    <div style="color: #94A3B8; font-size: 0.85rem;">
                        Du ${s.startDate} au ${s.endDate} • Portefeuille : <strong style="color: #fff;">${formatEuro(s.currentValue)}</strong>
                    </div>
                </div>
                <div>
                    ${s.isActive
                        ? `<button type="button" class="btn-primary resume-session-btn" data-session-id="${s.sessionId}" style="padding: 8px 16px; border-radius: 8px; cursor: pointer;">
                             Reprendre <i class="fa-solid fa-arrow-right"></i>
                           </button>`
                        : `<span style="color: #64748B; font-size: 0.85rem;">Terminée</span>`
                    }
                </div>
            `;
            joinedList.appendChild(card);
        });

        joinedList.querySelectorAll('.resume-session-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                clearError();
                const sessionId = btn.dataset.sessionId;
                const accountToken = localStorage.getItem('tradelab_account_token');

                if (!accountToken || accountToken === 'undefined' || accountToken === 'null') {
                    resetToStudentLogin("Session expirée. Veuillez vous reconnecter.");
                    return;
                }

                btn.disabled = true;
                btn.textContent = 'Ouverture...';

                try {
                    const res = await fetch('/api/student/select-session', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': 'Bearer ' + accountToken
                        },
                        body: JSON.stringify({ sessionId })
                    });
                    const data = await res.json();

                    if (res.status === 401 || res.status === 403) {
                        resetToStudentLogin("Session expirée (" + (data.message || "Jeton invalide") + "). Veuillez vous reconnecter.");
                        return;
                    }

                    if (!res.ok || !data.success) {
                        showError(data.message || "Impossible de reprendre cette session.");
                        btn.disabled = false;
                        btn.textContent = 'Reprendre';
                        return;
                    }
                    activateSessionAndRedirect(data);
                } catch (err) {
                    showError("Erreur réseau.");
                    btn.disabled = false;
                }
            });
        });
    }

    function openSessionsHub(student, sessions) {
        authBox.classList.add('hidden');
        sessionsHub.classList.remove('hidden');
        document.getElementById('hub-student-welcome').textContent = `Bonjour, ${student.name}`;
        document.getElementById('hub-student-number').textContent = `Numéro étudiant : ${student.studentNumber}`;
        renderJoinedSessions(sessions);
    }

    const savedAccountToken = localStorage.getItem('tradelab_account_token');
    const savedAccountStr = localStorage.getItem('tradelab_student_account');
    if (savedAccountToken && savedAccountToken !== 'undefined' && savedAccountToken !== 'null' && savedAccountStr) {
        try {
            const student = JSON.parse(savedAccountStr);
            openSessionsHub(student, []);
            fetch('/api/student/my-sessions', {
                headers: { 'Authorization': 'Bearer ' + savedAccountToken }
            })
                .then(async r => {
                    const data = await r.json();
                    if (r.ok && data.success) {
                        renderJoinedSessions(data.sessions);
                    } else {
                        resetToStudentLogin("Veuillez vous reconnecter avec votre numéro étudiant.");
                    }
                })
                .catch(() => {});
        } catch (e) {
            resetToStudentLogin();
        }
    }

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearError();

        const studentNumber = document.getElementById('login-etu').value.replace(/\s+/g, '');
        if (!isValidStudentNumber(studentNumber)) {
            showError("Numéro étudiant invalide : renseignez vos 8 chiffres (ex : 12402285).");
            return;
        }

        const btn = document.getElementById('login-submit-btn');
        btn.disabled = true;
        btn.textContent = 'Connexion...';

        try {
            const res = await fetch('/api/student/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    studentNumber,
                    password: document.getElementById('login-pass').value
                })
            });
            const data = await res.json();
            if (!res.ok || !data.success || !data.accountToken) {
                showError(data.message || "Identifiants incorrects.");
                return;
            }
            localStorage.setItem('tradelab_account_token', data.accountToken);
            localStorage.setItem('tradelab_student_account', JSON.stringify(data.student));
            openSessionsHub(data.student, data.sessions);
        } catch (err) {
            showError("Erreur de communication avec le serveur.");
        } finally {
            btn.disabled = false;
            btn.textContent = 'Se connecter';
        }
    });

    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearError();

        const studentNumber = document.getElementById('reg-etu').value.replace(/\s+/g, '');
        if (!isValidStudentNumber(studentNumber)) {
            showError("Numéro étudiant invalide : renseignez vos 8 chiffres (ex : 12402285).");
            return;
        }

        const btn = document.getElementById('reg-submit-btn');
        btn.disabled = true;
        btn.textContent = 'Création...';

        try {
            const res = await fetch('/api/student/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    studentNumber,
                    name: document.getElementById('reg-name').value,
                    password: document.getElementById('reg-pass').value
                })
            });
            const data = await res.json();
            if (!res.ok || !data.success || !data.accountToken) {
                showError(data.message || "Impossible de créer le compte.");
                return;
            }
            localStorage.setItem('tradelab_account_token', data.accountToken);
            localStorage.setItem('tradelab_student_account', JSON.stringify(data.student));
            openSessionsHub(data.student, []);
        } catch (err) {
            showError("Erreur de communication avec le serveur.");
        } finally {
            btn.disabled = false;
            btn.textContent = 'Créer mon compte';
        }
    });

    joinNewCodeForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearError();
        const codeInput = document.getElementById('new-session-code');
        const btn = document.getElementById('join-code-btn');
        const accountToken = localStorage.getItem('tradelab_account_token');

        if (!accountToken || accountToken === 'undefined' || accountToken === 'null') {
            resetToStudentLogin("Votre session de connexion a expiré. Reconnectez-vous.");
            return;
        }

        btn.disabled = true;
        btn.textContent = 'Vérification...';

        try {
            const res = await fetch('/api/student/join-with-code', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + accountToken
                },
                body: JSON.stringify({ code: codeInput.value })
            });
            const data = await res.json();

            if (res.status === 401 || res.status === 403) {
                resetToStudentLogin("Session expirée (" + (data.message || "Jeton invalide") + "). Veuillez vous reconnecter.");
                return;
            }

            if (!res.ok || !data.success) {
                showError(data.message || "Code invalide.");
                return;
            }
            activateSessionAndRedirect(data);
        } catch (err) {
            showError("Erreur réseau.");
        } finally {
            btn.disabled = false;
            btn.textContent = 'Rejoindre';
        }
    });

    hubLogoutBtn.addEventListener('click', () => {
        localStorage.removeItem('tradelab_account_token');
        localStorage.removeItem('tradelab_student_account');
        localStorage.removeItem('tradelab_token');
        localStorage.removeItem('tradelab_participant');
        localStorage.removeItem('tradelab_active_session_id');
        localStorage.removeItem('tradelab_active_session_name');
        sessionsHub.classList.add('hidden');
        authBox.classList.remove('hidden');
    });
});
