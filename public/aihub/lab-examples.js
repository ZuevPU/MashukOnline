/* Интерактивные учебные примеры для форматов из data-digital-labs.js. */
(() => {
  'use strict';

  const embedded = document.getElementById('lab-data');
  const artifact = embedded ? JSON.parse(embedded.textContent) : null;
  const source = artifact ? '<!doctype html>\n' + document.documentElement.outerHTML : '';
  const labs = window.DIGITAL_LABS || [];
  const labPath = slug => 'lab-results/' + encodeURIComponent(slug) + '/index.html';

  if (!artifact) {
    const slug = new URLSearchParams(location.search).get('lab');
    const examples = labs.flatMap(type => type.examples);
    if (examples.some(item => item.slug === slug)) {
      location.replace('./' + labPath(slug));
      return;
    }
    document.getElementById('title').textContent = 'Примеры лабораторий';
    document.getElementById('goal').textContent = 'Откройте опыт или возьмите его данные для собственного конструктора.';
    const gallery = document.getElementById('gallery');
    gallery.hidden = false;
    for (const type of labs) {
      const section = document.createElement('section');
      const title = document.createElement('h2');
      title.textContent = type.l;
      const grid = document.createElement('div');
      grid.className = 'study-grid';
      for (const sample of type.examples) {
        const card = document.createElement('a');
        card.href = './' + labPath(sample.slug);
        const img = document.createElement('img');
        img.src = './img/lab-scenes/' + sample.slug + '.webp';
        img.alt = '';
        img.loading = 'lazy';
        const name = document.createElement('strong');
        name.textContent = sample.topic;
        const meta = document.createElement('span');
        meta.textContent = [sample.subject, sample.audience].filter(Boolean).join(' · ');
        card.append(img, name, meta);
        grid.append(card);
      }
      section.append(title, grid);
      gallery.append(section);
    }
    return;
  }
  const { lab } = artifact;
  const { sample } = lab;
  document.title = sample.topic + ' · Цифровая лаборатория';
  for (const [id, content] of Object.entries({
    title: sample.topic, type: [sample.subject, sample.audience, lab.l].filter(Boolean).join(' · '),
    goal: 'После опыта вы сможете ' + sample.outcome[0].toLowerCase() + sample.outcome.slice(1).replace(/[.!?]$/, '') + '.',
    exercise: sample.activity, facts: sample.content, expected: sample.expected, prompt: artifact.prompt,
  })) document.getElementById(id).textContent = content;
  document.getElementById('layout').hidden = false;
  document.getElementById('support').hidden = false;
  document.getElementById('prompt-panel').hidden = false;
  const published = location.pathname.endsWith('/' + labPath(sample.slug));
  const back = document.getElementById('back');
  const download = document.getElementById('download');
  back.hidden = !published;
  if (published) back.href = '../../index.html#/developer/digital-labs/' + lab.id + '/' + sample.slug;
  download.href = URL.createObjectURL(new Blob([source], { type: 'text/html;charset=utf-8' }));
  download.hidden = false;
  document.getElementById('copy-prompt').addEventListener('click', async () => {
    const status = document.getElementById('copied');
    try {
      await navigator.clipboard.writeText(artifact.prompt);
      status.textContent = 'Промпт скопирован.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(document.getElementById('prompt'));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      status.textContent = document.execCommand('copy') ? 'Промпт скопирован.' : 'Текст выделен. Нажмите Ctrl+C или ⌘C.';
    }
  });
  window.LabScenes[sample.slug]();
})();
