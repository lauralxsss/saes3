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
