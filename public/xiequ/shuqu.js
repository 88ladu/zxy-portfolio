'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const dialog = $('shuqu');
  const scene = dialog.querySelector('.sq-scene');
  const lens = $('sq-hunt');
  const paper = $('sq-paper');
  const context = paper.getContext('2d');
  const pins = $('sq-pins');
  const tray = $('sq-tray');
  const sockets = $('sq-sockets');
  const next = $('sq-next');
  const message = $('sq-message');
  const hint = $('sq-hint');
  const storageKey = 'xiequ-shuqu-v1';
  const touch = matchMedia('(pointer: coarse)');
  const inscription = [
    { id: 'title', glyph: '墨妙軒', text: '御刻墨妙軒法帖第一冊', slot: '卷首题签', clue: '前有「御刻」，后接「法帖」。', mark: '甲', place: '临窗石槛', x: 20, y: 65 },
    { id: 'imperial', glyph: '夏御題', text: '甲戌夏御題', slot: '乾隆御题', clue: '落款起于干支「甲戌」，接着记时与署款。', mark: '乙', place: '案几边缘', x: 52, y: 64 },
    { id: 'colophon', glyph: '勒石', text: '鉤摹勒石為三希堂帖', slot: '卷末群臣跋', clue: '前接「鉤摹」，说的是将墨迹刻在石上。', mark: '丙', place: '右侧木架', x: 83, y: 67 },
  ];
  const stones = [inscription[2], inscription[0], inscription[1]];
  const parts = Object.fromEntries(inscription.map(stone => [stone.id, stone]));
  const panels = { intro: $('sq-intro'), hunt: lens, match: $('sq-wall'), rub: $('sq-rubbing'), album: $('sq-album-view') };

  function restore() {
    const initial = { started: false, found: [], placed: [], prints: [], last: null };
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey)) || {};
      const valid = list => Array.isArray(list) ? [...new Set(list.filter(id => Object.hasOwn(parts, id)))] : [];
      const found = valid(saved.found);
      const placed = found.length === stones.length ? valid(saved.placed) : [];
      const prints = valid(saved.prints).filter(id => placed.includes(id));
      return { started: Boolean(saved.started), found, placed, prints, last: prints.includes(saved.last) ? saved.last : prints[0] ?? null };
    } catch {
      return initial;
    }
  }

  const progress = restore();
  const found = new Set(progress.found);
  const placed = new Set(progress.placed);
  const prints = new Set(progress.prints);
  let lastPrint = progress.last;
  let started = progress.started;
  let phase = 'intro';
  let selected = null;
  let hintCursor = 0;
  let opener = null;
  let fresh = null;
  let bad = null;
  let available = true;
  const cols = 12;
  const rows = 8;
  const ink = new Set();
  const dabOrder = Array.from({ length: cols * rows }, (_, i) => i)
    .sort((a, b) => cellOrder(a) - cellOrder(b));
  let rubbingId = null;
  let inkLayer = null;
  let brush = null;

  function cellOrder(i) {
    const x = i % cols;
    const y = Math.floor(i / cols);
    return (x - 5.5) ** 2 + (y - 3.5) ** 2;
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        started, found: [...found], placed: [...placed], prints: [...prints], last: lastPrint,
      }));
    } catch {
      available = false;
    }
  }

  function speak(text) {
    message.textContent = text;
  }

  function el(tag, className, text = '') {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }

  function setLens(x, y) {
    const width = lens.clientWidth || 1;
    const height = lens.clientHeight || 1;
    const radius = Math.max(43, Math.min(100, width * .12));
    scene.style.setProperty('--sq-x', x + '%');
    scene.style.setProperty('--sq-y', y + '%');
    scene.style.setProperty('--sq-radius', radius + 'px');
    for (const pin of pins.children) {
      const stone = parts[pin.dataset.id];
      pin.toggleAttribute('data-lit', Math.hypot((stone.x - x) * width / 100, (stone.y - y) * height / 100) <= radius);
    }
  }

  function collect(id) {
    if (phase !== 'hunt' || found.has(id)) return;
    found.add(id);
    save();
    render();
    speak(`拾得「${parts[id].glyph}」。${found.size === stones.length ? '三块残石已齐，可以前往旧壁。' : '残石已收入石匣。'}`);
    if (found.size === stones.length) next.focus({ preventScroll: true });
    else lens.focus({ preventScroll: true });
  }

  for (const stone of stones) {
    const pin = el('button', 'sq-pin');
    pin.type = 'button';
    pin.dataset.id = stone.id;
    pin.style.setProperty('--pin-x', stone.x + '%');
    pin.style.setProperty('--pin-y', stone.y + '%');
    pin.setAttribute('aria-label', '搜寻' + stone.place);
    const icon = el('i', '');
    icon.setAttribute('aria-hidden', 'true');
    pin.append(icon, el('span', '', stone.place));
    pin.addEventListener('focus', () => setLens(stone.x, stone.y));
    pin.addEventListener('click', () => collect(stone.id));
    pins.append(pin);
  }
  lens.tabIndex = -1;
  function aim(event) {
    const rect = lens.getBoundingClientRect();
    const clamp = value => Math.max(0, Math.min(100, value));
    setLens(clamp((event.clientX - rect.left) / rect.width * 100), clamp((event.clientY - rect.top) / rect.height * 100));
  }
  lens.addEventListener('pointermove', aim);
  lens.addEventListener('pointerdown', aim);

  function drawTray() {
    const ordered = phase === 'match' && placed.size === stones.length ? inscription : stones;
    tray.replaceChildren(...ordered.map(stone => {
      if (!found.has(stone.id)) return el('span', 'sq-stone', '空匣');
      const usable = phase === 'match' && placed.size !== stones.length && !placed.has(stone.id);
      const button = el(usable ? 'button' : 'span', 'sq-stone');
      button.append(el('span', 'sq-stone-glyph', stone.glyph));
      if (placed.has(stone.id)) button.append(el('small', '', '已归壁'));
      else if (usable) button.append(el('small', '', '残石 ' + stone.mark));
      if (usable) {
        button.type = 'button';
        button.dataset.id = stone.id;
        button.setAttribute('aria-pressed', String(selected === stone.id));
        button.draggable = true;
        button.addEventListener('click', () => choose(stone.id));
        button.addEventListener('dragstart', event => {
          event.dataTransfer.setData('text/plain', stone.id);
          event.dataTransfer.effectAllowed = 'move';
          choose(stone.id);
        });
      }
      return button;
    }));
    for (const item of tray.children) {
      if (item.textContent === '空匣') item.dataset.empty = '';
    }
  }

  function choose(id) {
    selected = id;
    for (const button of tray.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.id === id));
    speak(`已选「${parts[id].glyph}」。对照旧壁上的线索，选一处石槽。`);
  }

  function checkSlot(target, id) {
    if (phase !== 'match' || placed.has(target) || !found.has(id) || placed.has(id)) {
      if (!selected) speak('先在石匣中选一块残石。');
      return;
    }
    if (id !== target) {
      bad = target;
      const slot = sockets.querySelector(`[data-id="${target}"]`);
      slot.removeAttribute('data-bad');
      void slot.offsetWidth;
      slot.dataset.bad = '';
      speak(`「${parts[id].glyph}」与这个槽的上下文不吻合。再读一读槽上的线索。`);
      return;
    }
    placed.add(id);
    selected = null;
    bad = null;
    fresh = id;
    save();
    render();
    if (placed.size === stones.length) {
      speak('三块石已归壁。旧壁复原，选一块残石便可拓下这段字迹。');
      sockets.firstElementChild.focus({ preventScroll: true });
    } else {
      speak(`「${parts[id].glyph}」嵌入${parts[id].slot}。还差 ${stones.length - placed.size} 块。`);
      tray.querySelector('button')?.focus({ preventScroll: true });
    }
  }

  function drawWall() {
    const complete = placed.size === stones.length;
    $('sq-wall-title').textContent = complete ? '旧壁重现' : '辨字归处';
    $('sq-wall-note').textContent = complete
      ? '墨妙轩壁间曾嵌法帖刻石。三处字迹重现之后，可任选一处，拓下刚才补入的片段。'
      : '读石槽上的上下文。选中一块残石，再点相应石槽归位。';
    sockets.replaceChildren(...inscription.map(stone => {
      const set = placed.has(stone.id);
      const slot = el('button', 'sq-slot');
      slot.type = 'button';
      slot.dataset.id = stone.id;
      slot.toggleAttribute('data-placed', set);
      slot.toggleAttribute('data-bad', bad === stone.id);
      slot.toggleAttribute('data-new', fresh === stone.id);
      if (set && !complete) {
        slot.setAttribute('aria-disabled', 'true');
        slot.tabIndex = -1;
      }
      slot.append(el('strong', '', set ? stone.text : stone.slot),
        el('p', '', complete ? stone.slot + ' · 可拓印' : set ? stone.slot + ' · 已归位' : stone.clue));
      slot.addEventListener('click', () => complete ? beginRubbing(stone.id) : checkSlot(stone.id, selected));
      slot.addEventListener('dragover', event => {
        if (!set && selected) event.preventDefault();
      });
      slot.addEventListener('drop', event => {
        event.preventDefault();
        checkSlot(stone.id, event.dataTransfer.getData('text/plain'));
      });
      return slot;
    }));
    fresh = null;
  }

  function render() {
    scene.dataset.phase = phase;
    for (const [name, panel] of Object.entries(panels)) panel.hidden = phase !== name;
    const complete = placed.size === stones.length;
    const step = phase === 'intro' || phase === 'hunt' ? 0 : phase === 'match' ? (placed.size ? 2 : 1) : 3;
    for (const item of dialog.querySelectorAll('[data-sq-step]')) {
      const index = Number(item.dataset.sqStep);
      if (index === step) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
      item.toggleAttribute('data-done', index < step || phase === 'album');
    }
    for (const pin of pins.children) pin.hidden = found.has(pin.dataset.id);
    $('sq-count').textContent = found.size + ' / ' + stones.length;
    $('sq-album').hidden = !prints.size || phase === 'album';
    $('sq-reset').hidden = phase !== 'album';
    hint.hidden = !((phase === 'hunt' && found.size < stones.length) || (phase === 'match' && !complete));
    next.hidden = !((phase === 'hunt' && found.size === stones.length) || (phase === 'rub' && ink.size >= 69));
    next.textContent = phase === 'rub' ? '收拓入图鉴' : '前往旧壁';
    drawTray();
    if (phase === 'match') drawWall();
  }

  function setPhase(name, text) {
    phase = name;
    render();
    speak(text);
  }

  $('sq-start').addEventListener('click', () => {
    started = true;
    save();
    setPhase('hunt', touch.matches ? '拖动寻石镜，轻触亮处拾石。' : '移动寻石镜，点亮并拾起轩中的三块残石。');
    setLens(46, 43);
    lens.focus({ preventScroll: true });
  });

  hint.addEventListener('click', () => {
    if (phase === 'hunt') {
      const remaining = stones.filter(stone => !found.has(stone.id));
      const stone = remaining[hintCursor++ % remaining.length];
      setLens(stone.x, stone.y);
      speak(`去${stone.place}看看，那里有一点石光。`);
      return;
    }
    const stone = selected ? parts[selected] : stones.find(stone => !placed.has(stone.id));
    speak(`「${stone.glyph}」的线索：${stone.clue}`);
  });

  next.addEventListener('click', () => {
    if (phase === 'rub') {
      if (ink.size < 69) return;
      prints.add(rubbingId);
      lastPrint = rubbingId;
      save();
      showPrint(rubbingId);
      return;
    }
    if (found.size !== stones.length) return;
    setPhase('match', '石匣在下方。先选一块残石，再读石槽上的上下文。');
    tray.querySelector('button')?.focus({ preventScroll: true });
  });

  function texture(ctx, count, seed, colors, left = 0, top = 0, width = 800, height = 520) {
    for (let i = 0; i < count; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const x = (seed >>> 12) / 1048576;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const y = (seed >>> 12) / 1048576;
      ctx.fillStyle = colors[seed % colors.length];
      ctx.fillRect(left + x * width, top + y * height, 1 + (seed % 17) / 9, .75 + (seed % 7) / 7);
    }
  }

  function drawPaper(ctx) {
    ctx.fillStyle = '#dfcfad';
    ctx.fillRect(0, 0, 800, 520);
    texture(ctx, 9700, 191, ['#7d61232e', '#56462513', '#fffbee50']);
    ctx.strokeStyle = '#857356a8';
    ctx.strokeRect(23.5, 23.5, 753, 473);
    ctx.strokeRect(30.5, 30.5, 739, 459);
  }

  const calligraphy = '"STKaiti", "Kaiti SC", KaiTi, "Noto Serif CJK SC", serif';
  function buildInk(stone) {
    const layer = document.createElement('canvas');
    layer.width = 800;
    layer.height = 520;
    const ctx = layer.getContext('2d');
    ctx.save();
    ctx.beginPath();
    [[64,99],[97,82],[737,88],[750,111],[737,392],[719,418],[109,420],[65,397],[55,340]]
      .forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.clip();
    const shade = ctx.createLinearGradient(69, 105, 725, 430);
    shade.addColorStop(0, '#202a24');
    shade.addColorStop(.55, '#2b3328');
    shade.addColorStop(1, '#191e19');
    ctx.fillStyle = shade;
    ctx.fillRect(50, 78, 705, 350);
    texture(ctx, 13000, stone.mark.charCodeAt(0), ['#e2d7b93a', '#10120e70', '#7f795d48'], 55, 81, 698, 340);
    const glyphs = [...stone.text];
    const size = glyphs.length > 8 ? 53 : 69;
    ctx.font = `600 ${size}px ${calligraphy}`;
    ctx.fillStyle = '#eadbb8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const spacing = Math.min(94, 605 / glyphs.length);
    for (const [i, char] of glyphs.entries()) ctx.fillText(char, 400 + (i - (glyphs.length - 1) / 2) * spacing, 247);
    ctx.restore();
    return layer;
  }

  function stamp(spot) {
    const x = 70 + (spot % cols + .5) * 660 / cols;
    const y = 93 + (Math.floor(spot / cols) + .5) * 322 / rows;
    context.save();
    context.beginPath();
    context.ellipse(x, y, 39, 32, .2, 0, Math.PI * 2);
    context.clip();
    context.drawImage(inkLayer, 0, 0);
    context.restore();
  }

  function updateInk() {
    const percent = Math.min(100, Math.round(ink.size * 100 / 69));
    $('sq-ink').value = percent;
    $('sq-ink-number').textContent = percent + '%';
    next.hidden = ink.size < 69;
    if (ink.size < 69) return;
    context.drawImage(inkLayer, 0, 0);
    const focused = document.activeElement === $('sq-dab');
    $('sq-dab').hidden = true;
    speak('着墨完成，可以收拓入图鉴。');
    if (focused) next.focus({ preventScroll: true });
  }

  function markInk(ids) {
    if (ink.size >= 69) return;
    for (const id of ids) {
      if (ink.has(id)) continue;
      ink.add(id);
      stamp(id);
    }
    updateInk();
  }

  function beginRubbing(id) {
    rubbingId = id;
    brush = null;
    ink.clear();
    setPhase('rub', `宣纸已覆在「${parts[id].slot}」上。按住鼠标或手指，在纸面来回扑墨。`);
    inkLayer = buildInk(parts[id]);
    drawPaper(context);
    $('sq-dab').hidden = false;
    updateInk();
    $('sq-dab').focus({ preventScroll: true });
  }

  function rub(event) {
    const rect = paper.getBoundingClientRect();
    const point = [(event.clientX - rect.left) / rect.width * 800, (event.clientY - rect.top) / rect.height * 520];
    const [startX, startY] = brush.point ?? point;
    const dx = point[0] - startX;
    const dy = point[1] - startY;
    const samples = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 22));
    const ids = [];
    for (let sample = 0; sample <= samples; sample++) {
      const x = startX + dx * sample / samples;
      const y = startY + dy * sample / samples;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          if (Math.hypot(70 + (i + .5) * 660 / cols - x, 93 + (j + .5) * 322 / rows - y) < 67) ids.push(j * cols + i);
        }
      }
    }
    brush.point = point;
    markInk(ids);
  }

  paper.addEventListener('pointerdown', event => {
    if (event.button !== 0 || brush || ink.size >= 69) return;
    paper.setPointerCapture(event.pointerId);
    brush = { id: event.pointerId, point: null };
    rub(event);
  });
  paper.addEventListener('pointermove', event => {
    if (brush?.id === event.pointerId && ink.size < 69) rub(event);
  });
  paper.addEventListener('lostpointercapture', event => {
    if (brush?.id === event.pointerId) brush = null;
  });
  $('sq-dab').addEventListener('click', () => markInk(dabOrder.filter(id => !ink.has(id)).slice(0, 12)));

  function showPrint(id) {
    if (!prints.has(id)) return;
    const stone = parts[id];
    lastPrint = id;
    save();
    const copy = document.createElement('canvas');
    copy.width = 800;
    copy.height = 520;
    const ctx = copy.getContext('2d');
    drawPaper(ctx);
    ctx.drawImage(buildInk(stone), 0, 0);
    ctx.font = `600 23px ${calligraphy}`;
    ctx.fillStyle = '#4e4230';
    ctx.fillText('補園記 · 湛清軒 · ' + stone.slot, 58, 458);
    ctx.font = '16px "Noto Sans CJK SC", sans-serif';
    ctx.fillText('数字体验纪念拓片 · ' + stone.mark + '号壁槽', 58, 484);
    ctx.fillStyle = '#8d4035';
    ctx.fillRect(662, 436, 71, 38);
    ctx.fillStyle = '#f2dcba';
    ctx.font = `600 20px ${calligraphy}`;
    ctx.fillText('書 趣', 675, 462);

    const printUrl = copy.toDataURL('image/png');
    $('sq-print').src = printUrl;
    const choices = $('sq-album-choices');
    choices.hidden = prints.size < 2;
    choices.replaceChildren(...inscription.filter(entry => prints.has(entry.id)).map(entry => {
      const button = el('button', 'sq-button sq-plain', entry.slot);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(entry.id === id));
      button.addEventListener('click', () => showPrint(entry.id));
      return button;
    }));
    const download = $('sq-download');
    download.href = printUrl;
    download.download = `shuqu-rubbing-${stone.id}.png`;
    $('sq-album-status').textContent = available ? `${stone.slot}拓片已入图鉴，可保存 PNG。` : '拓片已完成。可下载 PNG 留存。';
    $('sq-offline').textContent = `线下展陈方案：在拓印台拓取相应片段，将宣纸贴到补壁展墙的「${stone.slot}」槽（${stone.mark}号）。`;
    setPhase('album', `已完成 ${prints.size} / ${stones.length} 张拓片。`);
    download.focus({ preventScroll: true });
  }

  $('sq-album').addEventListener('click', () => showPrint(lastPrint));
  $('sq-reset').addEventListener('click', () => {
    setPhase('match', '在复原的旧壁上任选一处开始拓印。图鉴中的拓片会保留。');
    sockets.firstElementChild.focus({ preventScroll: true });
  });

  function open(trigger) {
    if (dialog.open || document.body.dataset.entry !== 'live') return;
    opener = trigger;
    const travel = trigger !== $('shuqu-near') && !window.gardenPrologue?.fallback;
    dialog.dispatchEvent(new CustomEvent('garden:open-dialog', { detail: { travel } }));
    dialog.showModal();
    if (phase === 'intro' && started) {
      if (lastPrint) showPrint(lastPrint);
      else if (found.size === stones.length) setPhase('match', placed.size === stones.length ? '旧壁已补齐。选一块石刻拓印。' : '继续为石匣里的残石寻找位置。');
      else setPhase('hunt', '继续用寻石镜寻找轩里的残石。');
    }
    if (!started) setPhase('intro', '湛清轩中还有散落的字迹。');
    if (phase === 'hunt') setLens(46, 43);
    $('sq-close').focus({ preventScroll: true });
  }

  for (const button of document.querySelectorAll('[data-shuqu-open]')) {
    button.addEventListener('click', () => open(button));
  }
  dialog.addEventListener('close', () => {
    const target = opener?.hidden ? document.querySelector('.right [data-shuqu-open]') : opener;
    if (target?.closest('[inert]')) document.querySelector('#fallback-tools [data-shuqu-open]')?.focus({ preventScroll: true });
    else target?.focus({ preventScroll: true });
  });
  render();
})();
