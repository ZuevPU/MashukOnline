/* Конструктор промптов 2.0 — логика страницы. Данные и тексты — в data.js. */
(function () {
  'use strict';

  const { compile, filled, visible, show, capFirst } = window.PROMPT_TEMPLATE;
  const ROLES = window.ROLES;
  const MODELS = window.MODELS;
  const LIB = window.PROMPT_LIBRARY || { categories: [], prompts: [] };
  const libState = { q: '', cat: null, id: null };
  const STORE_KEY = 'prompt-builder-2';

  // Роботы из визуальной концепции курса: у каждой роли свой
  const robot = (r) => `./img/robot-${r.icon}.png`;
  const catalogCover = (key) => `./img/catalog-covers/${key}.webp`;
  const CHECK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  /* ───── Состояние ───── */
  const state = {
    roleId: ROLES[0].id,
    taskId: ROLES[0].tasks[0].id,
    modelId: MODELS[0].id,
    values: {},     // значения полей: values['роль/задача'][fieldId]
    library: false,
    roleCatalog: false,
  };
  const ui = { otherOpen: {}, manual: {}, editing: false, tab: 'prompt', checked: {}, query: '', moreOpen: false, demoOpen: true, fu: {} };

  function plural(n, one, few, many) {
    const a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return one;
    if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return few;
    return many;
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
      if (saved.values) state.values = saved.values;
      if (MODELS.some((m) => m.id === saved.modelId)) state.modelId = saved.modelId;
      if (findTask(saved.roleId, saved.taskId)) {
        state.roleId = saved.roleId;
        state.taskId = saved.taskId;
      }
    } catch (e) { /* хранилище недоступно — работаем без него */ }
  }
  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        roleId: state.roleId, taskId: state.taskId, modelId: state.modelId, values: state.values,
      }));
    } catch (e) { /* ничего страшного */ }
  }

  const findRole = (id) => ROLES.find((r) => r.id === id);
  const findTask = (roleId, taskId) => (findRole(roleId) || { tasks: [] }).tasks.find((t) => t.id === taskId);
  const role = () => findRole(state.roleId);
  const task = () => findTask(state.roleId, state.taskId);
  const taskKey = () => state.roleId + '/' + state.taskId;
  const model = () => MODELS.find((m) => m.id === state.modelId);

  const clone = (x) => (Array.isArray(x) ? x.slice() : x);
  const bucket = (key) => state.values[key] || (state.values[key] = {});

  // Общая карточка роли (например, «Мероприятие» у дизайнера): одна на все задачи роли
  const sharedKey = () => state.roleId + '/_shared';
  const sharedFields = () => (role().shared ? role().shared.fields : []);
  const allFields = (t) => sharedFields().concat(t.fields);
  const isSharedField = (id) => !task().fields.some((f) => f.id === id) && sharedFields().some((f) => f.id === id);
  function applyPreset(p) {
    state.values[sharedKey()] = Object.assign({}, p.values);
    Object.entries(p.details || {}).forEach(([taskId, d]) => {
      state.values[state.roleId + '/' + taskId] = Object.assign({}, d);
    });
  }
  function sharedBucket() {
    const r = role();
    if (!r.shared) return null;
    if (!state.values[sharedKey()]) {
      if ((r.shared.presets || []).length) applyPreset(r.shared.presets[0]);
      else state.values[sharedKey()] = {};
    }
    const s = state.values[sharedKey()];
    r.shared.fields.forEach((f) => { if (s[f.id] === undefined && f.def !== undefined) s[f.id] = clone(f.def); });
    return s;
  }
  function taskBucket() {
    const t = task();
    let v = bucket(taskKey());
    if (t.separateTypeDrafts) {
      const key = t.switchField;
      const type = v[key] || t.fields.find((f) => f.id === key).def;
      if (!v.drafts) {
        const previousFields = { ...v };
        delete previousFields[key];
        v = state.values[taskKey()] = { [key]: type, drafts: { [type]: previousFields } };
      }
      v = v.drafts[type] || (v.drafts[type] = {});
      v[key] = type;
    }
    t.fields.forEach((f) => {
      if (v[f.id] === undefined && f.def !== undefined) v[f.id] = clone(f.def);
    });
    return v;
  }
  // Значения для чтения: карточка роли + поля задачи. Записывать — только через setRaw.
  function vals() {
    const s = sharedBucket();
    const t = taskBucket();
    return s ? Object.assign({}, s, t) : t;
  }
  function setRaw(id, value) {
    const t = task();
    if (t.separateTypeDrafts && id === t.switchField) {
      taskBucket();
      bucket(taskKey())[id] = value;
      return;
    }
    (isSharedField(id) ? sharedBucket() : taskBucket())[id] = value;
  }
  // Вариант ответа: строка или { v: 'текст в промпт', l: 'короткая подпись на кнопке' }
  const ov = (o) => (typeof o === 'string' ? o : o.v);
  const ol = (o) => (typeof o === 'string' ? o : o.l);
  const optValues = (f) => (f.options || []).map(ov);
  /* ───── Сборка промпта ───── */
  function templateFor(t, v) {
    if (typeof t.template === 'string') return t.template;
    const keys = Object.keys(t.template);
    return t.template[v[t.switchField]] || t.template[keys[0]];
  }

  // Варианты промпта задачи: основной, следующие шаги (steps) и карточка роли
  const copyLabel = () => (currentVariant(task()).id === 'card' ? 'Скопировать карточку' : 'Скопировать промпт');

  // Шаги промпта. Если у роли cardFirst — это алгоритм: 1 Карточка → 2 Промпт → 3… следующие шаги
  function variants(t) {
    const list = [{ id: 'main', label: 'Промпт', template: null, hint: t.pasteHint }];
    // Шаг с before (например, черновик содержания) стоит перед основным промптом, но не открыт по умолчанию
    (t.steps || []).forEach((s, i) => {
      const x = { id: 'step' + i, label: s.label, template: s.template, hint: s.hint, before: !!s.before };
      if (s.before) list.splice(list.findIndex((y) => y.id === 'main'), 0, x); else list.push(x);
    });
    const card = role().shared && role().shared.card && !t.noCard;
    if (card) {
      const c = { id: 'card', label: card.label, template: card.template, hint: card.hint };
      if (role().cardFirst) list.unshift(c); else list.push(c);
    }
    return list;
  }
  function currentVariant(t) {
    const list = variants(t);
    return list.find((x) => x.id === (ui.variant || {})[taskKey()]) || list.find((x) => !x.before) || list[0];
  }

  function buildParts(t, v, template) {
    const source = template || currentVariant(t).template || templateFor(t, v);
    return compile(source, allFields(t), v, role().tokens, { model: state.modelId });
  }
  const partsToText = (parts) => parts.map((p) => p.s).join('');

  function currentPromptText() {
    const manual = ui.manual[taskKey()];
    return manual != null ? manual : partsToText(buildParts(task(), vals()));
  }

  /* ───── Отрисовка ───── */
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Типы задачи — варианты поля-переключателя с короткими кодами (их можно ставить в адрес)
  function typeOptions(t) {
    const f = t.switchField && t.fields.find((x) => x.id === t.switchField);
    if (!f || !f.options) return [];
    return f.options.filter((o) => typeof o !== 'string' && /^[\w-]+$/.test(o.v)).map((o) => ({ l: o.l, v: o.v, g: o.g }));
  }

  function renderTree() {
    const q = ui.query.trim().toLowerCase();
    let html = '';
    let found = 0;
    ROLES.forEach((r) => {
      // Поиск идёт и по типам внутри задачи («колесо», «GROW»): найденный тип — отдельной ссылкой
      const items = [];
      r.tasks.forEach((t) => {
        const hit = !q || (t.title + ' ' + t.hint + ' ' + r.name).toLowerCase().includes(q);
        const types = q ? typeOptions(t).filter((o) => o.l.toLowerCase().includes(q)) : [];
        if (hit) items.push({ t });
        types.forEach((o) => items.push({ t, type: o }));
      });
      if (q && !items.length) return;
      found += items.length;
      const open = q || r.id === state.roleId;
      let section = null;
      const lis = items.map(({ t, type }) => {
        let head = '';
        if (!q && t.section && t.section !== section) {
          section = t.section;
          head = `<li class="task-sec" role="presentation">${esc(section)}</li>`;
        }
        const cur = !state.library && !state.roleCatalog && r.id === state.roleId && t.id === state.taskId && !type;
        return `${head}<li><button type="button" class="task-link${type ? ' task-link--type' : ''}" data-role="${r.id}" data-task="${t.id}"${type ? ` data-type="${esc(type.v)}"` : ''}
            ${cur ? 'aria-current="page"' : ''}>${type ? `${esc(type.l)}<span class="task-link__in">${esc(t.title)}</span>` : esc(t.title)}</button></li>`;
      }).join('');
      html += `<div class="tree__group">
        <button type="button" class="role-btn" data-role="${r.id}" aria-expanded="${!!open}">
          <img class="role-btn__img" src="${robot(r)}" width="36" height="36" alt="" />
          <span>${esc(r.name)}</span>
          <span class="role-btn__count">${q ? items.length : r.tasks.length}</span>
        </button>
        ${open ? `<ul class="task-list">${lis}</ul>` : ''}
      </div>`;
    });
    if (q && !found) html = `<p class="tree__empty">Ничего не нашлось. Попробуйте другое слово: «письмо», «план», «схема».</p>`;
    $('tree').innerHTML = html;
  }

  function renderTitle() {
    const t = task();
    $('crumb').href = '#/' + role().id;
    $('crumb').textContent = `${role().name} · ${role().lead}`;
    $('title').textContent = t.title;
    $('download-task').hidden = !t.download;
    $('clear-fields').textContent = t.sharedForm ? 'Очистить задачу' : 'Очистить';
    $('subline').textContent = `${t.hint}. ${role().principle}`;
    $('topbar-title').textContent = `${role().name}: ${t.title}`;
    document.title = `${t.title} · Конструктор промптов`;
  }

  function formFields(t, v) {
    if (t.sharedForm) {
      const layout = typeof t.sharedForm === 'function' ? t.sharedForm(v) : t.sharedForm;
      const event = (layout.event || []).map((id) => ({
        ...sharedFields().find((f) => f.id === id), section: 'Мероприятие',
      }));
      const extra = layout.more.map((id) => ({
        ...sharedFields().find((f) => f.id === id), group: 'more',
      }));
      return event.concat(t.fields, extra);
    }
    const inline = role().shared && role().shared.inline ? sharedFields().filter((f) => usesField(t, f.id)) : [];
    return inline.concat(t.fields);
  }

  function catalogCoverHtml(key, index) {
    return `<img class="lib-card__cover" src="${catalogCover(key)}" alt="" width="768" height="512"${index < 6 ? '' : ' loading="lazy" decoding="async"'} />`;
  }

  function renderTypePicker(t, group, selected) {
    if (selected) return `<div class="picker-trail">
      <button type="button" class="btn btn--text" data-pick-back="types">‹ ${esc(group.label)}</button>
      <b>${esc(selected.l)}</b>
    </div>`;
    if (group) return `<button type="button" class="btn btn--text picker-back" data-pick-back="groups">‹ Все блоки</button>
      <div class="type-picker">${group.games.map((item, index) => `<button type="button" data-pick-type="${esc(item.id)}">
        ${catalogCoverHtml('game-' + item.id, index)}
        <span class="type-picker__copy"><b>${esc(item.l)}</b><span>${esc(item.about)}</span></span>
      </button>`).join('')}</div>`;
    return `<div class="type-picker type-picker--groups">${t.typeGroups.map((item, index) => `<button type="button" data-pick-group="${esc(item.id)}">
      ${catalogCoverHtml('game-group-' + item.id, index)}
      <span class="type-picker__copy"><b>${esc(item.label)}</b><span>${esc(item.description)}</span></span>
    </button>`).join('')}</div>`;
  }

  function renderFields() {
    const t = task();
    const v = vals();
    const selectedType = t.typeGroups && v[t.switchField];
    const group = t.typeGroups?.find((item) => selectedType
      ? item.games.some((game) => game.id === selectedType)
      : item.id === ui.typeGroup);
    const selected = group?.games.find((game) => game.id === selectedType);
    const cover = catalogCover(selected ? 'game-' + selected.id : group ? 'game-group-' + group.id : role().id + '-' + t.id);
    if ($('task-cover').getAttribute('src') !== cover) $('task-cover').src = cover;
    const choosing = !!t.typeGroups && !selected;
    $('panel').hidden = choosing;
    $('panel').parentElement.classList.toggle('grid--picking', choosing);
    $('clear-fields').hidden = choosing;
    const shown = choosing ? [] : formFields(t, v).filter((f) =>
      visible(f, v) && (!t.typeGroups || f.id !== t.switchField));
    const main = shown.filter((f) => f.group !== 'more');
    const more = shown.filter((f) => f.group === 'more');
    const sections = [];
    main.forEach((f) => {
      const name = f.section || '';
      let g = sections[sections.length - 1];
      if (!g || g.name !== name) {
        g = { name, note: '', fields: [] };
        sections.push(g);
      }
      if (!g.note && f.sectionNote) g.note = f.sectionNote;
      g.fields.push(f);
    });
    let html = sections.map((g) => {
      const items = g.fields.map((f) => fieldHtml(f, v[f.id])).join('');
      if (!g.name) return items;
      return `<section class="form-section"><h3 class="field-section">${esc(g.name)}</h3>${g.note ? `<p class="field-section__note">${esc(g.note)}</p>` : ''}<div class="fields">${items}</div></section>`;
    }).join('');
    if (more.length) {
      // «Дополнительно»: настройки с разумными значениями по умолчанию, свёрнуты
      html += `<details class="more" id="more"${ui.moreOpen ? ' open' : ''}>
        <summary><span class="more__title">Дополнительно</span><span class="more__sum">${esc(moreSummary(more, v))}</span></summary>
        <div class="more__body">${more.map((f) => fieldHtml(f, v[f.id])).join('')}</div>
      </details>`;
    }
    $('fields').innerHTML = (t.typeGroups ? renderTypePicker(t, group, selected) : '') + html;
    $('h-fields').textContent = t.typeGroups
      ? (selected ? 'Настройте игру' : group?.label || 'Выберите блок игр')
      : role().fieldsTitle || (role().shared ? `Детали: ${t.title.toLowerCase()}` : 'Детали задачи');
    renderShared();
    allFields(t).filter((f) => f.type === 'area').forEach((f) => checkArea(f.id));
    renderDemo();
  }

  /* ───── Общая карточка роли («Мероприятие») ───── */
  // Короткая строка в заголовке карточки: роль может задать свою (shared.summary)
  function sharedSummary(v) {
    const own = role().shared && role().shared.summary;
    if (own) return own(v);
    return [v.title ? `«${v.title}»` : '', v.type, v.age, v.date].filter((x) => filled(x)).join(' · ');
  }
  function activePreset() {
    const s = sharedBucket();
    return (role().shared.presets || []).findIndex((p) => Object.keys(p.values).every((k) => p.values[k] === s[k]));
  }
  // Использует ли задача поле: {id} или ?id в любом её шаблоне
  function usesField(t, id) {
    const tpls = [].concat(typeof t.template === 'string' ? t.template : Object.values(t.template), (t.steps || []).map((s) => s.template));
    return tpls.some((s) => s.includes('{' + id + '}') || s.includes('?' + id + ' '));
  }
  function renderShared() {
    const r = role();
    const box = $('shared');
    box.hidden = !r.shared || !!r.shared.inline || !!task().hideShared || !!task().sharedForm;
    if (box.hidden) {
      box.replaceChildren();
      return;
    }
    const v = vals();
    const preset = activePreset();
    box.innerHTML = `<details class="shared" id="shared-details"${ui.sharedOpen === false ? '' : ' open'}>
      <summary><h2 class="section-title">${esc(r.shared.title)}</h2><span class="shared__sum" id="shared-sum">${esc(sharedSummary(v))}</span></summary>
      <p class="shared__lead">${esc(r.shared.lead)}</p>
      ${(r.shared.presets || []).length ? `<div class="shared__presets"><span>Пример:</span>${r.shared.presets.map((p, i) => `<button type="button" class="chip chip--sm" data-preset="${i}" aria-pressed="${i === preset}">${esc(p.label)}</button>`).join('')}</div>` : ''}
      ${preset >= 0 ? `<p class="shared__note" id="shared-note">Сейчас заполнено примером ${esc(r.shared.presets[preset].label)}. Замените поля на своё мероприятие — промпты и эскизы обновятся сразу.</p>` : ''}
      <div class="shared__grid">${r.shared.fields.map((f) => fieldHtml(f, v[f.id])).join('')}</div>
    </details>`;
  }
  function renderSharedSummary() {
    const sum = $('shared-sum');
    if (sum) sum.textContent = sharedSummary(vals());
    const note = $('shared-note');
    if (note && activePreset() < 0) note.hidden = true;
  }

  function moreSummary(fields, v) {
    return fields.map((f) => {
      const val = v[f.id];
      if (!filled(val)) return null;
      if (f.type === 'area') return f.label + ': заполнено';
      if (Array.isArray(val) || f.list) {
        const n = Array.isArray(val) ? val.length : show(val, f).split('\n').length;
        return `${f.label}: ${n}`;
      }
      const opt = (f.options || []).find((o) => ov(o) === val);
      return `${f.label}: ${opt ? ol(opt) : val}`;
    }).filter(Boolean).join(' · ');
  }

  function fieldHtml(f, value) {
    const id = 'f-' + f.id;
    const opt = '';
    // Подсказка и плейсхолдер могут зависеть от других полей (например, от выбранного типа)
    const dyn = (x) => (typeof x === 'function' ? x(vals()) : x);
    const fh = dyn(f.hint);
    const hint = fh ? `<span class="field__hint" id="${id}-hint">${esc(fh)}</span>` : '';
    const described = fh ? ` aria-describedby="${id}-hint"` : '';
    const ph = esc(dyn(f.placeholder) || '');
    let control = '';
    let labelFor = true;
    let extra = '';

    if (f.type === 'text') {
      control = `<input class="input" id="${id}" data-field="${f.id}" type="text" value="${esc(value || '')}" placeholder="${ph}"${described} />`;
    } else if (f.type === 'area') {
      control = `<textarea class="input" id="${id}" data-field="${f.id}" rows="${f.rows || 4}" placeholder="${ph}"${described}>${esc(value || '')}</textarea>`;
      // Счётчик слов и предупреждение о личных данных под большим полем
      extra = `<div class="area-meta"><span class="area-count" id="${id}-count"></span></div>
        <p class="privacy" id="${id}-priv" role="status" hidden></p>`;
    } else if (f.type === 'choice') {
      const values = optValues(f);
      const isCustom = filled(value) && !values.includes(value);
      const chip = (o) => `<button type="button" class="chip${o.accent ? ' chip--custom' : ''}" data-choice="${f.id}" data-value="${esc(ov(o))}" aria-pressed="${!isCustom && value === ov(o)}">${esc(ol(o))}</button>`;
      const groups = [];
      f.options.forEach((o) => {
        const g = (typeof o === 'object' && o.g) || '';
        const same = groups.find((x) => x.g === g);
        if (same) same.items.push(o); else groups.push({ g, items: [o] });
      });
      // Варианты с группами (o.g) — подписанными блоками: «Старт», «Встречи»…
      control = (f.other ? `<input class="input other-input" id="${id}" data-field="${f.id}" type="text" value="${esc(isCustom ? value : '')}" placeholder="${esc(f.otherPlaceholder || 'Свой вариант')}"${described} aria-label="${esc(f.label)}: свой вариант" />` : '') +
        (groups.length > 1
        ? `<div class="chip-groups" role="group" aria-labelledby="${id}-label">` + groups.map((x) => `
          <div class="chip-group"><span class="chip-group__t">${esc(x.g)}</span><div class="chips">${x.items.map(chip).join('')}</div></div>`).join('') + '</div>'
        : `<div class="chips" role="group" aria-labelledby="${id}-label">` + f.options.map(chip).join('') +
          '</div>');
    } else if (f.type === 'color') {
      const hex = /^#[0-9a-f]{6}$/i.test(value || '') ? value : '#2F6CB0';
      control = `<div class="color-row"><input class="color-swatch" id="${id}" data-field="${f.id}" type="color" value="${esc(hex)}" />
        <input class="input input--sm" data-field="${f.id}" data-hex type="text" value="${esc(value || '')}" maxlength="7" aria-label="${esc(f.label)}, код цвета" /></div>`;
    } else if (f.type === 'multi') {
      const list = Array.isArray(value) ? value : [];
      labelFor = false;
      const own = String(vals()[f.id + 'Own'] || '');
      control = (f.other ? `<input class="input other-input" id="${id}Own" data-field="${f.id}Own" type="text" value="${esc(own)}" placeholder="${esc(f.otherPlaceholder || 'Свой вариант; несколько — через запятую')}" aria-label="${esc(f.label)}: свой вариант" />` : '') +
        `<div class="chips" role="group" aria-labelledby="${id}-label">` +
        f.options.map((o) => `<button type="button" class="chip chip--multi" data-multi="${f.id}" data-value="${esc(ov(o))}" aria-pressed="${list.includes(ov(o))}">${esc(ol(o))}</button>`).join('') +
        '</div>';
    }
    if (f.id === task().switchField && task().typeExamples) {
      const v = vals();
      const examples = task().typeExamples(v);
      const example = examples.find(item => item.slug === v.exampleSlug) || examples[0];
      if (example) extra = `<div class="type-example">
        ${examples.length > 1 ? `<label class="lab-example-select">Примеры этого типа<select class="input" data-lab-example>${examples.map(item => `<option value="${esc(item.slug)}"${item === example ? ' selected' : ''}>${esc(item.topic)}</option>`).join('')}</select></label>` : ''}
        <a class="lab-example-scene" href="./lab-results/${example.slug}/index.html" target="_blank" rel="noopener" aria-label="Открыть пример «${esc(example.topic)}»"><img src="./img/lab-scenes/${example.slug}.webp" alt="" width="660" height="320"></a>
        <p class="lab-example-meta">${esc([example.subject, example.audience].filter(Boolean).join(' · '))}</p>
        <b>${esc(example.topic)}</b><p class="lab-example-activity">${esc(example.activity)}</p>
        <div class="chips">
          <a class="btn btn--outline btn--sm" href="./lab-results/${example.slug}/index.html" target="_blank" rel="noopener">Открыть пример</a>
          <button type="button" class="btn btn--text btn--sm" data-fill-type-example>Вставить данные примера</button>
          ${v.beforeExample ? '<button type="button" class="btn btn--text btn--sm" data-undo-example>Вернуть мои поля</button>' : ''}
        </div>
        <a class="lab-all" href="./lab-examples.html" target="_blank" rel="noopener">Все примеры лабораторий</a>
      </div>`;
    }
    if (f.id === 'content' && task().exampleData && !filled(value)) {
      extra += '<button type="button" class="btn btn--text btn--sm" data-fill-type-example>Вставить пример данных</button>';
    }
    const label = labelFor
      ? `<label class="field__label" id="${id}-label" for="${id}">${esc(f.label)}${opt}</label>`
      : `<span class="field__label" id="${id}-label">${esc(f.label)}${opt}</span>`;
    // Поле с черновиком (f.draft): нет своего содержания — первым шагом идёт промпт-черновик
    const draft = f.draft && !filled(value)
      ? `<button type="button" class="draft-link" data-draft="${esc(f.draft.variant)}">${esc(f.draft.label)}</button>`
      : '';
    return `<div class="field${f.half ? ' field--half' : ''}" data-field-wrap="${f.id}">${label}${hint}${draft}${control}${extra}</div>`;
  }

  /* ───── Личные данные и счётчик слов ───── */
  const RX = {
    phone: /(?:\+7|(?<!\d)8)[\s\-(]*\d{3}[\s\-)]*\d{3}[\s\-]*\d{2}[\s\-]*\d{2}(?!\d)/g,
    email: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,
    // Фамилии на -ов/-ев/-ин/-ский/-цкий во всех падежах: Петров, Петрову, Петровым, Петровой…
    surname: /(?<![А-Яа-яЁё])[А-ЯЁ][а-яё]{2,}(?:(?:ов|ев|ёв|ин|ын)(?:а|у|ым|ой|е|ых|ыми)?|(?:ск|цк)(?:ий|ая|ого|ому|им|ой|ую|ие|их))(?![А-Яа-яЁё])/g,
  };
  function checkArea(fieldId) {
    const value = vals()[fieldId] || '';
    const count = $('f-' + fieldId + '-count');
    const priv = $('f-' + fieldId + '-priv');
    if (!count || !priv) return;
    const n = (value.trim().match(/\S+/g) || []).length;
    count.textContent = n ? `${n} ${plural(n, 'слово', 'слова', 'слов')}` : '';
    const found = [];
    if ((value.match(RX.phone) || []).length) found.push('номер телефона');
    if ((value.match(RX.email) || []).length) found.push('адрес почты');
    const names = [...new Set(value.match(RX.surname) || [])].slice(0, 3);
    let msg = found.length ? `В тексте есть ${found.join(' и ')} — их не стоит отправлять в нейросеть.` : '';
    if (names.length) msg += `${msg ? ' ' : ''}Похоже на фамилию: ${names.map((x) => `«${x}»`).join(', ')}. Лучше написать «подопечный», «родитель», «участник А».`;
    priv.hidden = !msg;
    priv.textContent = msg;
  }

  /* ───── Пример результата: правка карандашом ───── */
  function demoFor(t, v) {
    if (!t.demo) return null;
    if (t.demo.segs || t.demo.lines || t.demo.list) return t.demo;
    return t.demo[v[t.switchField]] || null;
  }
  const words = (s) => (s.match(/[А-Яа-яЁёA-Za-z0-9]+/g) || []).length;
  // «Примерный результат»: живой эскиз из данных и проверка по правилам модуля
  function renderPreview(t, v) {
    const box = $('demo');
    box.hidden = false;
    const checks = t.autoChecks ? t.autoChecks(v) : [];
    box.innerHTML = `<section class="pv" aria-label="Примерный результат">
      <div class="pv__head"><span class="demo__title">Примерный результат: ${esc(t.title.toLowerCase())}</span><span class="demo__sub">${esc(t.previewSub || '')}</span></div>
      <div class="pv__grid">
        <div><p class="pv__label">Так должен выглядеть ответ</p>${t.preview(v)}</div>
        <div><p class="pv__label">Проверка по правилам модуля</p>
          <ul class="pv__checks">${checks.map((c) => `<li class="${c.ok ? 'is-ok' : 'is-warn'}">${esc(c.text)}</li>`).join('')}</ul>
          <p class="pv__note">Это эскиз. Нейросеть напишет свои формулировки — сверяйте структуру и правила, а не слова.</p>
        </div>
      </div>
    </section>`;
  }

  function renderDemo() {
    const box = $('demo');
    // Роль может отключить блок «Примерный результат» целиком (noPreview)
    if (role().noPreview) { box.hidden = true; box.innerHTML = ''; return; }
    if (task().preview) { renderPreview(task(), vals()); return; }
    const d = demoFor(task(), vals());
    box.hidden = !d;
    if (!d) return;
    let left = '';
    let clean = '';
    let before = '';
    if (d.segs) {
      left = `<p class="demo__text">${d.segs.map(([k, s]) => k === 'd' ? `<del>${esc(s)}</del>` : k === 'i' ? `<ins>${esc(s)}</ins>` : esc(s)).join('')}</p>`;
      clean = d.segs.filter(([k]) => k !== 'd').map(([, s]) => s).join('').trim();
      before = d.segs.filter(([k]) => k !== 'i').map(([, s]) => s).join('');
    } else if (d.lines) {
      left = `<ul class="demo__lines">${d.lines.map(([who, s]) => `<li><b>${esc(who)}:</b> ${esc(s)}</li>`).join('')}</ul>`;
      before = d.lines.map(([, s]) => s).join(' ');
    } else if (d.list) {
      left = `<ul class="demo__lines">${d.list.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`;
      before = d.list.join(' ');
      clean = d.after;
    }
    const right = d.points
      ? `<ol class="demo__points">${d.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>`
      : `<p class="demo__text">${esc(clean)}</p>`;
    const after = words(d.points ? d.points.join(' ') : clean);
    const was = words(before);
    box.innerHTML = `<details class="demo__box"${ui.demoOpen === false ? '' : ' open'} id="demo-details">
      <summary><span class="demo__title">Пример результата</span><span class="demo__sub">на учебном материале из лекции</span></summary>
      <div class="demo__grid">
        <div class="demo__col"><p class="demo__label">${esc(d.doc)}</p>${left}</div>
        <div class="demo__col demo__col--clean"><p class="demo__label">Чистовик · ${after} ${plural(after, 'слово', 'слова', 'слов')}, было ${was}</p>${right}</div>
      </div>
      <p class="demo__note">${esc(d.note)}</p>
    </details>`;
  }

  function renderPrompt() {
    const t = task();
    const v = vals();
    const parts = buildParts(t, v);
    const manual = ui.manual[taskKey()];

    $('prompt').hidden = ui.editing;
    $('prompt-edit').hidden = !ui.editing;
    if (!ui.editing) {
      $('prompt').innerHTML = manual != null
        ? esc(manual)
        : parts.map((p) => p.type === 'text' ? esc(p.s)
          : p.type === 'gap' ? `<button type="button" class="gap" data-gap="${p.field}" title="Перейти к полю">${esc(p.s)}</button>`
          : `<span class="val">${esc(p.s)}</span>`).join('');
    }
    $('edit-toggle').textContent = ui.editing ? 'Готово' : 'Править вручную';
    $('edit-reset').hidden = manual == null;

    const gaps = parts.filter((p) => p.type === 'gap').length;
    const status = $('status');
    if (manual != null) {
      status.className = 'pill pill--manual';
      status.textContent = 'Изменён вручную';
    } else if (gaps) {
      status.className = 'pill pill--todo';
      status.textContent = `Не заполнено: ${gaps}`;
    } else {
      status.className = 'pill pill--ready';
      status.textContent = 'Готов';
    }
    renderVariants();
    renderNext();
    if (t.preview && !role().noPreview) renderDemo();
  }

  function renderModels() {
    const t = task();
    const rec = t.models || [];
    $('models').innerHTML = MODELS.map((m) => `
      <button type="button" class="seg" role="radio" data-model="${m.id}" aria-checked="${m.id === state.modelId}"
        ${rec.includes(m.id) ? 'aria-describedby="model-tip"' : ''}>
        ${rec.includes(m.id) ? '<span class="seg__dot" aria-hidden="true"></span>' : ''}${esc(m.name)}
      </button>`).join('');

    const m = model();
    const names = rec.map((id) => MODELS.find((x) => x.id === id).name).join(', ');
    let tip = `<b>${esc(m.name)}.</b> ${esc(m.tip)}`;
    if (rec.length) tip += ` Точкой отмечены подходящие для этой задачи: ${esc(names)}.`;
    $('model-tip').innerHTML = tip;
    $('copy-open-label').textContent = `Скопировать и открыть ${m.name}`;
    $('copy-open').href = m.url;
  }

  function renderAfter() {
    const t = task();
    const key = taskKey();
    const checked = ui.checked[key] || (ui.checked[key] = {});
    $('checks').innerHTML = t.checks.map((c, i) => `
      <li><label class="check">
        <input type="checkbox" data-check="${i}" ${checked[i] ? 'checked' : ''} />
        <span class="check__box">${CHECK_SVG}</span>
        <span class="check__text">${esc(c)}</span>
      </label></li>`).join('');
    renderCheckCount();

    // У каждого места в скобках — своё поле: вписанное подставится при копировании
    const fu = ui.fu[key] || (ui.fu[key] = {});
    $('followups').innerHTML = (t.followups || []).map((f, i) => {
      const slots = followSlots(f.text);
      return `<li class="follow">
        <span class="follow__title">${esc(f.title)}${f.newChat ? ' <span class="pill pill--new">в новом чате</span>' : ''}</span>
        <button type="button" class="btn btn--text" data-follow="${i}">Копировать</button>
        <p class="follow__text" id="fu-text-${i}">${followHtml(f.text, fu[i] || [])}</p>
        ${slots.length ? `<div class="follow__slots">${slots.map((s, j) => `
          <label class="sr-only" for="fu-${i}-${j}">${esc(s)}</label>
          <input class="input input--sm" id="fu-${i}-${j}" data-fu="${i}" data-slot="${j}" type="text"
            placeholder="${esc(capFirst(s))}" value="${esc((fu[i] || [])[j] || '')}" />`).join('')}</div>` : ''}
      </li>`;
    }).join('');
  }
  const followSlots = (text) => (text.match(/\[([^\]]+)\]/g) || []).map((s) => s.slice(1, -1));
  function followFill(text, filledSlots) {
    let j = -1;
    return text.replace(/\[([^\]]+)\]/g, (m) => { j += 1; return (filledSlots[j] || '').trim() || m; });
  }
  function followHtml(text, filledSlots) {
    let j = -1;
    return esc(text).replace(/\[([^\]]+)\]/g, (m) => {
      j += 1;
      const v = (filledSlots[j] || '').trim();
      return v ? `<span class="val">${esc(v)}</span>` : `<span class="gap">${m}</span>`;
    });
  }
  function renderCheckCount() {
    const checked = ui.checked[taskKey()] || {};
    const n = Object.values(checked).filter(Boolean).length;
    $('check-count').textContent = `Отмечено ${n} из ${task().checks.length}.`;
  }

  function renderTabs() {
    // У ролей с блоком «Что дальше» проверка и правки живут под промптом — отдельные вкладки не нужны
    const inline = !!role().next;
    document.querySelector('.tabs').hidden = inline;
    if (inline) ui.tab = 'prompt';
    ['prompt', 'check', 'follow'].forEach((id) => {
      $('tab-' + id).setAttribute('aria-selected', String(ui.tab === id));
      $('tab-' + id).tabIndex = ui.tab === id ? 0 : -1;
      $('pane-' + id).hidden = ui.tab !== id;
    });
  }

  /* ───── Шаги промпта и подсказка, куда вставлять ───── */
  function renderVariants() {
    const t = task();
    const list = variants(t);
    const cur = currentVariant(t);
    $('variants').hidden = list.length < 2;
    $('variants').innerHTML = list.map((x, i) => `
      <button type="button" class="var" data-variant="${x.id}" aria-pressed="${x.id === cur.id}">
        <span class="var__n">${x.id === 'card' && !role().cardFirst ? 'К' : i + 1}</span>${esc(x.label)}</button>`).join('');
    if (!$('copy').classList.contains('is-done')) $('copy').textContent = copyLabel();
    const hint = cur.hint ? cur.hint(state.modelId, vals()) : '';
    $('paste-hint').hidden = !hint;
    $('paste-hint').textContent = hint;
  }

  /* ───── «Что дальше» под промптом ───── */
  function renderNext() {
    const r = role();
    const box = $('next');
    box.hidden = !r.next;
    if (!r.next) return;
    const t = task();
    const sel = (ui.fix || {})[taskKey()];
    const fix = sel != null ? r.next.fixes[sel] : null;
    const fixText = fix ? partsToText(buildParts(t, vals(), fix.q)) : '';
    const hint = currentVariant(t).hint;
    const paste = t.noCard && hint ? [hint(state.modelId, vals())].filter(Boolean) : r.next.paste(state.modelId);
    box.innerHTML = `<h3 class="next__title">Что дальше</h3>
      <ol class="next__steps">
        <li><b>Вставьте в нейросеть</b><ul>${paste.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></li>
        <li><b>${t.preview && !r.noPreview ? 'Сверьте ответ с эскизом' : 'Проверьте результат'}</b><ul>${[...new Set(r.next.check.concat(t.checks || []))].map((x) => `<li>${esc(x)}</li>`).join('')}</ul></li>
        <li><b>Попросите одну правку</b><p>Не переписывайте промпт заново. Выберите, что не так, и отправьте фразу в тот же чат.</p>
          <div class="chips">${r.next.fixes.map((f, i) => `<button type="button" class="chip chip--sm" data-fix="${i}" aria-pressed="${i === sel}">${esc(f.t)}</button>`).join('')}</div>
          ${fix ? `<div class="fix">
            <p class="fix__text" id="fix-text">${followHtml(fixText, (ui.fixSlots || [])) }</p>
            ${followSlots(fixText).map((s, j) => `<input class="input input--sm" data-fix-slot="${j}" type="text" placeholder="${esc(capFirst(s))}" value="${esc((ui.fixSlots || [])[j] || '')}" />`).join('')}
            <button type="button" class="btn btn--primary btn--sm" id="fix-copy">Скопировать правку</button>
          </div>` : ''}
        </li>
      </ol>`;
  }

  /* ───── «Правила» внизу формы ───── */
  function renderRules() {
    const r = role();
    const box = $('rules');
    box.hidden = !r.rules;
    if (!r.rules) return;
    box.innerHTML = `<h2 class="section-title">Правила</h2><p class="rules__lead">${esc(r.rules.lead)}</p>
      <div class="rules__grid">${r.rules.blocks.map((b) => `<div class="rule rule--${b.kind}"><b>${esc(b.title)}</b>
        <ul>${b.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>${b.foot ? `<p>${esc(b.foot)}</p>` : ''}</div>`).join('')}</div>`;
  }

  /* ───── Каталоги ───── */
  const libraryPrompt = () => LIB.prompts.find((p) => p.id === libState.id);
  const libraryKey = (p) => 'prompts/' + p.id;
  const libraryValues = (p) => {
    const saved = bucket(libraryKey(p));
    return Object.fromEntries(p.fields.map((f) => {
      const value = saved[f.id];
      const isAvailable = f.type !== 'choice' || f.options.includes(value);
      return [f.id, isAvailable ? value ?? f.def : f.def];
    }));
  };

  function libraryCard(p, index) {
    return `<article class="lib-card" data-lib-id="${esc(p.id)}">
      <img class="lib-card__cover" src="${esc(p.cover)}" alt="" width="768" height="512"${index < 8 ? '' : ' loading="lazy" decoding="async"'} />
      <div class="lib-card__body">
        <p class="lib-card__cat">${esc(p.category)}</p>
        <h3 class="lib-card__title">${esc(p.title)}</h3>
        <p class="lib-card__desc">${esc(p.description)}</p>
        <a class="btn btn--outline btn--sm lib-card__action" href="#/prompts/${encodeURIComponent(p.id)}" aria-label="Открыть конструктор: ${esc(p.title)}">Открыть</a>
      </div>
    </article>`;
  }

  function renderLibrary() {
    const prompt = libraryPrompt();
    $('lib-catalog').hidden = !!prompt;
    $('lib-builder').hidden = !prompt;
    $('topbar-title').textContent = prompt ? prompt.title : 'База промптов';
    document.title = (prompt ? prompt.title + ' · ' : '') + 'База промптов';
    if (prompt) {
      renderLibraryBuilder(prompt);
      return;
    }

    const q = libState.q.trim().toLowerCase();
    const list = LIB.prompts.filter((p) => {
      if (libState.cat && p.category !== libState.cat) return false;
      return [p.title, p.description, p.category, ...p.fields.map((f) => f.label), p.template].join(' ').toLowerCase().includes(q);
    });
    $('lib-cats').innerHTML = [{ n: `Все · ${LIB.prompts.length}`, v: '' }]
      .concat(LIB.categories.map((c) => ({ n: c, v: c })))
      .map((x) => `<button type="button" class="lib-cat" data-lib-cat="${esc(x.v)}" aria-pressed="${(libState.cat || '') === x.v}">${esc(x.n)}</button>`)
      .join('');
    $('lib-grid').innerHTML = list.length
      ? list.map(libraryCard).join('')
      : '<p class="lib-empty">Ничего не нашлось. Попробуйте другое слово или категорию.</p>';
  }

  function renderLibraryBuilder(p) {
    const values = libraryValues(p);
    $('lib-category').textContent = p.category;
    $('lib-title').textContent = p.title;
    $('lib-description').textContent = p.description;
    $('lib-cover').src = p.cover;
    $('lib-fields').innerHTML = p.fields.map((f) => {
      const id = 'lib-f-' + f.id;
      const optional = f.optional ? '<span class="field__opt">необязательно</span>' : '';
      const attributes = `class="input" id="${id}" name="${f.id}"${f.optional ? '' : ' required'}`;
      const placeholder = ` placeholder="${esc(f.placeholder || '')}"`;
      const value = values[f.id] || '';
      let control;
      if (f.type === 'choice') {
        control = `<select ${attributes}>${f.options.map((option) =>
          `<option${value === option ? ' selected' : ''}>${esc(option)}</option>`).join('')}</select>`;
      } else if (f.type === 'area') {
        control = `<textarea ${attributes} rows="${f.rows}"${placeholder}>${esc(value)}</textarea>`;
      } else {
        control = `<input ${attributes} type="text" value="${esc(value)}"${placeholder} />`;
      }
      return `<div class="field"><label class="field__label" for="${id}">${esc(f.label)}${optional}</label>${control}</div>`;
    }).join('');
    renderLibraryResult(p);
  }

  function libraryParts(p) {
    return compile(p.template, p.fields, libraryValues(p));
  }

  function renderLibraryResult(p) {
    const parts = libraryParts(p);
    $('lib-prompt').innerHTML = parts.map(({ type, s }) => type === 'text'
      ? esc(s)
      : `<span class="${type === 'gap' ? 'gap' : 'val'}">${esc(s)}</span>`).join('');
    const missing = new Set(parts.filter((part) => part.type === 'gap').map((part) => part.field)).size;
    $('lib-status').textContent = missing ? `Осталось заполнить: ${missing}` : 'Готов к копированию';
    $('lib-copy').disabled = missing > 0;
  }

  function renderRoleCatalog() {
    const current = role();
    $('role-title').textContent = current.name;
    $('role-description').textContent = current.lead;
    $('catalog-robot').src = robot(current);
    $('topbar-title').textContent = current.name;
    document.title = current.name + ' · Конструктор промптов';

    const groups = new Map();
    for (const t of current.tasks) {
      const section = t.section || '';
      if (!groups.has(section)) groups.set(section, []);
      groups.get(section).push(t);
    }
    $('role-catalog').innerHTML = [...groups].map(([title, tasks]) => `<section class="role-catalog__group">
      ${title ? `<h2 class="section-title">${esc(title)}</h2>` : ''}
      <div class="lib-grid">${tasks.map((t, index) => `<a class="lib-card" href="${hashFor(current.id, t.id)}">
        ${catalogCoverHtml(current.id + '-' + t.id, index)}
        <div class="lib-card__body">
          <h3 class="lib-card__title"><span class="role-catalog__name">${esc(t.title)}</span><span class="role-catalog__arrow" aria-hidden="true">›</span></h3>
          <p class="lib-card__desc">${esc(t.hint)}</p>
        </div>
      </a>`).join('')}</div></section>`).join('');
  }

  function renderAll() {
    renderTree();
    $('sheet').hidden = state.library || state.roleCatalog;
    $('library-sheet').hidden = !state.library;
    $('role-sheet').hidden = !state.roleCatalog || state.library;
    $('library-open').setAttribute('aria-expanded', String(state.library));
    if (state.library) { renderLibrary(); return; }
    if (state.roleCatalog) { renderRoleCatalog(); return; }
    renderTitle();
    renderFields();
    renderPrompt();
    renderModels();
    renderAfter();
    renderTabs();
    renderRules();
  }

  /* ───── Действия ───── */
  function selectTask(roleId, taskId) {
    if (roleId !== state.roleId || taskId !== state.taskId) ui.moreOpen = false;
    state.roleId = roleId;
    state.taskId = taskId;
    state.library = false;
    state.roleCatalog = false;
    ui.otherOpen = {};
    ui.editing = false;
    ui.tab = 'prompt';
    save();
    syncHash();
    renderAll();
  }

  function setValue(fieldId, value) {
    setRaw(fieldId, value);
    save();
    renderPrompt();
    if (isSharedField(fieldId)) renderSharedSummary();
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    }
  }

  let toastTimer;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-on'), 2400);
  }

  function gapsLeft() {
    if (ui.manual[taskKey()] != null) return 0;
    return buildParts(task(), vals()).filter((p) => p.type === 'gap').length;
  }

  async function copyPrompt() {
    const ok = await copyText(currentPromptText());
    const gaps = gapsLeft();
    const check = role().next ? 'сверьтесь с блоком «Что дальше»' : 'откройте вкладку «Проверка»';
    $('copy-status').textContent = !ok
      ? 'Не получилось скопировать автоматически. Выделите текст промпта и скопируйте вручную.'
      : gaps
        ? `Скопировано. Незаполненных мест: ${gaps}, они в квадратных скобках. Когда придёт ответ, ${check}.`
        : `Скопировано. Когда придёт ответ, ${check}.`;
    if (ok) toast('Промпт скопирован');
    return ok;
  }

  /* ───── Меню на узких экранах ───── */
  function setMenu(open) {
    $('side').classList.toggle('is-open', open);
    $('scrim').hidden = !open;
    $('menu-open').setAttribute('aria-expanded', String(open));
    if (open) $('search').focus();
    else if (document.activeElement && $('side').contains(document.activeElement)) $('menu-open').focus();
  }
  const isNarrow = () => window.matchMedia('(max-width: 1100px)').matches;

  /* ───── Адрес страницы: #/роль/задача/тип ───── */
  // Тип есть в адресе у задач с переключателем типов: #/developer/mentoring/grow
  function currentType() {
    const t = task();
    const v = vals()[t.switchField];
    return typeOptions(t).some((o) => o.v === v) ? v : '';
  }
  function hashFor(roleId, taskId, type) {
    return `#/${roleId}/${taskId}${type ? '/' + type : ''}`;
  }
  function syncHash() {
    const h = state.library
      ? '#/prompts' + (libState.id ? '/' + encodeURIComponent(libState.id) : '')
      : state.roleCatalog ? '#/' + state.roleId : hashFor(state.roleId, state.taskId, currentType())
        + (task().typeExamples && vals().exampleSlug ? '/' + vals().exampleSlug : '');
    if (location.hash !== h) history.replaceState(null, '', h);
  }
  function setType(type) {
    const t = task();
    if (!typeOptions(t).some((o) => o.v === type)) return;
    setRaw(t.switchField, type);
    ui.manual[taskKey()] = null;
  }
  function readHash() {
    const library = /^#\/(?:prompts|library)(?:\/([\w-]+))?$/.exec(location.hash);
    if (library) {
      state.library = true;
      state.roleCatalog = false;
      libState.id = LIB.prompts.some((p) => p.id === library[1]) ? library[1] : null;
      return true;
    }
    const m = /^#\/([\w-]+)(?:\/([\w-]+))?(?:\/([\w-]+))?(?:\/([\w-]+))?/.exec(location.hash);
    if (!m || !findRole(m[1])) return false;
    state.library = false;
    state.roleCatalog = !m[2];
    state.roleId = m[1];
    state.taskId = findTask(m[1], m[2]) ? m[2] : findRole(m[1]).tasks[0].id;
    if (m[3]) {
      setType(m[3]);
      if (task().typeExamples && task().typeExamples(vals()).some(item => item.slug === m[4])) setRaw('exampleSlug', m[4]);
    }
    else if (task().typeGroups) {
      setRaw(task().switchField, '');
      ui.typeGroup = '';
    }
    return true;
  }

  /* ───── События ───── */
  function bind() {
    $('tree').addEventListener('click', (e) => {
      const link = e.target.closest('[data-task]');
      const roleBtn = e.target.closest('.role-btn');
      if (link) {
        if (link.dataset.type) {
          state.roleId = link.dataset.role;
          state.taskId = link.dataset.task;
          setType(link.dataset.type);
          ui.query = '';
          $('search').value = '';
        } else if (findTask(link.dataset.role, link.dataset.task)?.typeGroups) {
          state.roleId = link.dataset.role;
          state.taskId = link.dataset.task;
          setRaw(task().switchField, '');
          ui.typeGroup = '';
        }
        selectTask(link.dataset.role, link.dataset.task);
        if (isNarrow()) setMenu(false);
        $('title').scrollIntoView({ block: 'nearest' });
      } else if (roleBtn) {
        ui.query = '';
        $('search').value = '';
        const target = '#/' + roleBtn.dataset.role;
        if (location.hash === target) {
          renderTree();
          $('role-title').focus();
        } else location.hash = target;
        if (isNarrow()) setMenu(false);
      }
    });

    $('search').addEventListener('input', (e) => { ui.query = e.target.value; renderTree(); });
    $('search').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const first = $('tree').querySelector('[data-task]');
      if (first) { first.click(); ui.query = ''; e.target.value = ''; renderTree(); }
    });

    // Размер текста: А / А+ / А++ (запоминается в браузере)
    document.querySelector('.fontsize').addEventListener('click', (e) => {
      const b = e.target.closest('[data-fs]');
      if (!b) return;
      setFontSize(b.dataset.fs);
      try { localStorage.setItem(STORE_KEY + ':fs', b.dataset.fs); } catch (err) { /* не страшно */ }
    });

    $('menu-open').addEventListener('click', () => setMenu(true));
    $('menu-close').addEventListener('click', () => setMenu(false));
    $('scrim').addEventListener('click', () => setMenu(false));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && $('side').classList.contains('is-open')) setMenu(false);
    });

    // Поля задачи и общая карточка роли живут в одной колонке .form
    const fields = document.querySelector('.form');
    fields.addEventListener('change', (e) => {
      if (!e.target.matches('[data-lab-example]')) return;
      setRaw('exampleSlug', e.target.value);
      save();
      syncHash();
      renderFields();
      restoreFocus('[data-lab-example]');
    });
    fields.addEventListener('input', (e) => {
      const f = e.target.dataset.field;
      if (!f) return;
      // Цвет: палитра и код цвета синхронизированы
      if (e.target.type === 'color') {
        const hex = e.target.parentElement.querySelector('[data-hex]');
        if (hex) hex.value = e.target.value.toUpperCase();
      } else if (e.target.dataset.hex !== undefined) {
        if (!/^#[0-9a-f]{6}$/i.test(e.target.value)) return;
        const sw = e.target.parentElement.querySelector('[type="color"]');
        if (sw) sw.value = e.target.value;
      }
      setValue(f, e.target.type === 'color' ? e.target.value.toUpperCase() : e.target.value);
      // Свой вариант в choice: выбранный чип снимается, как только начали вводить текст
      if (e.target.classList.contains('other-input')) {
        const wrap = e.target.closest('[data-field-wrap]');
        if (wrap) wrap.querySelectorAll('[data-choice]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      }
      if (e.target.tagName === 'TEXTAREA') checkArea(f);
      const sum = document.querySelector('#more .more__sum');
      if (sum) {
        const v = vals();
        sum.textContent = moreSummary(formFields(task(), v).filter((x) => x.group === 'more' && visible(x, v)), v);
      }
    });
    // Запоминаем, открыты ли «Дополнительно» и пример, чтобы перерисовка их не сворачивала
    document.addEventListener('toggle', (e) => {
      if (e.target.id === 'more') ui.moreOpen = e.target.open;
      if (e.target.id === 'demo-details') ui.demoOpen = e.target.open;
      if (e.target.id === 'shared-details') ui.sharedOpen = e.target.open;
    }, true);

    // Готовый пример мероприятия: заполняет карточку и детали всех материалов
    fields.addEventListener('click', (e) => {
      const b = e.target.closest('[data-preset]');
      if (!b) return;
      const p = role().shared.presets[+b.dataset.preset];
      applyPreset(p);
      ui.otherOpen = {};
      save();
      renderAll();
      restoreFocus(`[data-preset="${b.dataset.preset}"]`);
      toast(`Заполнено примером ${p.label}`);
    });

    // Шаги промпта: основной, следующий шаг, карточка
    $('variants').addEventListener('click', (e) => {
      const b = e.target.closest('[data-variant]');
      if (!b) return;
      ui.variant = ui.variant || {};
      ui.variant[taskKey()] = b.dataset.variant;
      ui.manual[taskKey()] = null;
      ui.editing = false;
      renderPrompt();
      restoreFocus(`[data-variant="${b.dataset.variant}"]`);
    });

    // «Что дальше»: готовые правки
    $('next').addEventListener('click', async (e) => {
      const chip = e.target.closest('[data-fix]');
      if (chip) {
        ui.fix = ui.fix || {};
        const i = +chip.dataset.fix;
        ui.fix[taskKey()] = ui.fix[taskKey()] === i ? null : i;
        ui.fixSlots = [];
        renderNext();
        restoreFocus(`[data-fix="${i}"]`);
        return;
      }
      if (e.target.closest('#fix-copy')) {
        const fix = role().next.fixes[ui.fix[taskKey()]];
        const text = followFill(partsToText(buildParts(task(), vals(), fix.q)), ui.fixSlots || []);
        if (await copyText(text)) toast(/\[[^\]]+\]/.test(text) ? 'Скопировано. Замените слова в скобках своими.' : 'Правка скопирована — отправьте её в тот же чат.');
      }
    });
    $('next').addEventListener('input', (e) => {
      const j = e.target.dataset.fixSlot;
      if (j === undefined) return;
      ui.fixSlots = ui.fixSlots || [];
      ui.fixSlots[+j] = e.target.value;
      const fix = role().next.fixes[ui.fix[taskKey()]];
      $('fix-text').innerHTML = followHtml(partsToText(buildParts(task(), vals(), fix.q)), ui.fixSlots);
    });

    // Клик по пустому месту в промпте ведёт к нужному полю
    $('prompt').addEventListener('click', (e) => {
      const g = e.target.closest('[data-gap]');
      if (!g) return;
      const wrap = document.querySelector(`[data-field-wrap="${g.dataset.gap}"]`);
      if (!wrap) return;
      const more = wrap.closest('details');
      if (more && !more.open) more.open = true;
      wrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const target = wrap.querySelector('input, textarea, button');
      if (target) setTimeout(() => target.focus({ preventScroll: true }), 300);
      wrap.classList.remove('flash');
      void wrap.offsetWidth;
      wrap.classList.add('flash');
    });
    fields.addEventListener('click', (e) => {
      const pick = e.target.closest('[data-pick-group], [data-pick-type], [data-pick-back]');
      if (pick) {
        const t = task();
        const { pickGroup, pickType, pickBack } = pick.dataset;
        if (pickType) setType(pickType);
        else {
          const current = vals()[t.switchField];
          ui.typeGroup = pickGroup || (pickBack === 'types'
            ? t.typeGroups.find((group) => group.games.some((game) => game.id === current))?.id
            : '');
          setRaw(t.switchField, '');
          ui.manual[taskKey()] = null;
        }
        syncHash();
        save();
        renderFields();
        renderPrompt();
        restoreFocus(pickType ? '#f-topic' : '.type-picker button');
        return;
      }
      if (task().typeExamples && e.target.closest('[data-fill-type-example], [data-undo-example]')) {
        const draft = taskBucket();
        const examples = task().typeExamples(draft);
        const example = examples.find(item => item.slug === draft.exampleSlug) || examples[0];
        const undo = !!e.target.closest('[data-undo-example]');
        const { type, exampleSlug, beforeExample, ...fields } = draft;
        const values = undo ? beforeExample : Object.fromEntries(task().fields.filter(f => f.id !== 'type' && example[f.id] !== undefined).map(f => [f.id, example[f.id]]));
        if (!values) return;
        const previous = { ...fields };
        for (const key of Object.keys(fields)) delete draft[key];
        Object.assign(draft, values);
        if (undo) delete draft.beforeExample;
        else draft.beforeExample = previous;
        ui.manual[taskKey()] = null;
        save();
        renderFields();
        renderPrompt();
        restoreFocus('[data-fill-type-example]');
        toast(undo ? 'Ваши поля восстановлены' : 'Данные примера вставлены');
        return;
      }
      if (e.target.closest('[data-fill-type-example]')) {
        const v = vals();
        const example = task().exampleData(v);
        for (const [id, value] of Object.entries(example)) {
          if (!filled(v[id])) setRaw(id, value);
        }
        ui.manual[taskKey()] = null;
        save();
        renderFields();
        renderPrompt();
        restoreFocus(task().exampleData ? '#f-content' : '[data-fill-type-example]');
        toast('Свободные поля заполнены примером');
        return;
      }
      const draft = e.target.closest('[data-draft]');
      if (draft) {
        ui.variant = ui.variant || {};
        ui.variant[taskKey()] = draft.dataset.draft;
        ui.manual[taskKey()] = null;
        ui.editing = false;
        ui.tab = 'prompt';
        renderTabs();
        renderPrompt();
        $('panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
        toast('Открыт промпт-черновик: отправьте его, проверьте ответ и вставьте в поле');
        return;
      }
      const chip = e.target.closest('[data-choice]');
      const multi = e.target.closest('[data-multi]');
      const v = vals();
      if (chip) {
        const id = chip.dataset.choice;
        const isSwitch = id === task().switchField;
        // Повторный клик снимает выбор, кроме поля-переключателя шаблона
        setValue(id, v[id] === chip.dataset.value && !isSwitch ? '' : chip.dataset.value);
        if (isSwitch) { ui.manual[taskKey()] = null; syncHash(); }
        renderFields();
        renderPrompt();
        restoreFocus(`[data-choice="${id}"][data-value="${cssEsc(chip.dataset.value)}"]`);
      } else if (multi) {
        const id = multi.dataset.multi;
        const list = Array.isArray(v[id]) ? v[id].slice() : [];
        const val = multi.dataset.value;
        const i = list.indexOf(val);
        if (i >= 0) list.splice(i, 1); else list.push(val);
        setValue(id, list);
        renderFields();
        restoreFocus(`[data-multi="${id}"][data-value="${cssEsc(val)}"]`);
      }
    });

    $('download-task').addEventListener('click', () => {
      const file = task().download(vals());
      if (file.missing) {
        $('f-' + file.missing).focus();
        toast(file.hint);
        return;
      }
      const url = URL.createObjectURL(new Blob([file.html], { type: 'text/html;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      toast('Рабочий лист скачивается');
    });

    $('clear-fields').addEventListener('click', () => {
      // Выбранный тип задачи остаётся: очищаются только поля
      const sw = task().switchField;
      const type = sw ? taskBucket()[sw] : undefined;
      if (task().separateTypeDrafts) delete bucket(taskKey()).drafts[type];
      else state.values[taskKey()] = type !== undefined ? { [sw]: type } : {};
      // Карточка роли («Мероприятие», «Кто пишет») общая для всех задач — очищаем и её
      if (role().shared && !task().sharedForm) state.values[sharedKey()] = {};
      ui.otherOpen = {};
      ui.manual[taskKey()] = null;
      save();
      renderFields();
      renderPrompt();
      toast(task().sharedForm ? 'Поля задачи очищены' : 'Поля очищены');
    });

    $('edit-toggle').addEventListener('click', () => {
      ui.editing = !ui.editing;
      if (ui.editing) $('prompt-edit').value = currentPromptText();
      renderPrompt();
      if (ui.editing) $('prompt-edit').focus();
    });
    $('prompt-edit').addEventListener('input', (e) => {
      ui.manual[taskKey()] = e.target.value;
      $('edit-reset').hidden = false;
      $('status').className = 'pill pill--manual';
      $('status').textContent = 'Изменён вручную';
    });
    $('edit-reset').addEventListener('click', () => {
      ui.manual[taskKey()] = null;
      ui.editing = false;
      renderPrompt();
    });

    // Вкладки панели: клик и стрелки
    const tabIds = ['prompt', 'check', 'follow'];
    tabIds.forEach((id) => $('tab-' + id).addEventListener('click', () => { ui.tab = id; renderTabs(); }));
    document.querySelector('.tabs').addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const i = tabIds.indexOf(ui.tab);
      ui.tab = tabIds[(i + (e.key === 'ArrowRight' ? 1 : tabIds.length - 1)) % tabIds.length];
      renderTabs();
      $('tab-' + ui.tab).focus();
    });

    $('models').addEventListener('click', (e) => {
      const b = e.target.closest('[data-model]');
      if (!b) return;
      state.modelId = b.dataset.model;
      save();
      renderModels();
      renderPrompt(); // промпт и подсказки зависят от нейросети (карточка в проекте или в чате)
      restoreFocus(`[data-model="${state.modelId}"]`);
    });

    $('copy').addEventListener('click', async () => {
      const ok = await copyPrompt();
      if (!ok) return;
      const b = $('copy');
      b.textContent = 'Скопировано';
      b.classList.add('is-done');
      setTimeout(() => { b.classList.remove('is-done'); b.textContent = copyLabel(); }, 1800);
    });
    // Ссылка открывается сама (target=_blank), промпт копируем в момент клика
    $('copy-open').addEventListener('click', () => { copyPrompt(); });

    $('checks').addEventListener('change', (e) => {
      const i = e.target.dataset.check;
      if (i === undefined) return;
      ui.checked[taskKey()][i] = e.target.checked;
      renderCheckCount();
    });

    $('followups').addEventListener('input', (e) => {
      const i = e.target.dataset.fu;
      if (i === undefined) return;
      const fu = ui.fu[taskKey()];
      fu[i] = fu[i] || [];
      fu[i][+e.target.dataset.slot] = e.target.value;
      $('fu-text-' + i).innerHTML = followHtml(task().followups[+i].text, fu[i]);
    });
    $('followups').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-follow]');
      if (!b) return;
      const i = +b.dataset.follow;
      const text = followFill(task().followups[i].text, (ui.fu[taskKey()] || {})[i] || []);
      const ok = await copyText(text);
      if (ok) {
        toast(/\[[^\]]+\]/.test(text) ? 'Скопировано. Замените слова в скобках своими.' : 'Скопировано. Отправьте в тот же чат.');
        b.textContent = 'Скопировано';
        setTimeout(() => { b.textContent = 'Копировать'; }, 1600);
      }
    });

    window.addEventListener('hashchange', () => {
      const previous = taskKey();
      if (!readHash()) return;
      if (taskKey() !== previous) ui.moreOpen = false;
      ui.otherOpen = {};
      ui.editing = false;
      ui.tab = 'prompt';
      save();
      syncHash();
      renderAll();
      if (state.roleCatalog) $('role-title').focus();
      else if (state.library && libState.id) $('lib-title').focus();
      else if (state.library) $('lib-search').focus();
    });

    // База промптов
    $('library-count').textContent = String(LIB.prompts.length);
    $('library-open').addEventListener('click', () => {
      location.hash = '#/prompts';
      if (isNarrow()) setMenu(false);
    });
    $('lib-search').addEventListener('input', (e) => { libState.q = e.target.value; renderLibrary(); });
    $('lib-cats').addEventListener('click', (e) => {
      const b = e.target.closest('[data-lib-cat]');
      if (!b) return;
      libState.cat = b.dataset.libCat || null;
      renderLibrary();
      restoreFocus(`[data-lib-cat="${cssEsc(b.dataset.libCat)}"]`);
    });
    $('lib-fields').addEventListener('submit', (e) => e.preventDefault());
    $('lib-fields').addEventListener('input', (e) => {
      const p = libraryPrompt();
      if (!p || !p.fields.some((f) => f.id === e.target.name)) return;
      bucket(libraryKey(p))[e.target.name] = e.target.value;
      save();
      renderLibraryResult(p);
    });
    $('lib-reset').addEventListener('click', () => {
      const p = libraryPrompt();
      if (!p) return;
      delete state.values[libraryKey(p)];
      save();
      renderLibraryBuilder(p);
      $('lib-fields').querySelector('input, select, textarea')?.focus();
    });
    $('lib-copy').addEventListener('click', async () => {
      const p = libraryPrompt();
      if (!p) return;
      const parts = libraryParts(p);
      if (parts.some((part) => part.type === 'gap')) return;
      toast(await copyText(partsToText(parts)) ? 'Промпт скопирован' : 'Не удалось скопировать');
    });
  }

  function setFontSize(fs) {
    document.documentElement.dataset.fs = fs;
    document.querySelectorAll('.fontsize [data-fs]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fs === fs)));
  }

  function cssEsc(s) { return window.CSS && CSS.escape ? CSS.escape(s) : s.replace(/"/g, '\\"'); }
  function restoreFocus(sel) {
    const el = document.querySelector(sel);
    if (el) el.focus();
  }

  /* ───── Запуск ───── */
  const embedded = new URLSearchParams(location.search).get('embed') === '1' || window.self !== window.top;
  if (embedded) document.documentElement.classList.add('is-embed');

  load();
  try { setFontSize(localStorage.getItem(STORE_KEY + ':fs') || '0'); } catch (e) { setFontSize('0'); }
  readHash();
  syncHash();
  bind();
  renderAll();
})();
