/* Одна сборка промпта для конструктора и учебных примеров. */
(function () {
  'use strict';

  const filled = (v) => (Array.isArray(v) ? v.length > 0 : typeof v === 'string' && v.trim() !== '');

  // Поле с showIf видно, только когда другое поле имеет одно из значений
  const visible = (f, v) => !f.showIf || f.showIf.in.includes(v[f.showIf.field]);
  const capFirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function show(v, f) {
    if (f && f.list) {
      const items = Array.isArray(v) ? v : String(v).split('\n').map((x) => x.trim().replace(/^[-–—•]\s*/, '')).filter(Boolean);
      return items.map((x) => '— ' + capFirst(x) + (/[.!?…]$/.test(x) ? '' : '.')).join('\n');
    }
    return Array.isArray(v) ? v.join(', ') : String(v).trim();
  }

  // Значение поля для промпта. У поля с несколькими вариантами и «Своим вариантом» (multi + other)
  // вписанный текст хранится отдельно (id + 'Own') и добавляется к отмеченным вариантам.
  function fieldValue(f, v) {
    if (f.type !== 'multi' || !f.other) return v[f.id];
    const own = String(v[f.id + 'Own'] || '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
    return (Array.isArray(v[f.id]) ? v[f.id] : []).concat(own);
  }

  // Список кусочков: обычный текст, подставленное значение или незаполненное место.
  // Вставка {имя} — поле задачи или карточки, либо вычисляемая вставка роли (role.tokens).
  function compile(template, fields, v, tokens = {}, env = {}) {
    const byId = {};
    fields.forEach((f) => { byId[f.id] = f; });
    const has = (id) => byId[id] && visible(byId[id], v) && filled(fieldValue(byId[id], v));
    const lines = [];
    template.split('\n').forEach((line) => {
      const cond = /^\?(\w+)(?: (.*))?$/.exec(line);
      if (cond) {
        if (!has(cond[1])) return;
        line = cond[2] || '';
      }
      lines.push(line);
    });
    const parts = [];
    lines.join('\n').split(/(\{\w+\})/).forEach((chunk) => {
      const m = /^\{(\w+)\}$/.exec(chunk);
      if (m && !byId[m[1]] && tokens[m[1]]) {
        const s = tokens[m[1]](v, env);
        if (s) parts.push({ type: 'val', s });
        return;
      }
      if (!m || !byId[m[1]]) { if (chunk) parts.push({ type: 'text', s: chunk }); return; }
      const f = byId[m[1]];
      if (!visible(f, v)) return;
      const fv = fieldValue(f, v);
      if (filled(fv)) parts.push({ type: 'val', s: show(fv, f) });
      else parts.push({ type: 'gap', s: '[' + f.label.toLowerCase() + ']', field: f.id });
    });
    return parts;
  }

  window.PROMPT_TEMPLATE = { compile, filled, visible, show, capFirst };
})();
