'use strict';

(() => {
  const view = document.getElementById('fallback-view');
  const photo = document.getElementById('fallback-season-image');
  const caption = document.getElementById('fallback-caption');
  const hall = document.getElementById('fallback-hanyuan');
  const buttons = [...document.querySelectorAll('[data-still-season]')];
  const labels = ['春 · 新叶初绽', '夏 · 荷塘浓荫', '秋 · 疏叶斜照', '冬 · 雪覆廊檐'];
  let selection = 0;

  async function showStill(source, alt, note, selected) {
    const request = ++selection;
    const still = new Image();
    still.src = source;
    try { await still.decode(); }
    catch {
      if (request === selection) caption.textContent = '园景暂未载入，请再试一次。';
      return;
    }
    if (request !== selection) return;
    photo.alt = alt;
    photo.src = still.src;
    view.dataset.shot = 'season';
    caption.textContent = note;
    for (const option of [...buttons, hall]) option.setAttribute('aria-pressed', String(option === selected));
  }

  for (const [index, button] of buttons.entries()) button.addEventListener('click', () => {
    const asset = index === 1 ? 'garden-overlook.webp' : 'season-' + index + '.webp';
    showStill('./opening/' + asset + '?v=13', labels[index] + '，谐趣园全景', labels[index] + ' · 全园预览', button);
  });

  hall.addEventListener('click', () => showStill('./opening/hanyuan-hall.webp?v=13', '涵远堂前廊、灰瓦歇山顶和白石临水方台', '涵远堂 · 临池正面', hall));

  document.getElementById('replay-fallback').addEventListener('click', () => {
    selection++;
    caption.textContent = '园门 · 同机位预渲染';
    for (const option of [...buttons, hall]) option.setAttribute('aria-pressed', 'false');
  });
})();
