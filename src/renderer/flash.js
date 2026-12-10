'use strict';

const veil = document.getElementById('veil');
window.flashAPI.onGo(() => {
  veil.classList.remove('go');
  void veil.offsetWidth; // restart the animation
  veil.classList.add('go');
});
veil.addEventListener('animationend', () => window.flashAPI.done());
