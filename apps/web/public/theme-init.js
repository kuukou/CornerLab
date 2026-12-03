// Aplica o tema antes da primeira pintura (arquivo externo para manter a CSP sem 'unsafe-inline').
(function () {
  var theme = "dark";
  try {
    var saved = localStorage.getItem("cornerlab:theme");
    // Escuro é o padrão da marca; o claro vale só quando a pessoa escolhe no botão do topo.
    if (saved === "light" || saved === "dark") theme = saved;
  } catch (e) {
    /* armazenamento indisponível: segue o padrão */
  }
  document.documentElement.dataset.theme = theme;
})();
