// Dev page: every state side by side, for checking the art.
//   ?t=0.5     freeze every animation at that fraction of its duration
//   ?icon=256  one pet, centered, transparent background (for app icons)
(function () {
  const params = new URLSearchParams(location.search);
  const STATES = ['pause', 'walk', 'hover', 'wave', 'jump', 'spin', 'think', 'gotIt', 'camera',
    'happy', 'dizzy', 'held', 'falling', 'landing', 'sleep'];

  function makeStage(state, { size = 96, facing = 'left' } = {}) {
    const stage = document.createElement('div');
    stage.className = 'stage';
    stage.dataset.state = state;
    stage.dataset.facing = facing;
    stage.style.setProperty('--size', size + 'px');
    stage.innerHTML = window.ChikoSprite.markup;
    return stage;
  }

  const icon = Number(params.get('icon'));
  if (icon) {
    document.body.className = 'icon';
    const stage = makeStage('pause', { size: Math.round(icon / 1.28) });
    stage.classList.add('icon');
    stage.style.width = stage.style.height = icon + 'px';
    stage.querySelector('.shadow').remove();
    document.body.appendChild(stage);
  } else {
    document.body.className = 'gallery';
    const grid = document.createElement('div');
    grid.className = 'grid';
    const cells = STATES.map((s) => [s, makeStage(s)]);
    cells.push(['walk (facing right)', makeStage('walk', { facing: 'right' })]);
    cells.push(['small 64', makeStage('pause', { size: 64 })]);
    cells.push(['medium 96', makeStage('pause', { size: 96 })]);
    cells.push(['large 128', makeStage('pause', { size: 128 })]);
    const page = Number(params.get('page')) || 0;
    const shown = page ? cells.slice((page - 1) * 10, page * 10) : cells;
    for (const [label, stage] of shown) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      const text = document.createElement('div');
      text.className = 'label';
      text.textContent = label;
      cell.append(stage, text);
      grid.appendChild(cell);
    }
    document.body.appendChild(grid);
  }

  const t = params.get('t');
  window.chikoFreeze = function () {
    const frac = t === null ? 0 : Number(t);
    for (const a of document.getAnimations()) {
      const timing = a.effect.getComputedTiming();
      a.pause();
      a.currentTime = (timing.delay || 0) + frac * timing.duration;
    }
    return document.getAnimations().length;
  };
})();
