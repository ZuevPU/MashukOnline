(() => {
  'use strict';
  const { C, fmt, rad, bench } = window.LabStudio;
  function transport(lab,last) {
    function advance(s) { s.step=Math.min(last(s),s.step+1);return s.step<last(s); }
    lab.action('Шаг',advance,true);lab.playback(advance);lab.action('В начало',s=>s.step=0);
  }

  function sorting() {
    function trace(method) {
      const a=[5,2,4,1,3], result=[];let swaps=0,comparisons=0;
      const save=(pair,desc)=>result.push({array:a.slice(),pair,desc,swaps,comparisons});
      save([],'Исходный ряд. Первый шаг сравнит два элемента.');
      for(let i=0;i<a.length-1;i++){
        if(method===0) {
          for(let j=0;j<a.length-i-1;j++){
            const left=a[j],right=a[j+1],swap=left>right;comparisons++;
            if(swap){[a[j],a[j+1]]=[a[j+1],a[j]];swaps++;}
            save([j,j+1],left+' и '+right+(swap?' поменялись местами.':' остаются на местах.'));
          }
        } else {
          let min=i;
          for(let j=i+1;j<a.length;j++){
            const prev=min;comparisons++;if(a[j]<a[min])min=j;
            save([prev,j],'Сравнение с кандидатом. Наименьшее среди просмотренных — '+a[min]+'.');
          }
          if(i!==min){[a[i],a[min]]=[a[min],a[i]];swaps++;save([i,min],'Минимум занял позицию '+(i+1)+'.');}
        }
      }
      return result;
    }
    const traces=[trace(0),trace(1)];
    const lab=bench('Сравнения и обмены','Синим выделена текущая пара. Числа и высота столбцов показывают один и тот же ряд.',
      {method:0,step:0},(s,g)=>{
        const data=traces[s.method][s.step];g.line(52,250,608,250,C.line);
        data.array.forEach((v,i)=>{
          const x=78+i*105, height=v*37,on=data.pair.includes(i);
          g.rect(x,250-height,75,height,on?C.blue:'#a7c7d7',5);
          g.text(v,x+37,231,25,on?C.white:C.ink,'center',650);g.text(i+1,x+37,275,16,C.ink,'center');
        });
        return {metrics:[['Ряд',data.array.join(' ' )],['Сравнения',String(data.comparisons)],['Обмены',String(data.swaps)]],
          note:s.step===traces[s.method].length-1?'Сортировка завершена. Запишите результат и сравните с другим алгоритмом.':data.desc};
      });
    lab.choice('method','Алгоритм',['Пузырьковая','Выбором'],s=>s.step=0);transport(lab,s=>traces[s.method].length-1);lab.finish();
  }

  function binarySearch() {
    const items=[2,5,8,12,17,21,26,30,35],targets=[17,16,30,2];
    function trace(target) {
      let low=0,high=items.length-1;const seq=[{low,high,mid:-1,seen:[],done:false}],seen=[];
      while(low<=high){
        const mid=Math.floor((low+high)/2),value=items[mid];seen.push(value);
        seq.push({low,high,mid,seen:seen.slice(),done:value===target});
        if(value===target)return seq;
        if(value<target)low=mid+1;else high=mid-1;
      }
      seq.push({low,high,mid:-1,seen:seen.slice(),done:true});return seq;
    }
    const traces=targets.map(trace);
    const lab=bench('Интервал поиска','Светло-синие карточки ещё входят в интервал. Тёмная карточка — проверяемая середина.',
      {target:0,step:0},(s,g)=>{
        const d=traces[s.target][s.step],x=i=>34+i*67, target=targets[s.target];
        items.forEach((v,i)=>{
          const active=i>=d.low&&i<=d.high,mid=i===d.mid;
          g.rect(x(i),115,59,67,mid?C.blue:active?'#c0dfeb':'#e1e6e8',6);
          g.text(v,x(i)+29,147,25,mid?C.white:C.ink,'center',650);
        });
        if(d.low<=d.high)g.path([[x(d.low)+4,205],[x(d.low)+4,218],[x(d.high)+54,218],[x(d.high)+54,205]],C.blue,3);
        if(d.mid>=0)g.arrow([x(d.mid)+29,68],[x(d.mid)+29,102],C.red,3);
        g.text('Ищем '+target,35,34,23);
        return {metrics:[['Искомое',String(target)],['Сравнения',String(d.seen.length)],['Проверены',d.seen.join(' → ')||'—']],
          note:d.done?(d.mid<0?'Интервал пуст. Искомого значения в массиве нет.':'Найдено число '+target+' в позиции '+(d.mid+1)+'.'):d.mid<0?'Выберите число и сделайте первый шаг.':items[d.mid]<target?'Середина меньше цели. На следующем шаге останется правая часть.':'Середина больше цели. На следующем шаге останется левая часть.'};
      });
    lab.choice('target','Найти число',targets.map(String),s=>s.step=0);transport(lab,s=>traces[s.target].length-1);lab.finish();
  }

  function graphWalk() {
    const ids=['A','B','C','D','E','F'],edges=[[0,1],[0,2],[1,3],[1,4],[2,5]];
    const coords=[[0,0,1.25],[-1,-.3,.32],[1,.45,.28],[-1.65,.5,-.83],[-.38,-.5,-1.05],[1.45,-.4,-.85]];
    function trace(dfs){
      const frontier=[0],seen=[],frames=[{frontier:[0],seen:[],current:-1}];
      while(frontier.length){
        const current=dfs?frontier.pop():frontier.shift();seen.push(current);
        const children=edges.filter(([a])=>a===current).map(e=>e[1]);
        frontier.push(...(dfs?children.reverse():children));
        frames.push({frontier:frontier.slice(),seen:seen.slice(),current});
      }
      return frames;
    }
    const traces=[trace(false),trace(true)];
    const lab=bench('Узлы и порядок обхода','Синий узел уже посещён, коралловый — текущий. Кольцо отмечает вершину, ожидающую обработки.',
      {method:0,step:0,yaw:12},(s,g)=>{
        const a=rad(s.yaw),d=traces[s.method][s.step];
        const pts=coords.map(([x,y,z])=>[330+139*(x*Math.cos(a)-y*Math.sin(a)),155-z*77+(x*Math.sin(a)+y*Math.cos(a))*29]);
        edges.forEach(([u,v])=>g.path([pts[u],pts[v]],d.seen.includes(u)&&d.seen.includes(v)?C.blue:'#a9c0c9',3));
        pts.forEach(([x,y],i)=>{
          if(d.frontier.includes(i))g.dot(x,y,25,'',C.blue,2);
          const fill=i===d.current?C.red:d.seen.includes(i)?C.blue:'#d4e3e8';
          g.dot(x,y,19,fill);g.text(ids[i],x,y,21,d.seen.includes(i)?C.white:C.ink,'center');
        });
        return {metrics:[['Посещены',d.seen.map(i=>ids[i]).join(' ')||'—'],[s.method?'Стек, вершина справа':'Очередь, начало слева',d.frontier.map(i=>ids[i]).join(' ')||'Пусто'],['Шаг',String(s.step)]],
          note:s.step===6?'Все шесть узлов посещены ровно один раз. Сравните третий узел при другом способе обхода.':'Следующий шаг берёт вершину '+(s.method?'с вершины стека.':'из начала очереди.')};
      });
    lab.choice('method','Стратегия',['В ширину · BFS','В глубину · DFS'],s=>s.step=0);
    lab.range('yaw','Повернуть граф',-180,180,1,'°');lab.rotate('yaw');transport(lab,()=>6);lab.finish();
  }

  function gates() {
    const names=['И','ИЛИ','Искл. ИЛИ'],values=['Свободен','0','1'];
    const logic=(gate,a,b)=>Number(gate===0?a&&b:gate===1?a||b:a!==b);
    const lab=bench('Стенд логического элемента','Свободный порт размыкает схему. Выберите уровень для обоих входов и проследите сигнал до выходной лампы.',
      {gate:0,a:0,b:0},(s,g)=>{
        const ready=s.a>0&&s.b>0,out=ready?logic(s.gate,s.a-1,s.b-1):null;
        for(const [i,key] of ['a','b'].entries()) {
          const y=107+i*83,level=s[key],end=level?242:202;
          g.text(key.toUpperCase(),55,y,24);g.dot(106,y,14,level===2?C.red:level?C.blue:C.white,C.ink,2);
          g.line(121,y,end,y,level===2?C.red:C.blue,4);g.dot(242,y,5,C.ink);
        }
        g.rect(247,78,113,144,'#d6e6ec',10);g.text(names[s.gate],304,148,23,C.ink,'center');
        g.line(360,150,414,150,out?C.red:C.ink,4);g.dot(433,150,20,out?C.amber:C.pale,C.ink,2);
        g.text(out===null?'—':out,433,150,18,C.ink,'center');
        g.text('A   B   Выход',550,46,17,C.ink,'center');
        for(let k=0;k<4;k++){
          const a=k>>1,b=k%2,y=80+k*45;
          if(ready&&s.a===a+1&&s.b===b+1)g.rect(485,y-17,139,34,'#c0dfe9',5);
          g.text(a+'     '+b+'       '+logic(s.gate,a,b),551,y,19,C.ink,'center');
        }
        return {metrics:[['Элемент',names[s.gate]],['Входы A / B',values[s.a]+' / '+values[s.b]],['Выход',out===null?'—':String(out)]],
          note:ready?'Текущая комбинация входов выделена в таблице истинности. Измените элемент и сравните выход.':'Подключите оба входа, выбрав на каждом 0 или 1.'};
      });
    lab.choice('gate','Элемент',names);lab.choice('a','Вход A',values);lab.choice('b','Вход B',values);
    lab.finish();
  }
  function automaton() {
    const W=24,H=16;
    function generation(cells,rule) {
      return cells.map((_,i)=>{
        const x=i%W,y=Math.floor(i/W);let n=0;
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          if((dx||dy)&&x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<H)n+=cells[(y+dy)*W+x+dx];
        }
        return Number(rule?n>0:n===3||cells[i]&&n===2);
      });
    }
    function start(s){
      const rng=window.LabStudio.seedRandom(361);
      return Array.from({length:W*H},(_,i)=>s.pattern?Number(rng()<s.density/100):Number(Math.floor(i/W)===8&&i%W>=10&&i%W<=12));
    }
    const count=cells=>cells.reduce((sum,x)=>sum+x,0);
    const lab=bench('Поле поколений','Каждая закрашенная клетка активна. Новое поколение вычисляется одновременно по всему полю. Справа — численность по шагам.',
      {step:0,rule:0,pattern:0,density:25},(s,g)=>{
        let cells=start(s);const history=[count(cells)];
        for(let i=0;i<s.step;i++){cells=generation(cells,s.rule);history.push(count(cells));}
        for(let i=0;i<cells.length;i++)g.rect(18+i%W*15,35+Math.floor(i/W)*15,13,13,cells[i]?C.blue:'#dce6eb',2);
        const max=Math.max(10,Math.ceil(Math.max(...history)/10)*10), span=Math.max(s.step,10);
        const p=window.LabStudio.axes(g,[426,69,184,150],[0,span/2,span],[0,max/2,max],'Шаг','Активные клетки');
        const points=history.map((v,i)=>p(i,v));g.path(points,C.blue,3);g.dot(...points.at(-1),5,C.red);
        return {metrics:[['Шаг',String(s.step)],['Активные клетки',String(count(cells))],['Правило',s.rule?'Копирование':'Жизнь']],
          note:'На старте активно '+history[0]+' клеток. Запишите прогноз для первого шага и сравните правила на той же конфигурации.'};
      });
    lab.choice('rule','Правило',['Жизнь','Копирование'],s=>s.step=0);
    lab.choice('pattern','Старт',['Тройка','Россыпь'],s=>s.step=0);
    lab.range('density','Плотность россыпи',5,65,5,' %',s=>{s.pattern=1;s.step=0;});
    const next=s=>{s.step=Math.min(40,s.step+1);return s.step<40;};
    lab.action('Шаг',next,true);lab.playback(next,420,'Запустить');lab.action('Вернуть старт',s=>s.step=0);
    lab.question('Ваш прогноз численности после первого шага',null,(s,v)=>v===count(generation(start(s),s.rule)),'Примените правило ко всем клеткам исходной конфигурации, затем посчитайте активные.');
    lab.finish();
  }
  Object.assign(window.LabScenes,{'step-by-step':sorting,'binary-search':binarySearch,'graph-walk':graphWalk,'logic-gates':gates,sandbox:automaton});
})();
