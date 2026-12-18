// ==========================================
// 7. INITIALISATION GLOBALE DU SITE
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    updateAuthUI();
    traduirePage(lireReglages().langue);
    fetchFrenchNews();
    initTradingViewCalendar();
    syncYahooMarketData();
    setInterval(syncYahooMarketData, 60000);
    isLive = true;
    marketInterval = setInterval(tickMarket, 2000);
    
    // --- Carrousels TEI (page trader-et-investir) ---
    const actionsContainerTEI   = document.getElementById('actions-container-TEI');
    const indicesContainerTEI   = document.getElementById('indices-container-TEI');
    const devisesContainerTEI   = document.getElementById('devises-container-TEI');
    const indicesContainer      = document.getElementById('indices-container');
    const devisesContainer      = document.getElementById('devises-container');

    if (actionsContainerTEI) actionsContainerTEI.innerHTML = marketData.actions.map(a => createCard(a, 'actions')).join('');
    if (indicesContainerTEI) indicesContainerTEI.innerHTML = marketData.indices.map(i => createCard(i, 'indices')).join('');
    if (devisesContainerTEI) devisesContainerTEI.innerHTML = marketData.devises.map(d => createCard(d, 'devises')).join('');
    if (indicesContainer)    indicesContainer.innerHTML    = marketData.indices.map(i => createCard(i, 'indices')).join('');
    if (devisesContainer)    devisesContainer.innerHTML    = marketData.devises.map(d => createCard(d, 'devises')).join('');

    // --- Page actions (détail) ---
    const actionsContainer = document.getElementById('actions-container');
    if (actionsContainer) {
        actionsContainer.innerHTML = marketData.actions.map(createCardHTML).join('');
        if (typeof cardsHTML !== 'undefined') actionsContainer.innerHTML += cardsHTML;
        buildActionsNav(marketData.actions);
    }

    // --- Pages indices / devises (détail) ---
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

    // ------------------------------------

    traduirePage(lireReglages().langue);
    initialiserCarrousels();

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


// ==========================================
// 9. PORTEFEUILLE : Gestion des graphiques et exports
// ==========================================
document.addEventListener("DOMContentLoaded", function() {
    window.addEventListener("scroll", function() {
        const scrollBtn = document.getElementById("scrollTopBtn");
        if (!scrollBtn) return;

        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        scrollBtn.style.display = scrollTop > 600 ? "flex" : "none";
    });

    function normalizeSheet(ws) {
        const clean = (s) => String(s).replace(/\s+/g, ' ').trim();
        const range = XLSX.utils.decode_range(ws['!ref']);

        for (let R = range.s.r + 1; R <= range.e.r; ++R) {
            for (let C = range.s.c; C <= range.e.c; ++C) {
                const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })];
                if (!cell || cell.v === undefined || cell.v === null) continue;

                const txt = clean(cell.v);
                let m;

                if ((m = txt.match(/^(\d{2})\/(\d{2})\/(\d{4})$/))) {
                    cell.t = 'n';
                    cell.v = Date.UTC(+m[3], +m[2] - 1, +m[1]) / 86400000 + 25569;
                    cell.z = 'dd/mm/yyyy';
                }
                else if ((m = txt.match(/^(-?[\d\s]+(?:,\d+)?)\s*([$€£])$/))) {
                    cell.t = 'n';
                    cell.v = parseFloat(m[1].replace(/\s/g, '').replace(',', '.'));
                    cell.z = '#,##0.00 "' + m[2] + '"';
                }
                else if ((m = txt.match(/^([+-]?\d+(?:,\d+)?)\s*%$/))) {
                    cell.t = 'n';
                    cell.v = parseFloat(m[1].replace(',', '.')) / 100;
                    cell.z = '+0.0%;-0.0%;0.0%';
                }
                else if (/^-?\d+$/.test(txt.replace(/\s/g, ''))) {
                    cell.t = 'n';
                    cell.v = parseInt(txt.replace(/\s/g, ''), 10);
                    cell.z = '0';
                }
                else {
                    cell.t = 's';
                    cell.v = txt;
                }

                cell.w = txt;
                delete cell.f;
            }
        }
    }

    const thinBorder = {
        top: { style: 'thin', color: { rgb: 'BFBFBF' } },
        bottom: { style: 'thin', color: { rgb: 'BFBFBF' } },
        left: { style: 'thin', color: { rgb: 'BFBFBF' } },
        right: { style: 'thin', color: { rgb: 'BFBFBF' } }
    };

    const headerStyle = {
        font: { name: 'Calibri', sz: 12, bold: true, color: { rgb: 'FFFFFF' } },
        fill: { patternType: 'solid', fgColor: { rgb: '1D6F42' } },
        alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
        border: thinBorder
    };

    const cellStyleOdd = {
        font: { name: 'Calibri', sz: 11, color: { rgb: '000000' } },
        fill: { patternType: 'solid', fgColor: { rgb: 'FFFFFF' } },
        alignment: { vertical: 'center', wrapText: true },
        border: thinBorder
    };

    const cellStyleEven = {
        font: { name: 'Calibri', sz: 11, color: { rgb: '000000' } },
        fill: { patternType: 'solid', fgColor: { rgb: 'E8F5E9' } },
        alignment: { vertical: 'center', wrapText: true },
        border: thinBorder
    };

    function formatWorksheet(ws) {
        const range = XLSX.utils.decode_range(ws['!ref']);

        for (let R = range.s.r; R <= range.e.r; ++R) {
            for (let C = range.s.c; C <= range.e.c; ++C) {
                const addr = XLSX.utils.encode_cell({ r: R, c: C });
                if (!ws[addr]) continue;

                if (R === 0) {
                    ws[addr].s = headerStyle;
                } else {
                    ws[addr].s = (R % 2 === 0) ? cellStyleEven : cellStyleOdd;
                }
            }
        }

        const colWidths = [];
        for (let C = range.s.c; C <= range.e.c; ++C) {
            let maxLen = 10;
            for (let R = range.s.r; R <= range.e.r; ++R) {
                const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })];
                if (cell && (cell.w || cell.v)) {
                    const valStr = String(cell.w || cell.v);
                    if (valStr.length > maxLen) maxLen = valStr.length;
                }
            }
            colWidths.push({ wch: Math.min(maxLen + 4, 60) });
        }
        ws['!cols'] = colWidths;

        ws['!rows'] = [{ hpt: 24 }];
        ws['!autofilter'] = { ref: ws['!ref'] };
    }

    let btnExport = document.getElementById('btnExportGlobalExcel');
    if (btnExport) {
        btnExport.addEventListener('click', function () {

            const lignes = Array.from(document.querySelectorAll('#tableCurrentStock tbody tr, #tableTradeHistory tbody tr'))
            .filter(tr => !tr.querySelector('td[colspan]'));
            if(!lignes.length){
                alert('Aucune donnée à exporter.');
                return;
            }
            let wb = XLSX.utils.book_new();
            let tableCurrent = document.getElementById('tableCurrentStock');
            let tableHistory = document.getElementById('tableTradeHistory');

            if (tableCurrent && tableHistory) {
                let wsCurrent = XLSX.utils.table_to_sheet(tableCurrent, { raw: true });
                let wsHistory = XLSX.utils.table_to_sheet(tableHistory, { raw: true });

                normalizeSheet(wsCurrent);
                normalizeSheet(wsHistory);

                formatWorksheet(wsCurrent);
                formatWorksheet(wsHistory);

                XLSX.utils.book_append_sheet(wb, wsCurrent, "Portefeuille Actuel");
                XLSX.utils.book_append_sheet(wb, wsHistory, "Historique Opérations");

                const today = new Date().toISOString().slice(0, 10);
                XLSX.writeFile(wb, "portefeuille_" + today + ".xlsx");
            }
        });
    }

    function exportTablesToPDF() {

        const lignes = Array.from(document.querySelectorAll('#tableCurrentStock tbody tr, #tableTradeHistory tbody tr'))
        .filter(tr => !tr.querySelector('td[colspan]'));
        if(!lignes.length){
            alert('Aucune donnée à exporter.');
            return;
        }

        if (!window.jspdf) {
            alert("jsPDF n'est pas chargé : vérifie le chemin du fichier.");
            return;
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
        const clean = (s) => String(s).replace(/\s+/g, ' ').trim();

        function readTable(table) {
            const head = [[...table.querySelectorAll('thead th')].map((th) => clean(th.textContent))];
            const body = [...table.querySelectorAll('tbody tr')].map((tr) =>
                [...tr.querySelectorAll('td')].map((td) => clean(td.textContent))
            );
            return { head, body };
        }

        function drawTable(options) {
            if (typeof doc.autoTable === 'function') doc.autoTable(options);
            else if (window.autoTable) window.autoTable(doc, options);
            else throw new Error("jsPDF-AutoTable n'est pas chargé.");
        }

        const baseOptions = {
            theme: 'grid',
            margin: { left: 14, right: 14 },
            styles: { font: 'helvetica', fontSize: 9, cellPadding: 2.5, valign: 'middle' },
            headStyles: { fillColor: [29, 111, 66], textColor: 255, fontStyle: 'bold', halign: 'center' },
            alternateRowStyles: { fillColor: [232, 245, 233] }
        };

        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text('Rapport de portefeuille', 14, 16);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text("Date d'export : " + new Date().toLocaleDateString('fr-FR'), 14, 22);

        const actions = readTable(document.getElementById('tableCurrentStock'));
        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.text('Mes Actions', 14, 32);

        drawTable({
            ...baseOptions,
            startY: 35,
            head: actions.head,
            body: actions.body,
            columnStyles: {
                2: { halign: 'right' },
                3: { halign: 'right' },
                4: { halign: 'right' },
                5: { halign: 'right' },
                6: { halign: 'right', fontStyle: 'bold' }
            },
            didParseCell: (data) => {
                if (data.section === 'body' && data.column.index === 6) {
                    const txt = data.cell.raw;
                    if (txt.startsWith('+')) data.cell.styles.textColor = [27, 128, 56];
                    else if (txt.startsWith('-')) data.cell.styles.textColor = [192, 0, 0];
                }
            }
        });

        const history = readTable(document.getElementById('tableTradeHistory'));
        const y = doc.lastAutoTable.finalY + 14;

        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.text('Historique des Opérations', 14, y);

        drawTable({
            ...baseOptions,
            startY: y + 3,
            head: history.head,
            body: history.body,
            columnStyles: {
                0: { halign: 'center', cellWidth: 24 },
                2: { halign: 'center', cellWidth: 20 },
                3: { halign: 'right', cellWidth: 22 },
                4: { halign: 'right', cellWidth: 30 },
                5: { halign: 'right', cellWidth: 32 },
                6: { cellWidth: 'auto' }
            }
        });

        const pages = doc.getNumberOfPages();
        for (let i = 1; i <= pages; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setFont('helvetica', 'normal');
            doc.text('Page ' + i + ' / ' + pages, doc.internal.pageSize.getWidth() - 14,
                    doc.internal.pageSize.getHeight() - 8, { align: 'right' });
        }

        const today = new Date().toISOString().slice(0, 10);
        doc.save('portefeuille_' + today + '.pdf');
    }

    let btnExportPDF = document.getElementById('btnExportGlobalPDF');
    if (btnExportPDF) {
        btnExportPDF.addEventListener('click', function () {
            try {
                exportTablesToPDF();
            } catch (err) {
                alert('Erreur export PDF : ' + err.message);
            }
        });
    }
});

async function initPortfolio() {
    if (!document.getElementById('tableCurrentStock')) return;

    const NOMS = { 'AAPL': 'Apple Inc.', 'MC.PA': 'LVMH', 'TSLA': 'Tesla' };
    const PERIODES = { '1S': 7, '1M': 30, '1A': 365 };
    const COULEURS = ['#1D6F42', '#2E86DE', '#F39C12', '#8E44AD', '#E74C3C', '#16A085', '#7F8C8D', '#D35400'];
    const nom = (s) => NOMS[s] || s;
    const eur = (v) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(v);
    const pct = (v, d) => (v > 0 ? '+' : '') +
        new Intl.NumberFormat('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v) + ' %';
    const dateCourte = (iso) => new Date(iso).toLocaleDateString('fr-FR');
    const dateLongue = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
    const dateHeure = (iso) => new Date(iso).toLocaleDateString('fr-FR') + ' ' + new Date(iso).toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'});
    const $ = (id) => document.getElementById(id);
    let series = [];
    let jours = 365;

    function set(id, texte, classe) {
        const e = $(id);
        if (!e) return;
        e.textContent = texte;
        if (classe) e.className = classe;
    }

    function el(tag, classe, texte) {
        const e = document.createElement(tag);
        if (classe) e.className = classe;
        if (texte !== undefined) e.textContent = texte;
        return e;
    }

    function remplirTableau(selecteur, lignes, nbColonnes, messageVide) {
        const tbody = document.querySelector(selecteur + ' tbody');
        if (!tbody) return;
        tbody.replaceChildren();
        if (!lignes.length) {
            const td = el('td', '', messageVide);
            td.colSpan = nbColonnes;
            td.style.cssText = 'text-align:center;color:#94A3B8;padding:15px;';
            const tr = el('tr');
            tr.appendChild(td);
            tbody.appendChild(tr);
            return;
        }
        lignes.forEach(cellules => {
            const tr = el('tr');
            cellules.forEach(([contenu, classe]) => {
                const td = el('td', classe);
                if (contenu instanceof Node) td.appendChild(contenu);
                else td.textContent = contenu;
                tr.appendChild(td);
            });
            tbody.appendChild(tr);
        });
    }

    function graphique(canvasId, type, labels, valeurs, style) {
        const canvas = $(canvasId);
        if (!canvas || typeof Chart === 'undefined') return;
        const ancien = Chart.getChart ? Chart.getChart(canvas) : null;
        if (ancien) {
            ancien.data.labels = labels;
            ancien.data.datasets[0].data = valeurs;
            ancien.update();
            return;
        }
        new Chart(canvas, {
            type: type,
            data: { labels: labels, datasets: [Object.assign({ data: valeurs }, style)] },
            options: { responsive: true, maintainAspectRatio: false }
        });
    }

    function dessinerCourbe() {
        if(!series.length) return;
        const limite = Date.now() - jours * 86400000;
        let points = series.filter(p => new Date(p.date) >= limite);
        if (points.length < 2) points = series.slice(-2);
        graphique('portfolioPerformanceChart', 'line',
            points.map(p => dateCourte(p.date)),
            points.map(p => p.value),
            { label: 'Valeur du portefeuille', borderColor: '#1D6F42',
              backgroundColor: 'rgba(29,111,66,0.12)', fill: true, tension: 0.3 });
    }

    function vide(message) {
        ['portfolio-user-name', 'kpi-total', 'kpi-total-pct', 'kpi-cash', 'kpi-initial',
         'kpi-gain', 'kpi-gain-pct', 'kpi-rank', 'kpi-rank-total'].forEach(id => set(id, '—'));
        remplirTableau('#tableCurrentStock', [], 7, message);
        remplirTableau('#tableTradeHistory', [], 7, message);
        const liste = document.querySelector('.journal-list');
        if (liste) {
            liste.replaceChildren();
            const p = el('p', 'journal-text', message);
            p.style.color = '#94A3B8';
            liste.appendChild(p);
        }
        if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
    }
    
    function afficher(d) {
        const gain = d.totalValue - d.capital;
        const gainPct = d.capital > 0 ? (gain / d.capital) * 100 : 0;
        const classe = gain >= 0 ? 'gain' : 'perte';

        set('portfolio-user-name', d.name);
        set('kpi-total', eur(d.totalValue));
        set('kpi-total-pct', pct(gainPct, 2), classe);
        set('kpi-cash', eur(d.cash));
        set('kpi-initial', 'Sur ' + eur(d.capital));
        set('kpi-gain', (gain > 0 ? '+' : '') + eur(gain));
        set('kpi-gain-pct', pct(gainPct, 2), classe);
        set('kpi-rank-total', 'sur ' + d.total + ' participants');
        const rang = $('kpi-rank');
        if (rang) rang.replaceChildren(String(d.rank), el('sup', '', d.rank === 1 ? 'er' : 'e'));

        series = d.series;
        dessinerCourbe();
        graphique('assetAllocationChart', 'doughnut', d.allocation.labels, d.allocation.values,
                  { backgroundColor: COULEURS });

        remplirTableau('#tableCurrentStock', d.positions.map(p => [
            [nom(p.symbole)],
            [el('span', 'stock-ticker', p.symbole)],
            [String(p.quantite)],
            [eur(p.prix_achat), 'price'],
            [eur(p.prix_actuel), 'price'],
            [eur(p.valeur), 'price'],
            [pct(p.pourcentage, 1), p.pourcentage >= 0 ? 'gain' : 'perte']
        ]), 7, 'Aucune position active.');

        remplirTableau('#tableTradeHistory', d.history.map(o => [
            [dateHeure(o.date)],
            [nom(o.symbole) + ' (' + o.symbole + ')'],
            [o.side === 'buy' ? 'Achat' : 'Vente'],
            [String(o.quantite)],
            [eur(o.prix), 'price'],
            [eur(o.montant), 'price'],
            [o.commentaire]
        ]), 7, 'Aucune opération.');

        const liste = document.querySelector('.journal-list');
        if (liste) {
            liste.replaceChildren();
            const notes = d.history.filter(o => o.commentaire);
            if (!notes.length) {
                const p = el('p', 'journal-text', 'Aucune note pour le moment.');
                p.style.color = '#94A3B8';
                liste.appendChild(p);
            }
            notes.forEach(o => {
                const carte = el('div', 'journal-card');
                const meta = el('div', 'journal-meta');
                meta.appendChild(el('span', 'journal-stock', nom(o.symbole) + ' (' + o.symbole + ')'));
                meta.appendChild(el('span', 'journal-date', dateLongue(o.date)));
                carte.appendChild(meta);
                carte.appendChild(el('p', 'journal-text', '« ' + o.commentaire + ' »'));
                const pied = el('div', 'journal-footer');
                pied.appendChild(el('span', '', (o.side === 'buy' ? 'Achat : ' : 'Vente : ') + eur(o.prix)));
                carte.appendChild(pied);
                liste.appendChild(carte);
            });
        }
        if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
    }

    document.querySelectorAll('.time-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.time-btn').forEach(b => b.classList.toggle('active', b === btn));
            jours = PERIODES[btn.dataset.period];
            dessinerCourbe();
        });
    });

    const token = localStorage.getItem('tradelab_token');
    if (!token) {
        vide('Connecte-toi pour voir ton portefeuille.');
        return;
    }

    vide('Chargement...');

    try {
        const res = await fetch('/api/student/portfolio', {
            headers: { 'Authorization': 'Bearer ' + token }
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
            vide(json.message || 'Impossible de charger le portefeuille.');
            return;
        }
        afficher(json.data);
    } catch (err) {
        console.error('[portefeuille]', err);
        vide('Erreur de chargement.');
    }
}


// ==========================================
// 10.bis VALIDATION AVANT ENVOI D'ORDRE
// ==========================================
function getPositionQuantite(symbole) {
    const positions = StudentWorkspace.portfolioData?.positions || [];
    const pos = positions.find(p => p.symbole === symbole);
    return pos ? Number(pos.quantite) : 0;
}

function getCashDisponible() {
    return Number(StudentWorkspace.portfolioData?.cash ?? 0);
}

// ==========================================
// 10. PASSAGE D'ORDRES (Achat / Vente pour les élèves)
// ==========================================
document.addEventListener('click', async (e) => {
    const buyBtn  = e.target.closest('.btn-action-buy, .stock-btn--buy');
    const sellBtn = e.target.closest('.btn-action-sell, .stock-btn--sell');
    const btn = buyBtn || sellBtn;
    if (!btn) return;

    e.preventDefault();

    const isBuy  = Boolean(buyBtn);
    const ticker = (btn.getAttribute('href') || '').replace(/^#(achat|vente)-/, '');
    const action = marketData.actions.find(a => a.ticker === ticker);
    if (!action) return alert("Action introuvable.");

    const token = localStorage.getItem('tradelab_token');
    const participantStr = localStorage.getItem('tradelab_participant');
    if (!token || !participantStr) {
        return alert("Vous n'êtes pas connecté à une session.");
    }

    const possede = getPositionQuantite(ticker);

    if (!isBuy && possede <= 0) {
        return alert(`❌ Vous ne possédez aucune action ${ticker}. Vente impossible.`);
    }

    const promptMsg = isBuy
        ? `Combien d'actions ${ticker} voulez-vous acheter au prix de ${action.prix} ${action.devise} ?`
        : `Combien d'actions ${ticker} voulez-vous vendre ? (Vous en possédez ${possede})`;

    const saisie = prompt(promptMsg);
    if (!saisie) return;

    const quantite = parseInt(saisie, 10);
    if (!Number.isFinite(quantite) || quantite <= 0) {
        return alert("Quantité invalide.");
    }

    if (!isBuy && quantite > possede) {
        return alert(`❌ Vous ne pouvez vendre que ${possede} action(s) ${ticker}.`);
    }

    if (isBuy) {
        const cout = quantite * action.prix;
        const cash = getCashDisponible();
        if (cout > cash) {
            return alert(`❌ Fonds insuffisants. Coût: ${cout.toFixed(2)} € — Cash: ${cash.toFixed(2)} €.`);
        }
    }

    const participantId = JSON.parse(participantStr).id;

    try {
        const response = await fetch('/api/student/orders', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + token
            },
            body: JSON.stringify({
                participantId,
                symbole: ticker,
                side: isBuy ? 'buy' : 'sell',
                quantite,
                prix: action.prix
            })
        });

        const data = await response.json();
        if (response.ok && data.success) {
            alert(`✅ Ordre exécuté ! Vous avez ${isBuy ? 'acheté' : 'vendu'} ${quantite} × ${ticker}.`);
            await StudentWorkspace.loadPortfolioFromApi();
            StudentWorkspace.syncWithTeacher(
                `${isBuy ? 'Achat' : 'Vente'} ${quantite} ${ticker}`,
                { side: isBuy ? 'BUY' : 'SELL', symbol: ticker, qty: quantite, price: action.prix }
            );
        } else {
            alert(data.message || "Erreur lors de la transaction.");
        }
    } catch (err) {
        console.error(err);
        alert("Erreur de connexion au serveur.");
    }
});


/* ===== Changement de période (vraies courbes Yahoo + repli local) ===== */
document.addEventListener('click', async (e) => {
    const btn = e.target.closest('.stock-chart__period');
    if (!btn) return;

    const card = btn.closest('.stock-card');
    const symbol = card.dataset.symbol;
    const action = actionsIndex[symbol];
    if (!action) return;

    card.querySelectorAll('.stock-chart__period').forEach(b => b.classList.remove('is-active'));
    btn.classList.add('is-active');

    const period = btn.dataset.period;
    const canvas = card.querySelector('.stock-chart__canvas');

    try {
        const res = await fetch(`/api/market/chart/${encodeURIComponent(symbol)}?period=${period}`);
        const json = await res.json();
        if (res.ok && json.success && Array.isArray(json.prices) && json.prices.length >= 2) {
            canvas.innerHTML = createChartHTML(json.prices, period, action.devise);
            return;
        }
    } catch (err) {}

    canvas.innerHTML = createChartHTML(getSeries(action.chartData, period), period, action.devise);
});


function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}
function injectScrollTopButton() {
    if (document.getElementById('scrollTopBtn')) return;

    const buttonHTML = `
        <button id="scrollTopBtn" onclick="scrollToTop()" title="Remonter en haut">
            <img src="https://biggbde.fr/assets/svg/angle-up-svgrepo-com.svg" alt="Angled Up Arrow SVG ; AUTHOR: FortAwesome" class="scroll-icon" />
        </button>
    `;

    const target = document.querySelector('footer.app-footer') || document.querySelector('footer') || document.body;
    target.insertAdjacentHTML('beforeend', buttonHTML);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectScrollTopButton);
} else {
    injectScrollTopButton();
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

// ==========================================
// 12. TEMPS RÉEL : CONNEXION DES ÉLÈVES & SUIVI PROFESSEUR
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    const studentDataStr = localStorage.getItem('tradelab_participant');
    
    if (studentDataStr && typeof io !== 'undefined') {
        try {
            const participant = JSON.parse(studentDataStr);
            const socket = io();
            
            socket.on('connect', () => {
                socket.emit('student_login', participant.id);
                console.log("Connecté au serveur en direct !");
            });
        } catch (e) {
            console.error("Erreur de connexion socket élève :", e);
        }
    }
});

document.addEventListener('DOMContentLoaded', () => {
    const tbody = document.getElementById('live-students-body');
    if (!tbody || typeof io === 'undefined') return;

    const socket = io();
    const students = new Map();
    let selectedStudentId = null;

    const filterSelect = document.getElementById('filter-status');
    const detailModal = document.getElementById('student-detail-modal');
    const tradesFeed = document.getElementById('live-trades-feed');

    const formatEuro = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n || 0);

    function isStudentInactive(s) {
        if (!s.isOnline) return true;
        const noHistory = !s.history || s.history.length === 0;
        const inactiveTime = s.lastActionAt && (Date.now() - new Date(s.lastActionAt).getTime() > 180000);
        return noHistory || inactiveTime;
    }

    function renderStudentsTable() {
        const filter = filterSelect ? filterSelect.value : 'all';
        let online = 0, active = 0, idle = 0;

        students.forEach(s => {
            if (s.isOnline) online++;
            if (isStudentInactive(s)) idle++;
            else active++;
        });

        document.getElementById('count-online').textContent = online;
        document.getElementById('count-active').textContent = active;
        document.getElementById('count-idle').textContent = idle;

        const list = Array.from(students.values()).filter(s => {
            if (filter === 'active') return !isStudentInactive(s);
            if (filter === 'idle') return isStudentInactive(s);
            return true;
        });

        if (list.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7">Aucun élève trouvé.</td></tr>';
            return;
        }

        tbody.innerHTML = list.map(s => {
            const initCap = s.initialCapital || 100000;
            const perf = (((s.totalValue - initCap) / initCap) * 100).toFixed(2);
            const statusText = !s.isOnline ? 'Hors ligne' : (isStudentInactive(s) ? 'Inactif' : 'Actif');

            return `
                <tr>
                    <td><strong>${s.name}</strong></td>
                    <td>${statusText}</td>
                    <td>${s.lastAction || 'Consultation'}</td>
                    <td>${formatEuro(s.cash)}</td>
                    <td>${formatEuro(s.totalValue)}</td>
                    <td>${perf > 0 ? '+' : ''}${perf} %</td>
                    <td>
                        <button type="button" class="btn-outline" onclick="openStudentDetail('${s.id}')">Voir</button>
                    </td>
                </tr>
            `;
        }).join('');

        if (selectedStudentId && students.has(selectedStudentId)) {
            updateStudentModal(students.get(selectedStudentId));
        }
    }

    function updateStudentModal(s) {
        const initCap = s.initialCapital || 100000;
        const perf = (((s.totalValue - initCap) / initCap) * 100).toFixed(2);

        document.getElementById('detail-student-name').textContent = s.name;
        document.getElementById('detail-cash').textContent = formatEuro(s.cash);
        document.getElementById('detail-total').textContent = formatEuro(s.totalValue);
        document.getElementById('detail-perf').textContent = `${perf > 0 ? '+' : ''}${perf} %`;

        document.getElementById('detail-portfolio-body').innerHTML = (s.portfolio && s.portfolio.length)
            ? s.portfolio.map(p => `<tr><td>${p.symbol}</td><td>${p.qty}</td><td>${formatEuro(p.avgPrice)}</td><td>${formatEuro(p.currentValue)}</td></tr>`).join('')
            : '<tr><td colspan="4">Aucune action en portefeuille</td></tr>';

        document.getElementById('detail-orders-body').innerHTML = (s.pendingOrders && s.pendingOrders.length)
            ? s.pendingOrders.map(o => `<tr><td>${o.side}</td><td>${o.symbol}</td><td>${o.qty}</td><td>${formatEuro(o.price)}</td></tr>`).join('')
            : '<tr><td colspan="4">Aucun ordre en cours</td></tr>';

        document.getElementById('detail-history-body').innerHTML = (s.history && s.history.length)
            ? s.history.map(h => `<tr><td>${new Date(h.timestamp).toLocaleTimeString('fr-FR')}</td><td>${h.side}</td><td>${h.symbol}</td><td>${h.qty}</td><td>${formatEuro(h.price)}</td></tr>`).join('')
            : '<tr><td colspan="5">Aucune transaction</td></tr>';

        const wlEl = document.getElementById('detail-watchlist-list');
        if (wlEl) {
            wlEl.innerHTML = (s.watchlist && s.watchlist.length)
                ? s.watchlist.map(w => `<li><strong>${w.symbol}</strong> - ${w.asset_name || ''}</li>`).join('')
                : '<li>Aucune action dans la watchlist</li>';
        }
    }

    window.openStudentDetail = (id) => {
        selectedStudentId = id;
        const s = students.get(id);
        if (!s) return;
        updateStudentModal(s);
        detailModal.classList.remove('hidden');
    };

    document.getElementById('close-detail-modal')?.addEventListener('click', () => {
        detailModal.classList.add('hidden');
        selectedStudentId = null;
    });

    filterSelect?.addEventListener('change', renderStudentsTable);

    socket.emit('teacher:watch');

    socket.on('students:list', (data) => {
        students.clear();
        data.forEach(s => students.set(s.id, s));
        renderStudentsTable();
    });

    socket.on('student:updated', (student) => {
        students.set(student.id, student);
        renderStudentsTable();
    });

    socket.on('student:trade', (trade) => {
        if (tradesFeed.firstElementChild?.textContent.includes('En attente')) {
            tradesFeed.innerHTML = '';
        }
        const li = document.createElement('li');
        li.textContent = `[${new Date().toLocaleTimeString('fr-FR')}] ${trade.studentName} : ${trade.side} ${trade.qty} ${trade.symbol} à ${formatEuro(trade.price)}`;
        tradesFeed.prepend(li);
    });
});

// ==========================================
// 13. ACCUEIL ÉLÈVE VIERGE, ÉTOILES WATCHLIST & SYNCHRO LIVE
// ==========================================
function findMarketAsset(symbol) {
    if (typeof marketData === 'undefined') return null;
    const allAssets = [
        ...(marketData.actions || []),
        ...(marketData.indices || []),
        ...(marketData.devises || [])
    ];
    return allAssets.find(a => a.ticker === symbol) || null;
}

function refreshWatchlistStars() {
    const savedSymbols = new Set((StudentWorkspace.watchlist || []).map(w => w.symbol));
    document.querySelectorAll('.btn-star-wl').forEach(btn => {
        const isFav = savedSymbols.has(btn.dataset.wlTicker);
        btn.classList.toggle('is-active', isFav);
        btn.title = isFav ? 'Retirer de la watchlist' : 'Ajouter à la watchlist';
        const icon = btn.querySelector('i');
        if (icon) {
            icon.className = isFav ? 'fa-solid fa-star' : 'fa-regular fa-star';
        }
    });
}

const StudentWorkspace = {
    sessionId: null,
    participantId: null,
    studentName: null,
    token: null,
    watchlist: [],
    portfolioData: null,
    socket: typeof io !== 'undefined' ? io() : null,

    getStorageKey() {
        return `tradelab_wl_${this.sessionId}_${this.participantId}`;
    },

    saveLocalWatchlist() {
        if (this.sessionId && this.participantId) {
            localStorage.setItem(this.getStorageKey(), JSON.stringify(this.watchlist));
        }
    },

    async init() {
        const token = localStorage.getItem('tradelab_token');
        const partStr = localStorage.getItem('tradelab_participant');
        if (!token || !partStr) return false;

        const participant = JSON.parse(partStr);
        const rawSession = localStorage.getItem('tradelab_active_session_id');

        this.token = token;
        this.participantId = String(participant.id || participant.participantId || participant.name || 'default');
        this.sessionId = (rawSession && rawSession !== 'undefined' && rawSession !== 'null')
            ? String(rawSession)
            : String(participant.sessionId || participant.session_id || 'default');
        this.studentName = participant.name;

        try {
            const cached = localStorage.getItem(this.getStorageKey());
            if (cached) this.watchlist = JSON.parse(cached);
        } catch (e) {}

        refreshWatchlistStars();

        await Promise.all([
            this.loadWatchlist(),
            this.loadPortfolioFromApi()
        ]);

        refreshWatchlistStars();
        this.syncWithTeacher('En ligne sur TradeLab');
        return true;
    },

    async loadWatchlist() {
        if (!sbClient) return;
        const { data, error } = await sbClient
            .from('watchlists')
            .select('symbol, asset_name')
            .eq('session_id', this.sessionId)
            .eq('participant_id', this.participantId)
            .order('added_at', { ascending: true });

        if (error) {
            console.warn('Lecture Supabase watchlists :', error.message);
            return;
        }

        if (Array.isArray(data) && data.length > 0) {
            const merged = new Map(this.watchlist.map(w => [w.symbol, w]));
            data.forEach(w => merged.set(w.symbol, w));
            this.watchlist = Array.from(merged.values());
            this.saveLocalWatchlist();
        }
    },

    async loadPortfolioFromApi() {
        try {
            const res = await fetch('/api/student/portfolio', {
                headers: { 'Authorization': 'Bearer ' + this.token }
            });
            const json = await res.json();
            if (res.ok && json.success) {
                this.portfolioData = json.data;
            }
        } catch (err) {
            console.error('Erreur chargement portefeuille accueil :', err);
        }
    },

    async addToWatchlist(symbol) {
        const cleanSymbol = symbol.trim().toUpperCase();
        if (!cleanSymbol || this.watchlist.some(w => w.symbol === cleanSymbol)) return;

        const found = findMarketAsset(cleanSymbol);
        const assetName = found ? found.nom : cleanSymbol;

        this.watchlist.push({ symbol: cleanSymbol, asset_name: assetName });
        this.saveLocalWatchlist();
        refreshWatchlistStars();
        this.syncWithTeacher(`Ajout watchlist : ${cleanSymbol}`);

        if (sbClient) {
            const { error } = await sbClient
                .from('watchlists')
                .insert({
                    session_id: this.sessionId,
                    participant_id: this.participantId,
                    symbol: cleanSymbol,
                    asset_name: assetName
                });
            if (error) console.warn('Insert Supabase watchlist :', error.message);
        }
    },

    async removeFromWatchlist(symbol) {
        this.watchlist = this.watchlist.filter(w => w.symbol !== symbol);
        this.saveLocalWatchlist();
        refreshWatchlistStars();
        this.syncWithTeacher(`Retrait watchlist : ${symbol}`);

        if (sbClient) {
            const { error } = await sbClient
                .from('watchlists')
                .delete()
                .eq('session_id', this.sessionId)
                .eq('participant_id', this.participantId)
                .eq('symbol', symbol);
            if (error) console.warn('Delete Supabase watchlist :', error.message);
        }
    },

    syncWithTeacher(lastAction, trade = null) {
        if (!this.socket) return;
        const d = this.portfolioData || {};

        this.socket.emit('student:sync-state', {
            id: this.participantId,
            sessionId: this.sessionId,
            name: this.studentName,
            isOnline: true,
            lastAction,
            lastActionAt: new Date().toISOString(),
            initialCapital: d.capital || 100000,
            cash: d.cash ?? (d.capital || 100000),
            totalValue: d.totalValue ?? (d.capital || 100000),
            watchlist: this.watchlist,
            portfolio: (d.positions || []).map(p => ({
                symbol: p.symbole,
                qty: p.quantite,
                avgPrice: p.prix_achat,
                currentValue: p.valeur
            })),
            history: (d.history || []).map(h => ({
                timestamp: h.date,
                side: h.side === 'buy' ? 'BUY' : 'SELL',
                symbol: h.symbole,
                qty: h.quantite,
                price: h.prix
            }))
        });

        if (trade) {
            this.socket.emit('student:trade', {
                studentName: this.studentName,
                ...trade
            });
        }
    }
};

document.addEventListener('click', async (e) => {
    const starBtn = e.target.closest('.btn-star-wl');
    if (!starBtn) return;

    e.preventDefault();
    e.stopPropagation();

    if (!StudentWorkspace.participantId) {
        alert("Connectez-vous à une session pour ajouter des actions à votre watchlist.");
        return;
    }

    const ticker = starBtn.dataset.wlTicker;
    starBtn.disabled = true;

    try {
        const exists = StudentWorkspace.watchlist.some(w => w.symbol === ticker);
        if (exists) {
            await StudentWorkspace.removeFromWatchlist(ticker);
        } else {
            await StudentWorkspace.addToWatchlist(ticker);
        }
        if (typeof window.renderHomeWorkspace === 'function') {
            window.renderHomeWorkspace();
        }
    } finally {
        starBtn.disabled = false;
    }
});

document.addEventListener('DOMContentLoaded', async () => {
    const portfolioBody = document.getElementById('home-portfolio-body');
    const watchlistList = document.getElementById('home-watchlist-list');

    const isConnected = await StudentWorkspace.init();
    if (!portfolioBody && !watchlistList) return;

    const formatEuro = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n || 0);

    window.renderHomeWorkspace = function () {
        if (portfolioBody) {
            const positions = StudentWorkspace.portfolioData?.positions || [];
            if (!isConnected || positions.length === 0) {
                portfolioBody.innerHTML = `
                    <tr>
                        <td colspan="5">Aucune position en cours. Passez un premier ordre d'achat pour démarrer votre portefeuille.</td>
                    </tr>
                `;
            } else {
                portfolioBody.innerHTML = positions.map(p => {
                    const diff = (p.prix_actuel - p.prix_achat) * p.quantite;
                    const cssClass = diff >= 0 ? 'change-up' : 'change-down';
                    const sign = diff >= 0 ? '+' : '';
                    return `
                        <tr>
                            <td><div class="asset-info"><strong>${p.symbole}</strong><span>${p.symbole}</span></div></td>
                            <td>${p.quantite}</td>
                            <td>${formatEuro(p.prix_achat)}</td>
                            <td class="price">${formatEuro(p.prix_actuel)}</td>
                            <td class="${cssClass}">${sign}${formatEuro(diff)} (${sign}${Number(p.pourcentage || 0).toFixed(1)}%)</td>
                        </tr>
                    `;
                }).join('');
            }
        }

        if (watchlistList) {
            if (!isConnected || StudentWorkspace.watchlist.length === 0) {
                watchlistList.innerHTML = `<p>Votre watchlist est vide. Cliquez sur l'étoile ☆ d'une action pour la suivre ici.</p>`;
            } else {
                watchlistList.innerHTML = StudentWorkspace.watchlist.map(w => {
                    const marketItem = findMarketAsset(w.symbol);
                    const priceText = marketItem ? `${marketItem.prix} ${marketItem.devise}` : '--';

                    return `
                        <div class="watchlist-item">
                            <div class="wl-info">
                                <span class="wl-name">${w.asset_name || w.symbol}</span>
                                <span class="wl-ticker">${w.symbol}</span>
                            </div>
                            <div class="wl-stats">
                                <span class="price">${priceText}</span>
                                <button type="button" class="btn-star-wl is-active" data-wl-ticker="${w.symbol}" title="Retirer de la watchlist">
                                    <i class="fa-solid fa-star"></i>
                                </button>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }

        if (typeof traduirePage === 'function') traduirePage(lireReglages().langue);
    };

    window.renderHomeWorkspace();
});

// ==========================================
// 14. PARAMÈTRES (thème, langue, accessibilité)
// ==========================================
const dico = {
  "Accueil": "Home",
  "Trader & Investir": "Trade & Invest",
  "Actions": "Stocks",
  "Indices": "Indices",
  "Devises": "Currencies",
  "Portefeuille": "Portfolio",
  "Mon Portefeuille": "My Portfolio",
  "Classement": "Leaderboard",
  "Actualités": "News",
  "Paramètres": "Settings",
  "Connexion": "Log in",
  "Se connecter": "Log in",
  "Déconnexion": "Log out",
  "Espace Professeur": "Teacher Dashboard",
  "Professeur": "Teacher",
  "Administrateur": "Administrator",
  "Élève (Simulation)": "Student (Simulation)",
  "Bienvenue sur TradeLab": "Welcome to TradeLab",
  "Simulateur boursier": "Stock Market Simulator",
  "Votre portefeuille": "Your portfolio",
  "Mon portefeuille": "My portfolio",
  "Ma Watchlist": "My Watchlist",
  "Watchlist": "Watchlist",
  "Actualités récentes": "Recent news",
  "Agenda économique": "Economic calendar",
  "Voir tout": "View all",
  "Trader": "Trade",
  "Chargement des actualités...": "Loading news...",
  "Aucune position en cours. Passez un premier ordre d'achat pour démarrer votre portefeuille.": "No open positions. Place your first buy order to start your portfolio.",
  "Votre watchlist est vide. Cliquez sur l'étoile ☆ d'une action pour la suivre ici.": "Your watchlist is empty. Click the ☆ star on a stock to track it here.",
  "Ajouter à la watchlist": "Add to watchlist",
  "Retirer de la watchlist": "Remove from watchlist",
  "Personnalisez votre expérience sur TradeLab": "Customize your experience on TradeLab",
  "Apparence": "Appearance",
  "Thème": "Theme",
  "Thème sombre": "Dark theme",
  "Thème clair": "Light theme",
  "Sombre": "Dark",
  "Clair": "Light",
  "Langue": "Language",
  "Langue de l'interface": "Interface language",
  "Français": "French",
  "Anglais": "English",
  "Accessibilité": "Accessibility",
  "Taille du texte": "Text size",
  "Normal": "Normal",
  "Grand": "Large",
  "Très grand": "Extra large",
  "Contraste élevé": "High contrast",
  "Renforcer les contrastes": "Increase contrast",
  "Classement général": "Overall ranking",
  "Rang": "Rank",
  "Participant": "Participant",
  "Performance": "Performance",
  "Valeur du portefeuille": "Portfolio value",
  "Positions": "Positions",
  "Précédent": "Previous",
  "Suivant": "Next",
  "Rechercher un participant...": "Search a participant...",
  "Rechercher un trader...": "Search a trader...",
  "Aucun participant": "No participants",
  "Rejoindre une session": "Join a session",
  "Connexion étudiant": "Student login",
  "Première inscription": "First registration",
  "Accès étudiant": "Student access",
  "Numéro étudiant": "Student number",
  "Mot de passe": "Password",
  "Créer mon accès étudiant": "Create my student account",
  "Prénom et Nom": "First and Last name",
  "Choisir un mot de passe": "Choose a password",
  "Créer mon compte": "Create my account",
  "Mes Sessions": "My Sessions",
  "Sessions déjà rejointes": "Previously joined sessions",
  "Rejoindre une nouvelle session": "Join a new session",
  "Rejoindre": "Join",
  "Reprendre": "Resume",
  "Code de session": "Session code",
  "Valider le code": "Validate code",
  "Commencer la simulation": "Start simulation",
  "Retour": "Back",
  "Accéder à l'espace professeur": "Access teacher dashboard",
  "Mes sessions": "My sessions",
  "Créer une session": "Create a session",
  "Clôturer la session": "Close session",
  "Aucune session active.": "No active sessions.",
  "Compte Virtuel": "Virtual account",
  "Valeur Totale": "Total value",
  "Solde Disponible": "Available balance",
  "Gains / Pertes": "Gains / Losses",
  "Évolution du portefeuille": "Portfolio performance",
  "Répartition des actifs": "Asset allocation",
  "1S": "1W",
  "1A": "1Y",
  "Exporter en Excel": "Export to Excel",
  "Exporter en PDF": "Export to PDF",
  "Mes Actions": "My stocks",
  "Action": "Stock",
  "Symbole": "Symbol",
  "Quantité": "Quantity",
  "Prix d'Achat Moyen": "Average purchase price",
  "Prix Actuel": "Current price",
  "Gain / Perte": "Gain / Loss",
  "Historique des Opérations": "Transaction history",
  "Prix unitaire": "Unit price",
  "Montant Total": "Total amount",
  "Commentaire / Justification": "Comment / Justification",
  "Achat": "Buy",
  "Vente": "Sell",
  "Journal de Trading": "Trading journal",
  "Raisonnement des investissements": "Investment reasoning",
  "Aucune position active.": "No active positions.",
  "Aucune opération.": "No transactions.",
  "Aucune note pour le moment.": "No notes yet.",
  "Connecte-toi pour voir ton portefeuille.": "Log in to see your portfolio.",
  "Chargement...": "Loading...",
  "Impossible de charger le portefeuille.": "Unable to load the portfolio.",
  "Erreur de chargement.": "Loading error.",
  "Aller à": "Go to",
  "1J": "1D",
  "7J": "7D",
  "1J:": "1D:",
  "7J:": "7D:",
  "1 Jour:": "1 Day:",
  "1 Mois:": "1 Month:",
  "Cap. Boursière": "Market cap",
  "Résultat Net": "Net income",
  "Dividendes": "Dividends",
  "Évol. Dividendes": "Dividend growth",
  "Ratio Actifs/Cap": "Assets/Cap ratio",
  "Cotation": "Quotation",
  "Variation 1 jour": "1-day change",
  "Variation 7 jours": "7-day change",
  "Variation 1 mois": "1-month change",
  "Variation 6 mois": "6-month change",
  "Paire de devises": "Currency pair",
  "Indice boursier": "Stock index",
  "Actualités & Marchés": "News & Markets",
  "Toute l'information financière en temps réel": "All financial news in real time",
  "Catégorie": "Category",
  "Tout": "All",
  "Bourse & Marchés": "Stocks & Markets",
  "Économie": "Economy",
  "Finance d'entreprise": "Corporate finance",
  "Secteurs": "Sectors",
  "Tous les secteurs": "All sectors",
  "Technologie": "Technology",
  "Énergie": "Energy",
  "Luxe & Consommation": "Luxury & Consumer goods",
  "Banque & Assurance": "Banking & Insurance",
  "Zones Géographiques": "Geographic areas",
  "Monde entier": "Worldwide",
  "États-Unis": "United States",
  "Asie": "Asia",
  "Rechercher un article...": "Search an article...",
  "Analyse et chargement des flux en cours...": "Analyzing and loading feeds...",
  "Aucun article ne correspond à vos critères.": "No article matches your criteria.",
  "Impossible de charger les actualités.": "Unable to load the news.",
  "Lire l'article": "Read the article",
  "Mentions légales": "Legal Notice",
  "Mentions Légales": "Legal Notice",
  "Conditions générales d'utilisation": "Terms of Use",
  "Politique de confidentialité": "Privacy Policy",
  "Informations juridiques et réglementaires": "Legal and regulatory information",
  "Documents officiels relatifs au projet de SAE sur une simulation boursière": "Official documents about the SAE project on a stock market simulation",
  "Dernière mise-à-jour des mentions légales : 16/11/2026": "Last update of the legal notice: 16/11/2026",
  "Avertissement financier": "Financial disclaimer",
  "Ce site internet est un simulateur boursier à vocation exclusivement éducative et ludique. Toutes les transactions, portefeuilles, capitaux, gains ou pertes affichés sur ce site sont strictement fictifs. Les données, analyses ou graphiques financiers présentés ne constituent en aucun cas des conseils en investissement, des recommandations ou des incitations financières à investir sur de vrais marchés. Les éditeurs du site déclinent toute responsabilité en cas de pertes financières réelles subies par l'utilisateur en dehors de cette simulation.": "This website is a stock market simulator for educational and entertainment purposes only. All transactions, portfolios, capital, gains or losses shown on this site are strictly fictional. The financial data, analyses or charts presented are in no way investment advice, recommendations or financial incentives to invest in real markets. The site publishers accept no responsibility for any real financial losses suffered by the user outside this simulation.",
  "Date de mise en vigueur :": "Effective date:",
  "2 Octobre 2026": "October 2, 2026",
  "Édition du site": "Site publisher",
  "Étudiante BUT2 Informatique": "2nd-year BUT Computer Science student",
  "Étudiant BUT2 Informatique": "2nd-year BUT Computer Science student",
  "Établissement :": "Institution:",
  "site de Bourg-en-Bresse": "Bourg-en-Bresse campus",
  "Adresse de l'IUT :": "IUT address:",
  "Tuteur du projet :": "Project tutor:",
  "Contact de l'enseignant.e :": "Teacher's contact:",
  "Hébergement de la plateforme": "Platform hosting",
  "Hébergeur :": "Host:",
  "https://iutbg-gitlab.iutbourg.univ-lyon1.fr/ (Serveur de l'IUT)": "https://iutbg-gitlab.iutbourg.univ-lyon1.fr/ (IUT server)",
  "Siège Social :": "Registered office:",
  "Nature Pédagogique du service": "Educational nature of the service",
  "Ce site internet est réalisé dans un but strictement pédagogique et universitaire dans le cadre d'une SAE (Situation d'Apprentissage et d'Évaluation) en BUT Informatique.": "This website is built for strictly educational and academic purposes as part of a SAE (Learning and Assessment Situation) in the BUT Computer Science program.",
  "Il ne s'agit pas d'un service commercial ou professionnel.": "It is not a commercial or professional service.",
  "Aucun produit ou service réel n'est vendu sur cette plateforme.": "No real product or service is sold on this platform.",
  "Conditions Générales d'Utilisation (CGU)": "Terms of Use",
  "Article 1 : Objet": "Article 1: Purpose",
  "Les présentes CGU ont pour objet de définir les modalités d'accès et d'utilisation du simulateur boursier.": "These Terms of Use define how the stock market simulator can be accessed and used.",
  "Article 2 : Utilisation du service et compte": "Article 2: Use of the service and account",
  "L'accès à l'application est entièrement gratuit. Pour participer à la simulation, l'utilisateur doit s'identifier en renseignant un pseudonyme et un code fourni par l'enseignant.e.": "Access to the application is completely free. To take part in the simulation, users must identify themselves with a nickname and a code provided by the teacher.",
  "Article 3 : Valeur des actifs et des cours financiers": "Article 3: Value of assets and financial prices",
  "L'argent utilisé au sein du simulateur n'a aucune valeur financière dans le monde réel. Aucun gain ou solde ne peut être converti, valorisé ou retiré. Les cours de bourse utilisés proviennent d'une fusion entre base simulée, et données de": "The money used in the simulator has no financial value in the real world. No gain or balance can be converted, valued or withdrawn. The stock prices used come from a mix of simulated data and data from",
  ", et peuvent comporter des erreurs, latences ou décalages techniques. Ils ne doivent en aucun cas servir d'appui pour du trading réel.": ", and may contain errors, delays or technical gaps. They must never be used as a basis for real trading.",
  "Article 4 : Responsabilité technique": "Article 4: Technical responsibility",
  "S'agissant d'un travail étudiant en cours de développement, le site est fourni \"en l'état\". Les créateurs ne garantissent pas la stabilité de la plateforme, la sauvegarde permanente des portefeuilles de simulation ou l'absence de bugs. Le site peut être réinitialisé, modifié ou fermé définitivement sans préavis.": "As this is a student project under development, the site is provided \"as is\". The creators do not guarantee the stability of the platform, the permanent saving of simulation portfolios or the absence of bugs. The site may be reset, modified or permanently closed without notice.",
  "Politique de Confidentialité (RGPD)": "Privacy Policy (GDPR)",
  "Article 1 : Données personnelles collectées": "Article 1: Personal data collected",
  "Dans le cadre de l'utilisation de l'application, les données suivantes peuvent être collectées : Identifiant, nom, prénom, données de jeu (historique des ordres d'achat/vente fictifs, historique de la valeur du portefeuille virtuel).": "When using the application, the following data may be collected: username, last name, first name, game data (history of fictional buy/sell orders, history of the virtual portfolio value).",
  "Article 2 : Finalité des traitements": "Article 2: Purpose of processing",
  "Le traitement de ces données est strictement nécessaire pour assurer le fonctionnement technique du simulateur (reconnexion au portefeuille virtuel) et permettre l'évaluation académique du projet par le corps enseignant du BUT Informatique. Aucune donnée collectée n'est partagée, vendue ou transmise à des tiers.": "Processing this data is strictly necessary to ensure the technical operation of the simulator (reconnecting to the virtual portfolio) and to allow the academic assessment of the project by the BUT Computer Science teaching staff. No collected data is shared, sold or passed on to third parties.",
  "Article 3 : Conservation et Suppression": "Article 3: Retention and deletion",
  "Les données sont conservées comme le souhaite l'enseignant.e utilisant l'outil. Si il/elle souhaite les conserver ou les supprimer, tel est son choix.": "The data is kept as the teacher using the tool wishes. Whether to keep or delete it is their choice.",
  "Article 4 : Cookies techniques": "Article 4: Technical cookies",
  "Le site utilise uniquement des cookies de session strictement nécessaires au maintien de la connexion de l'utilisateur. Aucun cookie de pistage publicitaire n'est déposé.": "The site only uses session cookies that are strictly necessary to keep the user logged in. No advertising tracking cookies are used.",
  "Article 5 : Vos Droits": "Article 5: Your rights",
  "Conformément aux réglementations sur la protection des données (RGPD), tout utilisateur dispose d'un droit d'accès, de modification ou de suppression de ses informations en contactant l'enseignant.e à l'adresse :": "In accordance with data protection regulations (GDPR), every user has the right to access, modify or delete their information by contacting the teacher at:"
};

const dicoLower = Object.fromEntries(
  Object.entries(dico).map(([k, v]) => [k.toLowerCase(), v])
);

const debuts = {
  "Acheter ": "Buy ",
  "Vendre ": "Sell ",
  "Trader ": "Trade ",
  "Publié le ": "Published on "
};

function normaliserLangue(val) {
  if (!val) return "fr";
  const v = String(val).trim().toLowerCase();
  if (v === "en" || v.startsWith("en-") || v === "anglais" || v === "english") return "en";
  return "fr";
}

function trouverTraduction(fr) {
  let en = dico[fr] || dicoLower[fr.toLowerCase()];
  if (!en) {
    for (const debut in debuts) {
      if (fr.startsWith(debut)) {
        en = debuts[debut] + fr.slice(debut.length);
        break;
      }
    }
  }
  return en;
}

function traduirePage(langue) {
  if (!document.body) return;
  const lang = normaliserLangue(langue);

  const parcours = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        const tag = node.parentElement?.tagName;
        if (tag === "SCRIPT" || tag === "STYLE") return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    }
  );

  let noeud;
  while ((noeud = parcours.nextNode())) {
    if (noeud.original === undefined) noeud.original = noeud.nodeValue;

    const fr = noeud.original.replace(/\s+/g, " ").trim();
    if (fr === "") continue;

    const en = trouverTraduction(fr);
    if (en) {
      const avant = noeud.original.match(/^\s*/)[0];
      const apres = noeud.original.match(/\s*$/)[0];
      noeud.nodeValue = lang === "en" ? avant + en + apres : noeud.original;
    }
  }

  document.querySelectorAll("[placeholder]").forEach(el => {
    if (el.dataset.origPlaceholder === undefined) el.dataset.origPlaceholder = el.placeholder;
    const en = trouverTraduction(el.dataset.origPlaceholder.trim());
    if (en) el.placeholder = lang === "en" ? en : el.dataset.origPlaceholder;
  });

  document.querySelectorAll("[title]").forEach(el => {
    if (el.dataset.origTitle === undefined) el.dataset.origTitle = el.title;
    const en = trouverTraduction(el.dataset.origTitle.trim());
    if (en) el.title = lang === "en" ? en : el.dataset.origTitle;
  });
}

function lireReglages() {
  return {
    theme: localStorage.getItem("theme") || "sombre",
    langue: normaliserLangue(localStorage.getItem("langue")),
    taille: localStorage.getItem("taille") || "normal",
    contraste: localStorage.getItem("contraste") === "oui"
  };
}

function appliquerReglages() {
  const r = lireReglages();
  const html = document.documentElement;

  html.classList.toggle("clair", r.theme === "clair");
  html.classList.toggle("contraste", r.contraste);
  html.classList.remove("grand", "tresgrand");
  if (r.taille !== "normal") {
    html.classList.add(r.taille);
  }

  html.lang = r.langue;
  html.classList.add("pret");
  traduirePage(r.langue);
  if (typeof initTradingViewCalendar === "function") initTradingViewCalendar();
}

function initParametresUI() {
  appliquerReglages();

  const selectTheme = document.getElementById("theme");
  const selectLangue = document.getElementById("langue");
  const selectTaille = document.getElementById("taille");
  const caseContraste = document.getElementById("contraste");
  const r = lireReglages();

  if (selectTheme) {
    selectTheme.value = r.theme;
    selectTheme.addEventListener("change", function () {
      localStorage.setItem("theme", selectTheme.value);
      appliquerReglages();
    });
  }

  if (selectLangue) {
    const optionCible = Array.from(selectLangue.options).find(
      opt => normaliserLangue(opt.value) === r.langue || normaliserLangue(opt.textContent) === r.langue
    );
    if (optionCible) selectLangue.value = optionCible.value;

    selectLangue.addEventListener("change", function () {
      const nouvelleLangue = normaliserLangue(selectLangue.value);
      localStorage.setItem("langue", nouvelleLangue);
      appliquerReglages();
    });
  }

  if (selectTaille) {
    selectTaille.value = r.taille;
    selectTaille.addEventListener("change", function () {
      localStorage.setItem("taille", selectTaille.value);
      appliquerReglages();
    });
  }

  if (caseContraste) {
    caseContraste.checked = r.contraste;
    caseContraste.addEventListener("change", function () {
      localStorage.setItem("contraste", caseContraste.checked ? "oui" : "non");
      appliquerReglages();
    });
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initParametresUI);
} else {
  initParametresUI();
}