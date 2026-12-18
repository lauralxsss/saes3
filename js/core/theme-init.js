(function initThemeAvantRendu() {
  const html = document.documentElement;
  if (localStorage.getItem("theme") === "clair") html.classList.add("clair");
  if (localStorage.getItem("contraste") === "oui") html.classList.add("contraste");
  const taille = localStorage.getItem("taille");
  if (taille && taille !== "normal") html.classList.add(taille);
  html.lang = localStorage.getItem("langue") || "fr";
  html.classList.add("pret");
})();
