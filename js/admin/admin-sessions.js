// ==========================================
// 5. GESTION DE L'ESPACE ADMIN (Sessions, Codes & MDP Étudiants)
// ==========================================
async function loginProf(password) {
    try {
        const res = await fetch('/api/auth/admin-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password })
        });
        const data = await res.json().catch(() => null);
        
        if (res.ok && data && data.success) {
            sessionStorage.setItem('tradelab_admin_token', data.token);
            return { ok: true };
        }
        
        return { ok: false, message: (data && data.message) || "Identifiants incorrects." };
    } catch (err) {
        console.error(err);
        return { ok: false, message: "Erreur de communication avec le serveur." };
    }
}

async function adminFetch(url, options = {}) {
    const token = sessionStorage.getItem('tradelab_admin_token');
    const res = await fetch(url, {
        ...options,
        headers: { ...(options.headers || {}), 'Authorization': 'Bearer ' + token }
    });
    if (res.status === 401 || res.status === 403) {
        sessionStorage.removeItem('tradelab_admin_token');
        window.location.href = '../connexion/'; 
    }
    return res;
}

function openResetStudentPwdModal(prefillEtu = '') {
    let modal = document.getElementById('reset-student-pwd-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'reset-student-pwd-modal';
        modal.style.cssText = 'position: fixed; inset: 0; background: rgba(0,0,0,0.7); display: flex; align-items: center; justify-content: center; z-index: 10000; padding: 20px;';
        modal.innerHTML = `
            <div style="background: #151924; border: 1px solid #2A2E39; border-radius: 12px; padding: 24px; width: 100%; max-width: 420px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
                    <h3 style="color: #fff; margin: 0; font-size: 1.15rem;">
                        <i class="fa-solid fa-key" style="color: #22C55E; margin-right: 8px;"></i>Réinitialiser un mot de passe
                    </h3>
                    <button type="button" id="close-reset-pwd-modal" style="background: none; border: none; color: #94A3B8; font-size: 1.2rem; cursor: pointer;">&times;</button>
                </div>
                <form id="reset-student-pwd-form">
                    <div style="margin-bottom: 14px;">
                        <label style="display: block; color: #CBD5E1; font-size: 0.85rem; margin-bottom: 6px;">Numéro étudiant (8 chiffres)</label>
                        <input type="text" id="reset-etu-input" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" placeholder="Ex : 12402285" required
                               style="width: 100%; padding: 10px 12px; border-radius: 8px; border: 1px solid #2A2E39; background: #0E1117; color: #fff;">
                    </div>
                    <div style="margin-bottom: 18px;">
                        <label style="display: block; color: #CBD5E1; font-size: 0.85rem; margin-bottom: 6px;">Nouveau mot de passe</label>
                        <input type="text" id="reset-new-pwd-input" minlength="4" placeholder="4 caractères minimum (ex : 1234)" required
                               style="width: 100%; padding: 10px 12px; border-radius: 8px; border: 1px solid #2A2E39; background: #0E1117; color: #fff;">
                    </div>
                    <div style="display: flex; gap: 10px; justify-content: flex-end;">
                        <button type="button" id="cancel-reset-pwd-btn" class="btn-outline" style="padding: 8px 14px;">Annuler</button>
                        <button type="submit" id="confirm-reset-pwd-btn" class="btn-primary" style="padding: 8px 16px;">Enregistrer</button>
                    </div>
                </form>
            </div>
        `;
        document.body.appendChild(modal);

        const closeModal = () => modal.classList.add('hidden');
        modal.querySelector('#close-reset-pwd-modal').addEventListener('click', closeModal);
        modal.querySelector('#cancel-reset-pwd-btn').addEventListener('click', closeModal);
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

        modal.querySelector('#reset-student-pwd-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const etu = modal.querySelector('#reset-etu-input').value.replace(/\s+/g, '');
            const newPassword = modal.querySelector('#reset-new-pwd-input').value;
            const submitBtn = modal.querySelector('#confirm-reset-pwd-btn');

            submitBtn.disabled = true;
            submitBtn.textContent = 'Enregistrement...';

            try {
                const res = await adminFetch(`/api/admin/students/${encodeURIComponent(etu)}/reset-password`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ newPassword })
                });
                const data = await res.json();
                if (res.ok && data.success) {
                    alert(`✅ ${data.message}`);
                    modal.querySelector('#reset-student-pwd-form').reset();
                    closeModal();
                } else {
                    alert(`❌ ${data.message || "Erreur lors de la réinitialisation."}`);
                }
            } catch (err) {
                alert("Erreur de communication avec le serveur.");
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Enregistrer';
            }
        });
    }

    modal.querySelector('#reset-etu-input').value = prefillEtu;
    modal.querySelector('#reset-new-pwd-input').value = '';
    modal.classList.remove('hidden');
    (prefillEtu ? modal.querySelector('#reset-new-pwd-input') : modal.querySelector('#reset-etu-input')).focus();
}

function initAdminSessions() {
    const container = document.getElementById('sessions-container');
    if (!container) return;

    const createModal = document.getElementById('create-modal');
    const openModalBtn = document.getElementById('open-modal-btn');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const sessionForm = document.getElementById('session-form');

    const today = new Date().toISOString().split('T')[0];
    const nextMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    
    const startDateInput = document.getElementById('start-date');
    const endDateInput = document.getElementById('end-date');
    
    if (startDateInput && !startDateInput.value) startDateInput.value = today;
    if (endDateInput && !endDateInput.value) endDateInput.value = nextMonth;

    if (openModalBtn && createModal) {
        openModalBtn.addEventListener('click', () => createModal.classList.remove('hidden'));
    }
    if (openModalBtn && !document.getElementById('open-reset-pwd-btn')) {
        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.id = 'open-reset-pwd-btn';
        resetBtn.className = 'btn-outline';
        resetBtn.style.marginLeft = '10px';
        resetBtn.innerHTML = '<i class="fa-solid fa-key"></i> Réinitialiser un MDP';
        resetBtn.addEventListener('click', () => openResetStudentPwdModal());
        openModalBtn.parentNode.insertBefore(resetBtn, openModalBtn.nextSibling);
    }
    if (closeModalBtn && createModal) {
        closeModalBtn.addEventListener('click', () => createModal.classList.add('hidden'));
    }

    if (sessionForm) {
        sessionForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const body = {
                name: document.getElementById('session-name').value,
                startDate: startDateInput.value,
                endDate: endDateInput.value,
                initialCapital: document.getElementById('initial-capital').value
            };

            try {
                const res = await adminFetch('/api/admin/sessions', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body)
                });
                const data = await res.json();
                if (res.ok && data.success) {
                    createModal.classList.add('hidden');
                    sessionForm.reset();
                    startDateInput.value = today;
                    endDateInput.value = nextMonth;
                    loadAdminSessions();
                } else {
                    alert(data.message || "Erreur lors de la création de la session.");
                }
            } catch (err) {
                console.error("Erreur réseau :", err);
            }
        });
    }

    loadAdminSessions();
    setInterval(loadAdminSessions, 5000);
}

async function loadAdminSessions() {
    const container = document.getElementById('sessions-container');
    if (!container) return;
    try {
        const res = await adminFetch('/api/admin/sessions');
        if (!res.ok) throw new Error("Erreur de récupération");
        const sessions = await res.json();
        renderAdminSessions(sessions);
    } catch (err) {
        console.error("Erreur chargement sessions", err);
    }
}

const closedSessionIds = new Set();

function renderAdminSessions(sessions) {
    const container = document.getElementById('sessions-container');
    if (!container) return;
    container.innerHTML = '';

    const activeSessions = (sessions || []).filter(
        s => s.isActive && !closedSessionIds.has(String(s.id))
    );

    if (activeSessions.length === 0) {
        container.innerHTML = `<p class="text-secondary">Aucune session active.</p>`;
        if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
        return;
    }

    activeSessions.forEach(session => {
        const card = document.createElement('div');
        card.className = 'session-fin-card';
        card.dataset.sessionId = session.id;

        let studentsHtml = '';
        if (session.participants && session.participants.length > 0) {
            studentsHtml = session.participants.map(p => `
                <div class="student-row-item" style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                    <span><strong>${p.name}</strong> <span class="text-secondary">(${p.studentNumber || p.email || 'N/A'})</span></span>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <span class="num-font">${new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(p.value)}</span>
                        ${p.studentNumber ? `
                        <button type="button" class="btn-outline reset-etu-btn" data-etu="${p.studentNumber}" title="Réinitialiser le mot de passe" style="padding: 3px 7px; font-size: 0.75rem;">
                            <i class="fa-solid fa-key"></i>
                        </button>` : ''}
                    </div>
                </div>
            `).join('');
        } else {
            studentsHtml = `<div class="text-secondary" style="font-size: 0.85rem; text-align: center; padding: 10px 0;">Aucun élève inscrit pour le moment.</div>`;
        }

        card.innerHTML = `
            <div>
                <div class="session-fin-top">
                    <div>
                        <h3 class="session-fin-name">${session.name}</h3>
                        <span class="session-fin-dates">Du ${session.startDate} au ${session.endDate}</span>
                    </div>
                    <span class="level-badge expert">Active</span>
                </div>

                <div class="session-code-display">
                    <div>
                        <span class="session-code-label">Code d'accès unique</span>
                        <span class="session-code-val">${session.code}</span>
                    </div>
                    <button class="btn-outline copy-btn" data-code="${session.code}" style="padding: 6px 12px; font-size: 0.8rem;">
                        <i class="fa-solid fa-copy"></i> Copier
                    </button>
                </div>

                <div style="margin-bottom: 12px; font-size: 0.9rem; font-weight: 500; color: #fff; display: flex; justify-content: space-between;">
                    <span>Participants inscrits</span>
                    <strong>${session.participants ? session.participants.length : 0}</strong>
                </div>
                
                <div class="session-students-box">
                    <div class="student-mini-list">
                        ${studentsHtml}
                    </div>
                </div>
            </div>

            <div style="margin-top: 20px; border-top: 1px solid var(--border-color); padding-top: 12px; display: flex; justify-content: flex-end;">
                <button class="btn-danger-outline close-session-btn" data-id="${session.id}" style="padding: 6px 12px; font-size: 0.8rem;">Clôturer la session</button>
            </div>
        `;

        const copyBtn = card.querySelector('.copy-btn');
        if (copyBtn) {
            copyBtn.addEventListener('click', () => {
                const codeToCopy = copyBtn.getAttribute('data-code');
                navigator.clipboard.writeText(codeToCopy);
                alert(`Code ${codeToCopy} copié dans le presse-papier !`);
            });
        }

        const closeBtn = card.querySelector('.close-session-btn');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                closeSession(closeBtn.getAttribute('data-id'));
            });
        }

        card.querySelectorAll('.reset-etu-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                openResetStudentPwdModal(btn.getAttribute('data-etu'));
            });
        });

        container.appendChild(card);
    });
}

async function closeSession(id) {
    if (!confirm("Voulez-vous vraiment clôturer cette session ?")) return;

    try {
        const res = await adminFetch(`/api/admin/sessions/${id}/close`, { method: 'POST' });
        if (!res.ok) {
            alert("Erreur lors de la clôture de la session.");
            return;
        }

        closedSessionIds.add(String(id));
        const card = document.querySelector(`.session-fin-card[data-session-id="${id}"]`);
        if (card) card.remove();

        const container = document.getElementById('sessions-container');
        if (container && container.children.length === 0) {
            container.innerHTML = `<p class="text-secondary">Aucune session active.</p>`;
        }

        loadAdminSessions();
    } catch (err) {
        console.error("Erreur fermeture session", err);
    }
}
