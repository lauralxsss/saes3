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
