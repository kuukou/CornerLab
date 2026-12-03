// Aplica o tema antes da primeira pintura (arquivo externo para manter a CSP sem 'unsafe-inline').
(function () {
  var theme = "dark";
  try {
    var saved = localStorage.getItem("cornerlab:theme");
    if (saved === "light" || saved === "dark") theme = saved;
    else if (window.matchMedia("(prefers-color-scheme: light)").matches) theme = "light";
  } catch (e) {
    /* armazenamento indisponível: segue o padrão */
  }
  document.documentElement.dataset.theme = theme;
})();
