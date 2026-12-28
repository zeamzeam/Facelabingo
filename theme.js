// Se carga antes que la página para que no haya un destello del tema contrario.
(() => {
  const oscuro = matchMedia('(prefers-color-scheme: dark)');
  let tema = 'auto';
  const pintar = () => {
    document.documentElement.dataset.theme = tema === 'oscuro' || (tema === 'auto' && oscuro.matches) ? 'dark' : 'light';
  };
  window.ponerTema = (t) => { tema = t; pintar(); };
  try { tema = JSON.parse(localStorage.getItem('facelabingo.datos')).ajustes.tema; } catch { /* primera vez */ }
  oscuro.addEventListener('change', pintar);
  pintar();
})();
