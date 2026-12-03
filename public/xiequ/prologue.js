'use strict';

function createGardenPrologue(world) {
  const element = id => document.getElementById(id);
  const root = element('prologue');
  const art = element('scroll-art');
  const button = element('enter-garden');
  const status = element('scroll-status');
  const ui = element('garden-ui');
  const view = element('garden-view');
  const stills = element('fallback-view');
  const overhead = element('garden-overlook');
  const film = element('garden-flight');
  const gate = element('garden-gate');
  const stillTools = element('fallback-tools');
  const stillReplay = element('replay-fallback');
  const bridge = element('bridge-label');
  const rail = window.gardenApproach;
  const aspect = rail?.aspect ?? 1.5;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const unfoldDuration = 2650;
  const dissolveDuration = 2900;
  const viewPause = 1550;
  const expansionDuration = 880;
  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  };

  let phase = 'waiting';
  let useFilm = false;
  let needsFrame = true;
  let pictureReady = false;
  let sceneReady = false;
  let stillReady = false;
  let stillFailed = false;
  let enterRequested = false;
  let modelTimer;
  let entryTimer;
  let artworkTimer;
  let mediaTimer;
  let elapsed = 0;
  let previous = 0;
  let movement = 0;
  let expansion = 0;
  let animation = 0;
  let filmPlayed = false;

  if (rail) {
    const [bridgeX,bridgeY] = rail.bridgePosition();
    bridge.style.left = bridgeX + '%';
    bridge.style.top = bridgeY + '%';
  }

  function placeFrame(progress) {
    const width = document.documentElement.clientWidth;
    const height = window.innerHeight;
    const shelf = height < 490 ? .56 : .68;
    const folioWidth = Math.min(width * (width < 620 ? .91 : .87), height * shelf * aspect, 1370);
    const folioHeight = folioWidth / aspect;
    document.body.style.setProperty('--view-width', Math.round(folioWidth + (width - folioWidth) * progress) + 'px');
    document.body.style.setProperty('--view-height', Math.round(folioHeight + (height - folioHeight) * progress) + 'px');
    document.body.style.setProperty('--view-center', (51 - progress) + '%');
  }

  function setPhase(value) {
    phase = value;
    document.body.dataset.entry = value;
    root.dataset.phase = value;
    view.setAttribute('aria-hidden', String(['waiting','unfolding','painting','failed'].includes(value)));
    elapsed = 0;
    button.disabled = value !== 'painting' && value !== 'failed';
    bridge.hidden = value !== 'overlook' || !rail;
  }

  function reveal(open, dissolve = 0) {
    root.style.setProperty('--unrolled-left', (99 * (1 - ease(open))) + '%');
    root.style.setProperty('--ink-opacity', 1 - ease(dissolve));
    root.style.setProperty('--roller-opacity', 1 - ease(dissolve * 1.65));
  }

  function startIfReady() {
    if (phase !== 'waiting' || !pictureReady) return;
    status.textContent = '';
    if (reduced.matches) {
      reveal(1);
      setPhase('painting');
      return;
    }
    previous = 0;
    setPhase('unfolding');
    animation = requestAnimationFrame(tick);
  }

  function finish() {
    expansion = 1;
    placeFrame(1);
    setPhase('live');
    root.hidden = true;
    previous = 0;
    if (useFilm) {
      stillTools.hidden = false;
      stillReplay.focus({preventScroll: true});
      return;
    }
    ui.inert = false;
    world.focus({preventScroll: true});
  }

  function land() {
    if (phase !== 'flyover' && phase !== 'overlook' && phase !== 'painting') return;
    movement = 1;
    if (useFilm) {
      clearTimeout(mediaTimer);
      film.pause();
      filmPlayed = false;
      stills.dataset.shot = 'gate';
    }
    if (reduced.matches) {
      finish();
      return;
    }
    setPhase('landing');
    if (useFilm) {
      previous = 0;
      animation = requestAnimationFrame(tick);
    }
  }

  function fly() {
    setPhase('flyover');
    if (!useFilm) return;
    gate.loading = 'eager';
    stills.dataset.shot = 'flight';
    playFilm();
  }

  function watchFilm() {
    clearTimeout(mediaTimer);
    if (useFilm && phase === 'flyover' && document.visibilityState === 'visible') {
      mediaTimer = setTimeout(land, 5000);
    }
  }

  function playFilm() {
    watchFilm();
    film.play().then(() => {
      if (phase === 'flyover') filmPlayed = true;
    }).catch(land);
  }

  function tick(now) {
    if (previous && document.visibilityState === 'visible') elapsed += now - previous;
    previous = now;
    switch (phase) {
      case 'unfolding':
        reveal(elapsed / unfoldDuration);
        if (elapsed >= unfoldDuration) {
          setPhase('painting');
          previous = 0;
          return;
        }
        break;
      case 'dissolve':
        reveal(1, elapsed / dissolveDuration);
        if (elapsed >= dissolveDuration) setPhase('overlook');
        break;
      case 'overlook':
        if (elapsed >= viewPause) {
          fly();
          if (useFilm) return;
        }
        break;
      case 'flyover':
        movement = clamp(elapsed / rail.duration);
        if (movement === 1) land();
        break;
      case 'landing':
        expansion = ease(elapsed / expansionDuration);
        placeFrame(expansion);
        if (expansion === 1) {
          finish();
          return;
        }
        break;
    }
    animation = requestAnimationFrame(tick);
  }

  function fail(message) {
    cancelAnimationFrame(animation);
    clearTimeout(artworkTimer);
    clearEntryWait();
    needsFrame = false;
    reveal(1);
    setPhase('failed');
    status.textContent = message;
    button.textContent = '重新载入';
  }

  function clearEntryWait() {
    enterRequested = false;
    clearTimeout(modelTimer);
    clearTimeout(entryTimer);
  }

  function enterIfReady() {
    if (phase !== 'painting' || !enterRequested || !sceneReady) return;
    clearEntryWait();
    status.textContent = '';
    if (reduced.matches) {
      if (useFilm) gate.loading = 'eager';
      land();
      return;
    }
    previous = 0;
    setPhase('dissolve');
    animation = requestAnimationFrame(tick);
  }

  button.addEventListener('click', () => {
    if (phase === 'failed') {
      location.reload();
      return;
    }
    if (phase !== 'painting' || enterRequested) return;
    enterRequested = true;
    if (!sceneReady) {
      if (useFilm && stillFailed) {
        fail('园景暂未载入，请重新载入。');
        return;
      }
      button.disabled = true;
      status.textContent = '正在准备园景…';
      if (!useFilm) modelTimer = setTimeout(() => controller.useStill(), 3000);
      entryTimer = setTimeout(() => fail('园景载入超时，请重新载入。'), 10000);
    }
    enterIfReady();
  });

  document.addEventListener('visibilitychange', () => {
    previous = 0;
    if (useFilm && phase === 'flyover') {
      if (document.visibilityState === 'hidden') {
        clearTimeout(mediaTimer);
        if (filmPlayed) film.pause();
      } else playFilm();
    }
  });
  window.addEventListener('resize', () => {
    placeFrame(expansion);
    if (!useFilm) needsFrame = true;
  });
  const paintingLoaded = () => {
    clearTimeout(artworkTimer);
    pictureReady = true;
    startIfReady();
  };
  art.addEventListener('load', paintingLoaded);
  art.addEventListener('error', () => fail('寻趣图暂未载入，请重新载入。'));
  overhead.addEventListener('load', () => {
    stillReady = true;
    stillFailed = false;
    if (useFilm) {
      sceneReady = true;
      enterIfReady();
    }
  });
  overhead.addEventListener('error', () => {
    stillFailed = true;
    if (useFilm && enterRequested) fail('园景暂未载入，请重新载入。');
  });
  gate.addEventListener('load', () => { stills.dataset.gateReady = ''; });
  if (gate.complete && gate.naturalWidth) stills.dataset.gateReady = '';
  film.addEventListener('playing', () => clearTimeout(mediaTimer));
  film.addEventListener('waiting', watchFilm);
  film.addEventListener('stalled', watchFilm);
  film.addEventListener('timeupdate', () => { if (!film.paused) watchFilm(); });
  film.addEventListener('ended', land);
  film.addEventListener('error', () => {
    if (useFilm && phase === 'flyover') land();
  });

  const controller = {
    get active() { return phase !== 'live'; },
    get fallback() { return useFilm; },
    get needsFrame() { return needsFrame; },
    get moving() { return phase === 'flyover' || phase === 'landing'; },
    get progress() { return movement; },
    get expansion() { return expansion; },
    invalidate() { if (!useFilm) needsFrame = true; },
    frameReady() {
      if (useFilm) return;
      needsFrame = false;
      sceneReady = true;
      enterIfReady();
    },
    replay() {
      cancelAnimationFrame(animation);
      clearTimeout(mediaTimer);
      clearEntryWait();
      if (useFilm) {
        film.pause();
        if (film.readyState) film.currentTime = 0;
        stills.dataset.shot = 'wide';
      }
      filmPlayed = false;
      sceneReady = useFilm && stillReady;
      needsFrame = !useFilm;
      movement = 0;
      expansion = 0;
      root.hidden = false;
      ui.inert = true;
      stillTools.hidden = true;
      placeFrame(0);
      reveal(0);
      setPhase('waiting');
      startIfReady();
    },
    useStill() {
      if (useFilm) return;
      useFilm = true;
      clearTimeout(modelTimer);
      needsFrame = false;
      sceneReady = stillReady;
      world.hidden = true;
      stills.hidden = false;
      film.preload = 'metadata';
      if (phase === 'live' || phase === 'landing' || phase === 'flyover') {
        if (document.pointerLockElement === world) document.exitPointerLock();
        ui.inert = true;
        gate.loading = 'eager';
        stills.dataset.shot = 'gate';
        if (phase === 'flyover') land();
        else if (phase === 'live') finish();
        return;
      }
      if (stillFailed && enterRequested) fail('园景暂未载入，请重新载入。');
      else enterIfReady();
    },
  };
  stillReplay.addEventListener('click', () => controller.replay());
  world.addEventListener('webglcontextlost', () => controller.useStill());
  setPhase('waiting');
  placeFrame(0);
  artworkTimer = setTimeout(() => fail('寻趣图载入超时，请重新载入。'), 12000);
  if (art.complete) {
    if (art.naturalWidth) paintingLoaded();
    else fail('寻趣图暂未载入，请重新载入。');
  }
  stillReady = overhead.complete && overhead.naturalWidth > 0;
  stillFailed = overhead.complete && !stillReady;
  overhead.loading = 'eager';
  return controller;
}

window.gardenPrologue = createGardenPrologue(document.getElementById('garden-canvas'));

function loadGardenScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

function loadGardenTrees() {
  const parts = Array.from({ length: 6 }, (_, index) => loadGardenScript('./tree-mesh-' + index + '.js'));
  return Promise.all(parts).then(() => loadGardenScript('./tree-meshes.js?v=2'));
}

if (window.gardenApproach && window.gardenPlan) {
  Promise.all([loadGardenScript('./three.min.js'), loadGardenScript('./daylight.js'), loadGardenTrees(), loadGardenScript('./hanyuan.js?v=12')])
    .then(() => window.gardenPrologue.fallback ? undefined : loadGardenScript('./garden.js?v=14'))
    .catch(() => window.gardenPrologue.useStill());
} else {
  window.gardenPrologue.useStill();
}
