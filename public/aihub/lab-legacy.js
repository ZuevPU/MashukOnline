/* Предметные установки базовой коллекции. */
(() => {
  'use strict';
  const model = document.getElementById('model');
  const controlsSlot = document.getElementById('controls');
  const analysis = document.getElementById('analysis');
  const result = document.getElementById('result');
  const ink = '#143b69';
  const blue = '#2f6cb0';
  const red = '#b8352e';
  const number = (n, digits = 2) => new Intl.NumberFormat('ru', { maximumFractionDigits: digits }).format(n);
  const report = (message) => { result.textContent = message; };

  function node(tag, text = '', parent = model, className = '') {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    parent.append(element);
    return element;
  }

  function button(parent, label, action, secondary = false) {
    const element = node('button', label, parent, secondary ? 'secondary' : '');
    element.type = 'button';
    element.addEventListener('click', action);
    return element;
  }

  let fieldCount = 0;
  function field(parent, label, kind = 'input') {
    const wrap = node('div', '', parent, 'field');
    const title = node('label', label, wrap);
    const input = node(kind, '', wrap);
    input.id = 'lab-field-' + ++fieldCount;
    title.htmlFor = input.id;
    return input;
  }

  function panel(title, parent = analysis) {
    const element = node('section', '', parent, 'panel');
    node('h2', title, element);
    return element;
  }

  function range(parent, label, min, max, step, value, unit, update) {
    const wrap = node('label', '', parent, 'field');
    const text = node('span', '', wrap);
    const input = node('input', '', wrap);
    input.type = 'range';
    Object.assign(input, { min, max, step, value });
    const refresh = () => { text.textContent = label + ': ' + number(+input.value) + unit; };
    input.addEventListener('input', () => { refresh(); update(); });
    refresh();
    return {
      get value() { return +input.value; },
      set(value) { input.value = value; refresh(); },
      reset() { input.value = value; refresh(); },
    };
  }

  function toggle(parent, label, checked, update) {
    const wrap = node('label', '', parent);
    const input = node('input', '', wrap);
    input.type = 'checkbox';
    input.checked = checked;
    wrap.append(' ' + label);
    input.addEventListener('change', update);
    return input;
  }

  function canvas(label, parent = model, height = 320) {
    const element = node('canvas', '', parent);
    element.width = 620;
    element.height = height;
    element.setAttribute('role', 'img');
    element.setAttribute('aria-label', label);
    return element.getContext('2d');
  }

  function line(ctx, a, b, color = ink, width = 2) {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function dot(ctx, x, y, color = blue, radius = 5) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function label(ctx, text, x, y) {
    ctx.fillStyle = ink;
    ctx.font = '18px system-ui';
    ctx.fillText(text, x, y);
  }

  function transport(controls, step, reset) {
    let timer;
    const stop = () => {
      clearInterval(timer);
      timer = undefined;
      auto.textContent = 'Авто';
    };
    button(controls, 'Шаг', () => { stop(); step(); });
    const auto = button(controls, 'Авто', () => {
      if (timer) { stop(); return; }
      auto.textContent = 'Пауза';
      timer = setInterval(() => { if (step() === false) stop(); }, 520);
    }, true);
    button(controls, 'Сброс', () => { stop(); reset(); }, true);
    return stop;
  }

  function pendulum() {
    node('h2', 'Установка', model);
    const ctx = canvas('Маятник с вертикальной линией равновесия и отмеченной длиной нити.');
    node('p', 'Длина отсчитывается от точки подвеса до центра груза.', model, 'sheet-caption');
    node('h2', 'Длина нити', controlsSlot);
    const length = range(controlsSlot, 'Длина L', .5, 2, .1, 1, ' м', update);
    const presets = node('div', '', controlsSlot, 'row');
    for (const value of [1, 2]) button(presets, value + ' м', () => { length.set(value); update(); }, true);
    const readings = node('p', '', controlsSlot, 'cue');
    const actions = node('div', '', controlsSlot, 'row');

    const curve = panel('Как меняется период');
    const chart = canvas('Зависимость периода от длины, текущий результат отмечен цветом.', curve);
    const trend = node('p', '', curve, 'sheet-caption');
    const journal = panel('Сравнение 1 и 2 м');
    const table = node('table', '', journal);
    const heading = node('tr', '', node('thead', '', table));
    for (const text of ['Длина L, м', 'Период T, с']) node('th', text, heading).scope = 'col';
    const marks = new Map();
    const body = node('tbody', '', table);
    for (const value of [1, 2]) {
      const row = node('tr', '', body);
      node('th', String(value), row).scope = 'row';
      marks.set(value, node('td', 'Не записан', row));
    }
    const feedback = node('p', 'Выберите одну из двух длин и запишите её период. Затем повторите для второй.', journal);
    const question = field(journal, 'Во сколько раз увеличился период?', 'select');
    for (const choice of ['Выберите ответ', 'Примерно в 1,4 раза', 'Ровно в 2 раза', 'Период не изменился']) node('option', choice, question);
    question.disabled = true;
    const explanation = node('p', '', journal);
    explanation.setAttribute('role', 'status');
    question.addEventListener('change', () => {
      explanation.textContent = question.selectedIndex === 0 ? '' : question.selectedIndex === 1
        ? 'Верно. Длина удвоилась, а период вырос в √2 раза: период пропорционален квадратному корню из длины.'
        : 'Разделите записанный период при 2 м на период при 1 м и сравните с вариантами.';
    });

    const period = (meters) => 2 * Math.PI * Math.sqrt(meters / 9.81);
    const captured = new Set();
    let frame = 0;
    let elapsed = 0;
    let lastTime = 0;

    function draw() {
      ctx.clearRect(0, 0, 620, 320);
      const angle = .25 * Math.cos(elapsed * 2 * Math.PI / period(length.value));
      const size = 52 + length.value * 97;
      const pivot = [310, 49];
      const end = [310 + Math.sin(angle) * size, 49 + Math.cos(angle) * size];
      for (let y = 75; y < 300; y += 27) line(ctx, [70, y], [550, y], '#e0e8f1', 1);
      ctx.setLineDash([7, 6]);
      line(ctx, pivot, [310, 302], '#637995', 1.5);
      ctx.setLineDash([]);
      line(ctx, [250, 30], [370, 30], ink, 6);
      line(ctx, [310, 30], pivot, ink, 4);
      line(ctx, pivot, end, ink, 3);
      dot(ctx, 310, 49, ink, 5);
      dot(ctx, ...end, blue, 16);
      dot(ctx, end[0] - 5, end[1] - 5, '#c7e6f8', 4);
      label(ctx, 'L = ' + number(length.value) + ' м', 55, 47);
      label(ctx, 'линия равновесия', 410, 230);
    }

    function drawCurve() {
      chart.clearRect(0, 0, 620, 320);
      const x = (meters) => 70 + (meters - .5) / 1.5 * 490;
      const y = (seconds) => 265 - (seconds - 1) * 108;
      line(chart, [70, 49], [70, 265]);
      line(chart, [70, 265], [560, 265]);
      for (const seconds of [1, 1.5, 2, 2.5, 3]) {
        line(chart, [70, y(seconds)], [560, y(seconds)], '#cdd9e6', 1);
        label(chart, number(seconds), 32, y(seconds) + 5);
      }
      for (const meters of [.5, 1, 1.5, 2]) label(chart, number(meters), x(meters) - 10, 290);
      label(chart, 'T, с', 15, 38);
      label(chart, 'L, м', 566, 290);
      chart.beginPath();
      for (let i = 0; i <= 60; i++) {
        const meters = .5 + i * .025;
        if (i) chart.lineTo(x(meters), y(period(meters)));
        else chart.moveTo(x(meters), y(period(meters)));
      }
      chart.strokeStyle = blue;
      chart.lineWidth = 3;
      chart.stroke();
      dot(chart, x(length.value), y(period(length.value)), red, 8);
    }

    function update() {
      const value = period(length.value);
      readings.textContent = 'Период T = ' + number(value) + ' с · g = 9,81 м/с²';
      trend.textContent = 'Текущая точка: ' + number(length.value) + ' м → ' + number(value) + ' с.';
      record.disabled = !marks.has(length.value);
      draw();
      drawCurve();
    }

    function tick(now) {
      if (lastTime) elapsed += (now - lastTime) / 1000;
      lastTime = now;
      draw();
      frame = requestAnimationFrame(tick);
    }

    function pause() {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      play.textContent = 'Запустить';
    }

    const play = button(actions, 'Запустить', () => {
      if (frame) { pause(); return; }
      play.textContent = 'Пауза';
      frame = requestAnimationFrame(tick);
    });
    const record = button(actions, 'Записать период', () => {
      captured.add(length.value);
      marks.get(length.value).textContent = number(period(length.value));
      question.disabled = captured.size !== 2;
      feedback.textContent = captured.size === 2
        ? 'Оба периода записаны. Разделите большее значение на меньшее.'
        : 'Период для ' + number(length.value) + ' м записан. Теперь измерьте при другой длине.';
      report('Записано: ' + length.value + ' м → ' + number(period(length.value)) + ' с.');
    }, true);
    button(actions, 'Сброс', () => {
      pause();
      elapsed = 0;
      length.reset();
      captured.clear();
      for (const name of marks.values()) name.textContent = 'Не записан';
      question.selectedIndex = 0;
      question.disabled = true;
      explanation.textContent = '';
      feedback.textContent = 'Выберите одну из двух длин и запишите её период. Затем повторите для второй.';
      report('Исходная длина восстановлена: 1 м.');
      update();
    }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    update();
  }

  function experiment() {
    node('h2', 'Стенд с резистором', model);
    const circuit = canvas('Замкнутый контур с идеальным источником, резистором и амперметром.', model, 158);
    function drawCircuit(voltage) {
      circuit.clearRect(0,0,620,158);
      for (const [a,b] of [[[93,50],[235,50]],[[321,50],[497,50]],[[497,50],[497,116]],[[497,116],[93,116]],[[93,116],[93,88]],[[93,50],[93,76]]]) line(circuit,a,b,ink,3);
      line(circuit,[80,76],[106,76],ink,3); line(circuit,[85,88],[101,88],ink,4);
      circuit.fillStyle='#bed9e6'; circuit.fillRect(235,35,86,30); circuit.strokeStyle=ink; circuit.strokeRect(235,35,86,30);
      dot(circuit,409,50,'#fff',19); circuit.strokeStyle=ink; circuit.lineWidth=2; circuit.stroke();
      label(circuit,'А',403,56); label(circuit,'10 Ом',250,57); label(circuit,number(voltage)+' В',27,89);
      label(circuit,number(voltage/10)+' А',383,97);
    }
    const ctx = canvas('График тока от напряжения. Синяя линия — расчёт, красные точки — журнал.');
    node('p', 'Синяя линия — расчёт I = U/R. Красные точки — записанные виртуальные опыты.', model, 'sheet-caption');
    node('h2', 'Параметры опыта', controlsSlot);
    node('p', 'Сопротивление R = 10 Ом во всех опытах.', controlsSlot, 'cue');
    const volts = range(controlsSlot, 'Напряжение U', 0, 10, 1, 2, ' В', update);
    const hypothesis = field(controlsSlot, 'Ваш прогноз', 'textarea');
    hypothesis.rows = 2;
    hypothesis.placeholder = 'Как изменится ток, если напряжение удвоить?';
    const actions = node('div', '', controlsSlot, 'row');

    const journal = panel('Журнал опытов');
    const table = node('table', '', journal);
    const heading = node('tr', '', node('thead', '', table));
    for (const text of ['Опыт', 'U, В', 'I, А', 'I по формуле, А']) node('th', text, heading).scope = 'col';
    const rows = node('tbody', '', table);
    const reflection = panel('Сравните с теорией');
    const evidence = node('p', 'Запишите опыты при 2, 4 и 6 В, затем сравните данные с синей линией.', reflection);
    const answer = field(reflection, 'Что видно на графике?', 'select');
    for (const option of ['Выберите ответ', 'Ток растёт пропорционально напряжению', 'Ток остаётся постоянным', 'При удвоении напряжения ток уменьшается']) node('option', option, answer);
    answer.disabled = true;
    const verdict = node('p', '', reflection);
    verdict.setAttribute('role', 'status');
    answer.addEventListener('change', () => {
      verdict.textContent = answer.selectedIndex === 0 ? '' : answer.selectedIndex === 1
        ? 'Верно. При постоянном сопротивлении ток увеличивается во столько же раз, что и напряжение.'
        : 'Сравните опыт при 2 В с опытом при 4 В. Что стало с током?';
    });

    const samples = [];
    const current = (value) => value / 10;
    function update() {
      drawCircuit(volts.value);
      ctx.clearRect(0, 0, 620, 320);
      const x = (voltage) => 65 + voltage * 49;
      const y = (amps) => 262 - amps * 207;
      for (let value = 0; value <= 10; value += 2) {
        line(ctx, [65, y(value / 10)], [555, y(value / 10)], '#d5e0ec', 1);
        label(ctx, number(value / 10), 23, y(value / 10) + 6);
        label(ctx, String(value), x(value) - 8, 285);
      }
      line(ctx, [65, 50], [65, 262]);
      line(ctx, [65, 262], [555, 262]);
      line(ctx, [65, 262], [555, 55], blue, 3);
      label(ctx, 'I, А', 18, 32);
      label(ctx, 'U, В', 566, 284);
      for (const voltage of samples) dot(ctx, x(voltage), y(current(voltage)), red, 7);
      dot(ctx, x(volts.value), y(current(volts.value)), ink, 4);
      report('Текущий опыт: ' + number(volts.value) + ' В → ' + number(current(volts.value)) + ' А. В журнале: ' + samples.length + '.');
      if ([2, 4, 6].every((value) => samples.includes(value))) {
        evidence.textContent = 'Три контрольных точки получены: 0,20 А; 0,40 А; 0,60 А. Все они лежат на линии для 10 Ом.';
        answer.disabled = false;
      }
    }
    button(actions, 'Записать опыт', () => {
      const voltage = volts.value;
      samples.push(voltage);
      const row = node('tr', '', rows);
      for (const value of [samples.length, voltage, current(voltage), current(voltage)]) node('td', number(value), row);
      update();
    });
    button(actions, 'Сброс', () => {
      samples.length = 0;
      rows.replaceChildren();
      hypothesis.value = '';
      volts.reset();
      answer.disabled = true;
      answer.selectedIndex = 0;
      verdict.textContent = '';
      evidence.textContent = 'Запишите опыты при 2, 4 и 6 В, затем сравните данные с синей линией.';
      update();
    }, true);
    update();
  }

  function sorter() {
    const initial = [5, 2, 4, 1, 3];
    node('h2', 'Порядок элементов', model);
    const strip = node('ol', '', model, 'sort-bars');
    strip.setAttribute('aria-label', 'Текущий порядок чисел');
    const forecast = field(controlsSlot, 'Какая пара поменяется первой?', 'select');
    for (const value of ['Выберите пару', '5 и 2', '4 и 1', '1 и 3']) node('option', value, forecast);
    const actions = node('div', '', controlsSlot, 'row');
    const history = panel('Ход сортировки');
    const log = node('ol', '', history, 'step-log');
    let values, pass, index, comparisons, swaps;
    function display(active = []) {
      strip.replaceChildren();
      values.forEach((value, i) => {
        const item = node('li', String(value), strip, active.includes(i) ? 'pair-active' : '');
        item.style.setProperty('--value', String(value));
      });
      report('Проход: ' + Math.min(pass + 1, initial.length - 1) + ' · сравнений: ' + comparisons + ' · обменов: ' + swaps
        + (pass === values.length - 1 ? ' · Сортировка завершена.' : ''));
    }
    function step() {
      if (pass === values.length - 1) return false;
      const pair = [index, index + 1];
      const [left, right] = pair.map((i) => values[i]);
      if (!comparisons && forecast.selectedIndex > 0) node('li', forecast.selectedIndex === 1
        ? 'Прогноз верный: первой меняется пара 5 и 2.'
        : 'Первое сравнение начинается с левого края. Сначала меняются 5 и 2.', log);
      comparisons++;
      if (left > right) {
        [values[index], values[index + 1]] = [right, left];
        swaps++;
      }
      node('li', left + ' и ' + right + ': ' + (left > right ? 'меняем местами.' : 'оставляем на месте.'), log);
      index++;
      if (index >= values.length - pass - 1) { pass++; index = 0; }
      display(pair);
      return pass < values.length - 1;
    }
    function reset() {
      values = initial.slice();
      pass = 0; index = 0; comparisons = 0; swaps = 0;
      forecast.selectedIndex = 0;
      log.replaceChildren();
      display();
    }
    transport(actions, step, reset);
    reset();
  }

  function binary() {
    node('h2', 'Разряды числа', model);
    node('p', 'Нажмите на лампочку, чтобы изменить её состояние. Включённая лампочка добавляет свой вес.', model, 'sheet-caption');
    const strip = node('div', '', model, 'row strip digits');
    const equation = node('p', '', model, 'cue');
    node('h2', 'Проверка числа', controlsSlot);
    const task = node('p', '', controlsSlot);
    const actions = node('div', '', controlsSlot, 'row');
    const bits = [8, 4, 2, 1].map((weight) => {
      const element = button(strip, String(weight), () => {
        element.setAttribute('aria-pressed', String(element.getAttribute('aria-pressed') === 'false'));
        update();
      });
      element.setAttribute('aria-label', 'Лампочка ' + weight);
      element.setAttribute('aria-pressed', 'false');
      element.classList.add('bit');
      return { weight, element };
    });
    let target = 10;
    const current = () => bits.map(({ element }) => element.getAttribute('aria-pressed') === 'true' ? 1 : 0);
    function update(check = false) {
      const states = current();
      const active = bits.filter((_, i) => states[i]).map(({ weight }) => weight);
      const sum = active.reduce((total, weight) => total + weight, 0);
      task.textContent = 'Соберите ' + target + ' и проверьте ответ.';
      equation.textContent = states.join('') + '₂ = ' + (active.length ? active.join(' + ') : '0') + ' = ' + sum + '₁₀';
      if (!check) report('Включено лампочек: ' + active.length + '. Значение: ' + sum + '.');
      else if (sum === target) report('Верно. Число ' + target + ' собрано из весов ' + active.join(' и ') + '.');
      else report('Сейчас ' + sum + '. Чтобы получить ' + target + ', измените сумму на ' + (target > sum ? '+' : '−') + Math.abs(target - sum) + '.');
    }
    button(actions, 'Проверить', () => update(true));
    button(actions, 'Другое число', () => { target = target === 10 ? 7 : 10; update(); }, true);
    button(actions, 'Сбросить лампочки', () => { target = 10; bits.forEach(({ element }) => element.setAttribute('aria-pressed', 'false')); update(); }, true);
    update();
  }

  function circuit() {
    node('h2', 'Контур цепи', model);
    const ctx = canvas('Виртуальная модель замкнутой цепи с источником, выключателем и лампой.');
    node('p', 'Синий контур показывает замкнутую цепь, в которой горит лампа. Используется условная схема.', model, 'sheet-caption');
    node('h2', 'Соберите установку', controlsSlot);
    const options = node('div', '', controlsSlot, 'toolbar');
    const source = toggle(options, 'Источник', false, draw);
    const wire = toggle(options, 'Провода', false, draw);
    const lamp = toggle(options, 'Лампа', false, draw);
    const closed = toggle(options, 'Выключатель закрыт', false, draw);
    const actions = node('div', '', controlsSlot, 'row');
    button(actions, 'Проверить схему', draw);
    button(actions, 'Разобрать', () => {
      for (const control of [source, wire, lamp, closed]) control.checked = false;
      draw();
    }, true);
    function draw() {
      ctx.clearRect(0, 0, 620, 320);
      const powered = source.checked && wire.checked && lamp.checked && closed.checked;
      const stroke = powered ? blue : '#657c92';
      if (!wire.checked) ctx.setLineDash([7, 7]);
      for (const pair of [
        [[105, 80], [244, 80]], [[321, 80], [514, 80]], [[514, 80], [514, 135]],
        [[514, 185], [514, 241]], [[514, 241], [330, 241]], [[275, 241], [105, 241]], [[105, 241], [105, 80]],
      ]) line(ctx, ...pair, stroke, 3);
      ctx.setLineDash([]);
      dot(ctx, 244, 80, ink);
      dot(ctx, 321, 80, ink);
      line(ctx, [244, 80], closed.checked ? [321, 80] : [309, 44], ink, 3);
      label(ctx, 'Выключатель', 215, 27);
      if (source.checked) {
        line(ctx, [295, 216], [295, 266], ink, 4);
        line(ctx, [310, 225], [310, 257], ink, 4);
        line(ctx, [275, 241], [295, 241], stroke, 3);
        line(ctx, [310, 241], [330, 241], stroke, 3);
        label(ctx, '+', 268, 211);
        label(ctx, '−', 320, 211);
      }
      label(ctx, 'Источник', 260, 295);
      if (lamp.checked) {
        dot(ctx, 514, 160, powered ? '#ffc34f' : '#c8d3dd', 26);
        line(ctx, [503, 150], [525, 172], ink);
        line(ctx, [503, 172], [525, 150], ink);
      }
      label(ctx, 'Лампа', 425, 163);
      const missing = [
        [source, 'источник питания'], [wire, 'провода'], [lamp, 'лампу'], [closed, 'закрытый выключатель'],
      ].filter(([item]) => !item.checked).map(([, name]) => name);
      report(powered ? 'Цепь замкнута: лампа горит.' : 'Лампа не горит. Проверьте: ' + missing.join(', ') + '.');
    }
    draw();
  }

  function scene3d(graph = false) {
    node('h2', graph ? 'Пространственная сеть' : 'Куб и плоскость', model);
    const ctx = canvas(graph ? 'Пространственный граф команды' : 'Проволочная модель куба и горизонтальное сечение');
    node('p', graph
      ? 'Синий — координация, красный — проверка. Связи выбранного узла выделены толще.'
      : 'Голубой квадрат — сечение горизонтальной плоскостью z = h. Перетащите модель мышью или используйте ползунки.', model, 'sheet-caption');
    node('h2', graph ? 'Узлы и связи' : 'Ориентация модели', controlsSlot);
    const yaw = range(controlsSlot, 'Поворот', -180, 180, 5, 35, '°', draw);
    const pitch = range(controlsSlot, 'Наклон', -75, 75, 5, 25, '°', draw);
    const selection = graph ? field(controlsSlot, 'Выбранный узел', 'select') : null;
    const h = graph ? null : range(controlsSlot, 'Высота сечения h', -1, 1, .1, 0, '', draw);
    const filters = graph ? node('div', '', controlsSlot, 'toolbar') : null;
    const evidence = panel(graph ? 'Прямые связи выбранного узла' : 'Сравнение сечений');
    const resultText = node('p', '', evidence);
    const readings = graph ? null : node('p', 'Установите h = 0, затем h = 0,5. Сравните сторону и площадь.', evidence, 'cue');
    const coordination = graph ? toggle(filters, 'Координация', true, draw) : null;
    const review = graph ? toggle(filters, 'Проверка', true, draw) : null;
    const names = ['Наставник', 'Команда', 'Редактор', 'Партнёр'];
    if (selection) {
      names.forEach((name) => node('option', name, selection));
      selection.selectedIndex = 1;
      selection.addEventListener('change', draw);
    }
    let pointer;
    ctx.canvas.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      pointer = { x: event.clientX, y: event.clientY };
      ctx.canvas.setPointerCapture(event.pointerId);
    });
    ctx.canvas.addEventListener('pointermove', (event) => {
      if (!pointer) return;
      yaw.set(((yaw.value + (event.clientX - pointer.x) * 2 + 540) % 360) - 180);
      pitch.set(pitch.value + (event.clientY - pointer.y) * 2);
      pointer = { x: event.clientX, y: event.clientY };
      draw();
    });
    ctx.canvas.addEventListener('lostpointercapture', () => { pointer = null; });
    const points = [
      [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
      [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
    ];
    const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
    function project([x, y, z]) {
      const a = yaw.value * Math.PI / 180;
      const b = pitch.value * Math.PI / 180;
      const rx = x * Math.cos(a) - y * Math.sin(a);
      const ry = x * Math.sin(a) + y * Math.cos(a);
      return [310 + 83 * rx, 160 - 83 * (z * Math.cos(b) - ry * Math.sin(b))];
    }
    function draw() {
      ctx.clearRect(0, 0, 620, 320);
      if (graph) {
        const positions = [[-1.7, -.25, .95], [0, 0, 0], [1.15, -1.25, -.95], [1.4, .85, 1.4]].map(project);
        const active = selection.selectedIndex;
        const links = [
          [0, 1, coordination.checked, 'координация', blue],
          [1, 3, coordination.checked, 'координация', blue],
          [1, 2, review.checked, 'проверка', red],
        ];
        const neighbors = [];
        for (const [a, b, visible, relation, color] of links) {
          if (!visible) continue;
          const related = a === active || b === active;
          if (related) neighbors.push(names[a === active ? b : a] + ' — ' + relation);
          line(ctx, positions[a], positions[b], color, related ? 4 : 1.5);
        }
        positions.forEach(([x, y], i) => {
          dot(ctx, x, y, i === active ? red : blue, 9);
          label(ctx, names[i], Math.min(x + 12, 510), Math.max(y - 8, 20));
        });
        resultText.textContent = neighbors.join('; ') || 'При выбранных фильтрах прямых связей нет.';
        report(names[active] + ' · прямых связей: ' + neighbors.length + '. Всего видимых рёбер: ' + links.filter((item) => item[2]).length + '.');
        return;
      }
      const projected = points.map(project);
      for (const [a, b] of edges) line(ctx, projected[a], projected[b], '#63758d');
      const slice = [[-1, -1, h.value], [1, -1, h.value], [1, 1, h.value], [-1, 1, h.value]].map(project);
      ctx.beginPath();
      slice.forEach(([x, y], i) => { if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.closePath();
      ctx.fillStyle = '#c7e6f8bb';
      ctx.fill();
      ctx.strokeStyle = blue;
      ctx.lineWidth = 3;
      ctx.stroke();
      const edge = points[1][0] - points[0][0];
      report('Высота ' + number(h.value) + ': сечение — квадрат со стороной ' + edge + '.');
      resultText.textContent = 'Сторона: ' + edge + ' ед. Площадь: ' + edge * edge + ' кв. ед.';
    }
    const actions = node('div', '', controlsSlot, 'row');
    if (h) for (const height of [0, .5]) button(actions, 'h = ' + number(height), () => {
      h.set(height);
      draw();
      readings.textContent = 'При h = ' + number(height) + ' условия сечения сохранились: плоскость параллельна основанию куба.';
    }, true);
    button(actions, 'Исходный вид', () => {
      yaw.reset();
      pitch.reset();
      if (h) {
        h.reset();
        readings.textContent = 'Установите h = 0, затем h = 0,5. Сравните сторону и площадь.';
      }
      if (selection) {
        selection.selectedIndex = 1;
        coordination.checked = true;
        review.checked = true;
      }
      draw();
    }, true);
    draw();
  }

  function picker(parent, text, values) {
    const select = field(parent, text, 'select');
    values.forEach((value) => node('option', value, select));
    return select;
  }

  function textAnalysis() {
    const excerpt = [
      'Школьный двор стоит сделать удобнее.',
      'Сейчас возле входа не хватает мест для ожидания.',
      'Начнём с обсуждения двух мест для скамеек.',
    ];
    const criteria = ['Тезис', 'Аргумент', 'Вывод'];
    const definitions = [
      'Тезис формулирует позицию автора.',
      'Аргумент объясняет, зачем нужны изменения.',
      'Вывод называет действие, которое следует из рассуждения.',
    ];
    node('h2', 'Разметьте исходный текст', model);
    const rows = excerpt.map((sentence, i) => {
      const item = node('section', '', model, 'annotation cue');
      const choice = picker(item, sentence, ['Выберите функцию', ...criteria]);
      const feedback = node('p', '', item, 'sheet-caption');
      feedback.setAttribute('aria-live', 'polite');
      choice.addEventListener('change', () => { feedback.textContent = ''; });
      return { choice, feedback, index: i };
    });
    node('h2', 'Как различить части', controlsSlot);
    definitions.forEach((definition) => node('p', definition, controlsSlot));
    const actions = node('div', '', controlsSlot, 'row');
    button(actions, 'Проверить разметку', () => {
      let correct = 0;
      for (const { choice, feedback, index } of rows) {
        if (choice.selectedIndex === 0) feedback.textContent = 'Выберите функцию предложения.';
        else if (choice.value === criteria[index]) {
          correct++;
          feedback.textContent = 'Верно. ' + definitions[index];
        } else feedback.textContent = 'Проверьте, что делает предложение: формулирует позицию, даёт основание или называет следующий шаг.';
      }
      report('Верных назначений: ' + correct + ' из ' + rows.length + '.');
    });
    button(actions, 'Сброс', () => {
      for (const { choice, feedback } of rows) { choice.selectedIndex = 0; feedback.textContent = ''; }
      report('');
    }, true);
  }

  function semanticNetwork() {
    node('h2', 'Карта понятий', model);
    const ctx = canvas('Четыре понятия и две подписанные связи. Те же связи доступны текстом справа.');
    node('h2', 'Разбор связей', controlsSlot);
    const links = [
      { from: 'Обратная связь', to: 'Наблюдение', type: 'Начало', quote: 'Обратная связь начинается с наблюдения.' },
      { from: 'Обсуждение', to: 'Следующий шаг', type: 'Способ', quote: 'Обсуждение помогает выбрать следующий шаг.' },
    ];
    const kind = picker(controlsSlot, 'Тип связи', ['Все', 'Начало', 'Способ']);
    const choices = node('div', '', controlsSlot, 'row');
    const source = panel('Основание в исходнике');
    const evidence = node('blockquote', 'Выберите связь, чтобы увидеть подтверждающую фразу.', source);
    const passage = node('p', 'Исходный текст: «Обратная связь начинается с наблюдения. Обсуждение помогает выбрать следующий шаг».', source, 'sheet-caption');
    let selected;

    function draw() {
      ctx.clearRect(0, 0, 620, 320);
      const visible = links.filter(({ type }) => kind.value === 'Все' || kind.value === type);
      for (const [i, relation] of links.entries()) {
        const y = 85 + i * 140;
        const active = visible.includes(relation);
        const color = active && selected === relation ? red : active ? blue : '#879aab';
        ctx.fillStyle = active ? '#e2eef9' : '#eef2f5';
        ctx.fillRect(35, y - 26, 195, 52);
        ctx.fillRect(390, y - 26, 195, 52);
        label(ctx, relation.from, 52, y + 5);
        label(ctx, relation.to, 406, y + 5);
        if (!active) continue;
        line(ctx, [230, y], [388, y], color, 3);
        line(ctx, [374, y - 8], [388, y], color, 3);
        line(ctx, [374, y + 8], [388, y], color, 3);
        label(ctx, relation.type, 279, y - 12);
      }
      report('Показано связей: ' + visible.length + ' из 2. Обе связи основаны на исходном тексте.');
    }

    function update() {
      choices.replaceChildren();
      selected = null;
      evidence.textContent = 'Выберите связь, чтобы увидеть подтверждающую фразу.';
      const visible = links.filter(({ type }) => kind.value === 'Все' || kind.value === type);
      for (const entry of visible) {
        button(choices, entry.from + ' → ' + entry.to, () => {
          selected = entry;
          evidence.textContent = '«' + entry.quote + '»';
          draw();
        }, true);
      }
      passage.hidden = false;
      draw();
    }
    kind.addEventListener('change', update);
    update();
  }

  function layerMap() {
    node('h2', 'Условная карта двора', model);
    const ctx = canvas('Сетка школьного двора: шесть на четыре клетки. Одна клетка — 10 метров.');
    node('p', 'Синие точки — объекты, красная линия — маршрут. Одна клетка соответствует 10 м.', model, 'sheet-caption');
    node('h2', 'Слои и измерение', controlsSlot);
    const layers = node('div', '', controlsSlot, 'toolbar');
    const objects = toggle(layers, 'Объекты', true, draw);
    const route = toggle(layers, 'Маршрут', true, draw);
    const start = range(controlsSlot, 'Клетка начала', 0, 6, 1, 1, '', draw);
    const end = range(controlsSlot, 'Клетка конца', 0, 6, 1, 4, '', draw);
    const actions = node('div', '', controlsSlot, 'row');
    button(actions, 'Маршрут от входа до площадки', () => { start.reset(); end.reset(); route.checked = true; draw(); }, true);
    const reading = node('p', '', controlsSlot, 'cue');
    function draw() {
      ctx.clearRect(0, 0, 620, 320);
      const point = (x, y) => [90 + 73 * x, 40 + 58 * y];
      ctx.fillStyle = '#e2edf5';
      ctx.fillRect(90, 40, 438, 232);
      ctx.fillStyle = '#e8f1e9';
      ctx.fillRect(310, 40, 145, 116);
      for (let x = 0; x <= 6; x++) line(ctx, point(x, 0), point(x, 4), '#9db2c3', 1);
      for (let y = 0; y <= 4; y++) line(ctx, point(0, y), point(6, y), '#9db2c3', 1);
      for (let x = 0; x <= 6; x++) label(ctx, String(x), point(x, 4)[0] - 5, 299);
      if (route.checked) {
        line(ctx, point(start.value, 1), point(end.value, 1), red, 5);
        dot(ctx, ...point(start.value, 1), red);
        dot(ctx, ...point(end.value, 1), red);
      }
      if (objects.checked) {
        for (const [x, name] of [[1, 'Вход'], [4, 'Площадка']]) {
          const [px, py] = point(x, 1);
          dot(ctx, px, py, blue, 9);
          label(ctx, name, px - 15, py - 19);
        }
      }
      const cells = Math.abs(end.value - start.value);
      reading.textContent = route.checked ? cells + ' клеток × 10 м = ' + (10 * cells) + ' м.' : 'Маршрут скрыт.';
      report(route.checked ? 'Длина маршрута: ' + 10 * cells + ' м.' : 'Включите слой «Маршрут», чтобы увидеть расстояние.');
    }
    draw();
  }

  function measurements() {
    node('h2', 'График измерений', model);
    const ctx = canvas('Точечный график: длина в сантиметрах по горизонтали, порядковый номер измерения по вертикали.');
    node('p', 'Синие точки — отдельные измерения, красный пунктир — среднее. Шкала приближена к диапазону данных, чтобы был виден разброс.', model, 'sheet-caption');
    node('h2', 'Исходные значения', controlsSlot);
    const initial = '10,0; 10,1; 9,9';
    const input = field(controlsSlot, 'Длина, см. Разделяйте значения точкой с запятой или новой строкой.', 'textarea');
    input.value = initial;
    input.rows = 3;
    const actions = node('div', '', controlsSlot, 'row');
    button(actions, 'Пересчитать', draw);
    button(actions, 'Вернуть исходные', () => { input.value = initial; draw(); }, true);
    const summary = panel('Расчёт по тем же данным');
    const math = node('p', '', summary, 'cue');
    const table = node('table', '', summary);
    const heading = node('tr', '', node('thead', '', table));
    node('th', 'Измерение', heading).scope = 'col';
    node('th', 'Длина, см', heading).scope = 'col';
    const entries = node('tbody', '', table);
    function draw() {
      ctx.clearRect(0, 0, 620, 320);
      entries.replaceChildren();
      math.textContent = '';
      const parts = input.value.trim().split(/[;\n]+/).map((value) => value.trim()).filter(Boolean);
      if (!parts.length || parts.some((part) => !/^[+-]?\d+(?:[.,]\d+)?$/.test(part))) {
        report(parts.length ? 'Проверьте ввод: укажите только числа.' : 'Введите хотя бы одно измерение.');
        return;
      }
      const values = parts.map((part) => Number(part.replace(',', '.')));
      if (values.some((value) => !Number.isFinite(value) || value < 0 || value > 1e9) || values.length > 30) {
        report('Введите до 30 неотрицательных измерений не больше 1 млрд см.');
        return;
      }
      const max = Math.max(...values);
      const min = Math.min(...values);
      const total = values.reduce((sum, value) => sum + value, 0);
      const average = total / values.length;
      const pad = max === min ? .1 : (max - min) * .18;
      const leftLimit = Math.max(0, min - pad);
      const rightLimit = max + pad;
      const x = (value) => 76 + (value - leftLimit) / (rightLimit - leftLimit) * 482;
      const y = (index) => 49 + (index + .5) * 192 / values.length;
      line(ctx, [76, 260], [558, 260]);
      label(ctx, '№ опыта', 17, 32);
      label(ctx, 'см', 563, 283);
      const ticks = [...new Set([min, (max + min) / 2, max])];
      for (const value of ticks) {
        const position = x(value);
        line(ctx, [position, 49], [position, 260], '#d5e0ec', 1);
        label(ctx, number(value), Math.max(5, position - 17), 283);
      }
      ctx.setLineDash([7, 6]);
      line(ctx, [x(average), 44], [x(average), 260], red, 2);
      ctx.setLineDash([]);
      for (const [i, value] of values.entries()) {
        const row = node('tr', '', entries);
        node('th', String(i + 1), row).scope = 'row';
        node('td', number(value), row);
        dot(ctx, x(value), y(i), blue, values.length > 12 ? 4 : 7);
        if (values.length <= 10) label(ctx, String(i + 1), 30, y(i) + 6);
      }
      math.textContent = 'Среднее: ' + number(total) + ' ÷ ' + values.length + ' = ' + number(average)
        + ' см. Размах: ' + number(max) + ' − ' + number(min) + ' = ' + number(max - min) + ' см.';
      report('Измерений: ' + values.length + '. Среднее: ' + number(average) + ' см. Размах: ' + number(max - min) + ' см.');
    }
    draw();
  }

  function sandbox() {
    node('h2', 'Ряд клеток и поколения', model);
    const history = node('div', '', model, 'automaton-history');
    history.setAttribute('aria-label', 'Поколения клеточного автомата');
    node('h2', 'Правило соседства', controlsSlot);
    const rule = picker(controlsSlot, 'Условие активности', ['Ровно один сосед', 'Хотя бы один сосед']);
    node('p', 'Стартовый ряд можно менять до первого шага. При смене правила прогон начинается с того же ряда.', controlsSlot, 'sheet-caption');
    const strip = node('div', '', controlsSlot, 'cells');
    strip.setAttribute('aria-label', 'Изменить начальные клетки');
    const actions = node('div', '', controlsSlot, 'row');
    const observations = panel('Сравнение прогонов');
    const comparison = node('ul', '', observations);
    const comparisonHint = node('p', 'Запишите наблюдения для обоих правил на одном и том же шаге.', observations, 'cue');
    let initial = Array.from({ length: 15 }, (_, i) => i === 7);
    let active, stepCount, generations;
    const saved = new Map();
    const cells = Array.from({ length: 15 }, (_, i) => button(strip, String(i + 1), () => {
      initial[i] = !initial[i];
      saved.clear();
      comparison.replaceChildren();
      comparisonHint.textContent = 'Запишите наблюдения для обоих правил на одном и том же шаге.';
      reset();
    }));
    function draw() {
      cells.forEach((cell, i) => {
        cell.setAttribute('aria-pressed', String(initial[i]));
        cell.setAttribute('aria-label', 'Клетка ' + (i + 1));
        cell.disabled = stepCount > 0;
      });
      history.replaceChildren();
      for (const [number, generation] of generations.entries()) {
        const row = node('div', '', history, 'history-row');
        node('span', String(number), row);
        for (const on of generation) {
          const cell = node('span', '', row, on ? 'on' : '');
          cell.setAttribute('aria-hidden', 'true');
        }
        row.setAttribute('aria-label', 'Шаг ' + number + ': активных клеток ' + generation.filter(Boolean).length);
      }
      report('Шаг: ' + stepCount + '. Активных клеток: ' + active.filter(Boolean).length + '.');
    }
    function step() {
      if (stepCount >= 12) return false;
      const any = rule.selectedIndex === 1;
      active = active.map((_, i) => {
        const neighbors = Number(!!active[i - 1]) + Number(!!active[i + 1]);
        return any ? neighbors > 0 : neighbors === 1;
      });
      stepCount++;
      generations.push(active.slice());
      draw();
      return stepCount < 12;
    }
    function reset() {
      active = initial.slice();
      stepCount = 0;
      generations = [active.slice()];
      draw();
    }
    const stop = transport(actions, step, reset);
    rule.addEventListener('change', () => { stop(); reset(); });
    button(actions, 'Записать наблюдение', () => {
      if (!stepCount) { report('Сначала сделайте хотя бы один шаг.'); return; }
      saved.set(rule.selectedIndex, { rule: rule.value, step: stepCount, count: active.filter(Boolean).length });
      comparison.replaceChildren();
      for (const item of saved.values()) node('li', item.rule + ' · шаг ' + item.step + ' · активных: ' + item.count, comparison);
      comparisonHint.textContent = saved.size === 2
        ? (saved.get(0).step === saved.get(1).step ? 'Сравните две строки: единственное изменённое условие — правило соседства.'
          : 'Выбраны разные шаги. Для корректного сравнения запишите наблюдения на одном и том же шаге.')
        : 'Теперь смените правило и остановитесь на том же шаге.';
    }, true);
    reset();
  }

  function observation() {
    node('h2', 'Схема растения', model);
    const ctx = canvas('Растение с четырьмя выносками A, Б, В и Г');
    const parts = ['Цветок', 'Лист', 'Стебель', 'Корень'];
    const letters = ['A', 'Б', 'В', 'Г'];
    const reasons = [
      'Метка у верхней части с лепестками.',
      'Метка у боковой плоской зелёной части.',
      'Метка у вертикальной части, которая поддерживает листья и цветок.',
      'Метка ниже линии почвы, у разветвлённой части.',
    ];
    ctx.fillStyle = '#f1e4d4';
    ctx.fillRect(0, 232, 620, 88);
    line(ctx, [0, 232], [620, 232], '#c4a783', 2);
    label(ctx, 'уровень почвы', 17, 229);
    line(ctx, [312, 86], [312, 249], '#2a714e', 8);
    line(ctx, [312, 247], [270, 291], '#785533', 5);
    line(ctx, [312, 247], [344, 286], '#785533', 5);
    line(ctx, [288, 273], [269, 272], '#785533', 2);
    line(ctx, [330, 272], [351, 269], '#785533', 2);
    for (const [x, y, radius, rotation] of [[250, 142, 38, .35], [367, 174, 30, -.42]]) {
      ctx.beginPath();
      ctx.ellipse(x, y, radius, 12, rotation, 0, 2 * Math.PI);
      ctx.fillStyle = '#4b9670';
      ctx.fill();
      line(ctx, [312, y + 16], [x, y], '#2a714e', 2);
    }
    for (let i = 0; i < 5; i++) {
      const angle = i * 2 * Math.PI / 5;
      dot(ctx, 312 + 23 * Math.cos(angle), 65 + 23 * Math.sin(angle), '#d36368', 15);
    }
    dot(ctx, 312, 65, '#d88920', 12);
    const callouts = [
      [[333, 72], [418, 66]], [[222, 140], [148, 126]], [[315, 194], [424, 193]], [[337, 277], [430, 279]],
    ];
    for (const [i, [from, to]] of callouts.entries()) {
      line(ctx, from, to, ink, 1.5);
      dot(ctx, ...to, ink, 14);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 16px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(letters[i], to[0], to[1] + 5);
      ctx.textAlign = 'start';
    }
    node('h2', 'Подписи к меткам', controlsSlot);
    const fields = letters.map((mark) => {
      const choice = picker(controlsSlot, 'Метка ' + mark, ['Выберите часть', ...parts]);
      const feedback = node('p', '', controlsSlot, 'sheet-caption');
      choice.addEventListener('change', () => { feedback.textContent = ''; });
      return { choice, feedback };
    });
    const actions = node('div', '', controlsSlot, 'row');
    button(actions, 'Проверить подписи', () => {
      let correct = 0;
      fields.forEach(({ choice, feedback }, i) => {
        const good = choice.value === parts[i];
        if (good) correct++;
        feedback.textContent = good ? 'Верно. ' + reasons[i] : 'Посмотрите на схему. ' + reasons[i];
      });
      report(correct === fields.length ? 'Все части подписаны верно.' : 'Верно ' + correct + ' из 4. Уточните остальные подписи.');
    });
    button(actions, 'Сброс', () => {
      for (const { choice, feedback } of fields) { choice.selectedIndex = 0; feedback.textContent = ''; }
      report('');
    }, true);
  }

  function sound() {
    node('h2', 'Колебания за 20 мс', model);
    const ctx = canvas('График звуковой волны за 20 миллисекунд');
    node('p', 'Синяя линия — текущая частота. Пунктир показывает эталон 220 Гц, если включено сравнение.', model, 'sheet-caption');
    node('h2', 'Частота и прослушивание', controlsSlot);
    const frequency = range(controlsSlot, 'Частота', 110, 880, 10, 220, ' Гц', draw);
    const comparison = toggle(node('div', '', controlsSlot, 'toolbar'), 'Сравнить с 220 Гц', true, draw);
    const presets = node('div', '', controlsSlot, 'row');
    for (const hz of [220, 440]) button(presets, hz + ' Гц', () => { frequency.set(hz); draw(); }, true);
    const actions = node('div', '', controlsSlot, 'row');
    const timing = panel('Сравнение периодов');
    const periods = node('p', '', timing, 'cue');
    let audio;
    let oscillator;
    function stop() {
      if (!oscillator) return;
      oscillator.stop();
      oscillator = null;
    }
    button(actions, 'Послушать', async () => {
      try {
        audio ||= new AudioContext();
        await audio.resume();
        stop();
        const tone = audio.createOscillator();
        const gain = audio.createGain();
        gain.gain.value = 0.04;
        tone.frequency.value = frequency.value;
        tone.connect(gain).connect(audio.destination);
        oscillator = tone;
        tone.onended = () => {
          tone.disconnect();
          gain.disconnect();
          if (oscillator === tone) oscillator = null;
        };
        tone.start();
        tone.stop(audio.currentTime + 1.2);
      } catch {
        report('Воспроизведение недоступно. График и расчёт периода работают.');
      }
    });
    button(actions, 'Остановить звук', stop, true);
    function wave(hz, color, dashed) {
      ctx.setLineDash(dashed ? [7, 5] : []);
      ctx.beginPath();
      for (let x = 48; x <= 574; x++) {
        const y = 145 - 68 * Math.sin(2 * Math.PI * hz * (x - 48) / 526 * .02);
        if (x === 48) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.lineWidth = dashed ? 2 : 3;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    function draw() {
      ctx.clearRect(0, 0, 620, 320);
      line(ctx, [48, 145], [574, 145], '#8191a2');
      line(ctx, [48, 65], [48, 243], '#8191a2');
      for (const ms of [0, 5, 10, 15, 20]) {
        const x = 48 + 526 * ms / 20;
        line(ctx, [x, 230], [x, 240], '#8191a2');
        label(ctx, String(ms), x - 8, 263);
      }
      label(ctx, 't, мс', 563, 292);
      if (comparison.checked && frequency.value !== 220) wave(220, '#ad563a', true);
      wave(frequency.value, blue, false);
      periods.textContent = 'Эталон 220 Гц: ' + number(1000 / 220) + ' мс. Текущая волна: '
        + number(1000 / frequency.value) + ' мс. Формула: T = 1/f.';
      report('Частота: ' + frequency.value + ' Гц. Период: ' + number(1000 / frequency.value) + ' мс.');
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
    draw();
  }

  const demos = {
    simulation: pendulum, experiment, 'step-by-step': sorter, 'model-trainer': binary,
    assembly: circuit, 'model-3d': () => scene3d(false), 'graph-3d': () => scene3d(true),
    'text-analysis': textAnalysis, 'semantic-network': semanticNetwork, 'layer-map': layerMap,
    measurements, sandbox, observation, 'sound-waves': sound,
  };

  Object.assign(window.LabScenes, demos);
})();
