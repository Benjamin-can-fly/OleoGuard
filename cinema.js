// The GitHub Pages build uses relative URLs. The Workers build substitutes
// the media host in data-file. Keep both rendition paths on that same host.
(() => {
  'use strict';
  const requested = new URLSearchParams(location.search).get('quality');
  const network = navigator.connection;
  const economy = network?.saveData || /^(slow-)?2g$/.test(network?.effectiveType);
  const compact = matchMedia('(max-width: 760px)').matches && screen.width * devicePixelRatio <= 1920;
  const preferHD = requested === 'hd' || (requested !== '4k' && (economy || compact));
  for (const film of document.querySelectorAll('video[data-file]')) {
    const master = new URL(film.dataset.file,document.baseURI);
    const hd = new URL('../standard/' + master.pathname.split('/').pop(),master);
    const useHD = () => {
      film.dataset.file = hd.href;
      film.dataset.quality = 'standard';
    };
    film.dataset.quality = '4k';
    if (preferHD) useHD();
    // Only replay if this particular element was running. Don't start a
    // skipped opening or a film that has been paused by chapter navigation.
    let playing = false;
    film.addEventListener('play', () => {playing = true});
    film.addEventListener('pause', () => {if (!film.error) playing = false});
    film.addEventListener('error', e => {
      if (film.dataset.quality !== '4k' || !film.hasAttribute('src') || !film.error) return;
      e.stopImmediatePropagation();
      const position = film.currentTime;
      const resume = playing || !film.paused;
      useHD();
      film.src = film.dataset.file;
      // A paused formation has preload="none". Explicitly open its track
      // so the time slider and direct chapter jumps still work.
      film.load();
      if (position > 0) film.currentTime = position;
      if (resume) film.play()?.catch(() => {});
    });
  }
})();
