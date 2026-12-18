/* SMART EDU CLASS - tombol backsound Thunder */
(() => {
  const initMusic = () => {
    const button = document.getElementById('ramadanMusicToggle');
    if (!button || button.dataset.ready === '1') return;
    button.dataset.ready = '1';

    const audio = new Audio('assets/Thunder.mp3');
    audio.loop = true;
    audio.volume = 0.28;
    button.addEventListener('click', async () => {
      if (audio.paused) {
        try {
          await audio.play();
          button.textContent = '♫ Musik: ON';
          button.setAttribute('aria-pressed', 'true');
          button.title = 'Matikan backsound';
        } catch (error) {
          console.error('Backsound tidak dapat diputar:', error);
          button.textContent = '♫ Musik';
          button.title = 'Audio belum tersedia. Pastikan assets/Thunder.mp3 sudah diunggah.';
          alert('Audio belum dapat diputar. Pastikan file assets/Thunder.mp3 sudah ada di website.');
        }
      } else {
        audio.pause();
        button.textContent = '♫ Musik';
        button.setAttribute('aria-pressed', 'false');
        button.title = 'Putar backsound';
      }
    });
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMusic, { once: true });
  } else {
    initMusic();
  }
})();
