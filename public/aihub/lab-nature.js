(() => {
  'use strict';
  const { C, fmt, rad, bench, axes, seedRandom } = window.LabStudio;

  function flask(g,x,y,color) {
    const outline=[[x-20,y-85],[x+20,y-85],[x+20,y-41],[x+58,y+52],[x+54,y+64],[x-54,y+64],[x-58,y+52],[x-20,y-41]];
    g.path(outline,C.ink,3,'#f7fafb');g.path([[x-37,y],[x+37,y],[x+55,y+50],[x+51,y+60],[x-51,y+60],[x-55,y+50]],'',0,color);
    g.line(x-23,y-85,x+23,y-85,C.ink,4);g.line(x-43,y+31,x-35,y+12,'#fff',3);
  }
  function reaction() {
    const k=s=>.1*2**((s.temp-20)/10);
    const lab=bench('Превращение A в B','Колба показывает состав смеси условных частиц. Справа — расчёт остатка A; пунктир отмечает половину исходного количества.',
      {temp:20,t:0},(s,g)=>{
        const rate=k(s),left=100*Math.exp(-rate*s.t),half=Math.log(2)/rate;
        flask(g,120,159,'#c8e0e8');
        for(let i=0;i<30;i++){const x=88+(i%6)*13,y=171+Math.floor(i/6)*10;g.dot(x,y,3.3,i<Math.round(left*.3)?C.blue:C.amber);}
        g.text('A',91,267,19,C.blue);g.text('B',138,267,19,'#906622');
        const p=axes(g,[247,54,343,175],[0,5,10,15,20,25,30],[0,25,50,75,100],'Время, с','Остаток A, ед.');
        const path=Array.from({length:91},(_,i)=>p(i/3,100*Math.exp(-rate*i/3)));g.path(path,C.blue,3);
        g.dashed(()=>g.path([p(0,50),p(30,50)],C.red,1.5));g.dot(...p(s.t,left),6,C.red);
        return {metrics:[['Температура',s.temp+' °C'],['Начальная скорость',fmt(rate*100)+' ед./с'],['Время половины',fmt(half)+' с']],
          note:'Время '+fmt(s.t,1)+' с. Осталось A: '+fmt(left,1)+' из 100 условных единиц. Модель задаёт температурную зависимость для этого опыта.'};
      });
    lab.range('temp','Температура',10,40,10,' °C',s=>s.t=0);
    lab.range('t','Время опыта',0,30,.1,' с');
    lab.playback(s=>{s.t=Math.min(30,+(s.t+.2).toFixed(1));return s.t<30;},100,'Запустить опыт');lab.finish();
  }

  function molecules() {
    const symbols=['—','H','O','C'],bonds=['Нет','Одинарная','Двойная'],targets=['Вода','Углекислый газ'];
    const colors=['#eff2f2','#d2e5e9','#d97e72','#546572'],formula=s=>s.target?'O=C=O':'H–O–H';
    function valid(s){
      const want=s.target?[2,3,2]:[1,2,1],n=s.target?2:1;
      for(const [i,key] of ['left','center','right'].entries())if(s[key]!==want[i])return 'Проверьте '+['левый','центральный','правый'][i]+' атом. В этом месте нужен '+symbols[want[i]]+'.';
      if(s.b1!==n||s.b2!==n)return 'Проверьте '+(s.b1!==n?'левую':'правую')+' связь. У этой молекулы она '+(n===2?'двойная.':'одинарная.');
      return 'Верно. Структурная формула '+formula(s)+'.';
    }
    const lab=bench('Атомы и связи','Выберите атомы для трёх позиций и укажите число связей. Шары изображают атомы условно. Угол воды схематичен.',
      {target:0,left:0,center:2,right:0,b1:0,b2:0,check:false},(s,g)=>{
        const xy=s.center===2?[[215,215],[330,127],[445,215]]:[[180,163],[330,163],[480,163]];
        const elements=[s.left,s.center,s.right];
        for(let i=0;i<2;i++){
          const level=i?s.b2:s.b1,[ax,ay]=xy[i],[bx,by]=xy[i+1];
          if(!level){g.dashed(()=>g.line(ax,ay,bx,by,C.line,2));continue;}
          const len=Math.hypot(bx-ax,by-ay),nx=(ay-by)/len,ny=(bx-ax)/len;
          for(const k of level===2?[-4,4]:[0])g.line(ax+nx*k,ay+ny*k,bx+nx*k,by+ny*k,C.ink,4);
        }
        xy.forEach(([x,y],i)=>{const z=elements[i],r=i===1?40:29;g.dot(x,y,r,colors[z],C.ink,2);
          g.text(z?symbols[z]:'?',x,y,30,z===3?C.white:C.ink,'center',650);});
        g.text('Левая позиция',xy[0][0],266,16,C.ink,'center');g.text('Правая позиция',xy[2][0],266,16,C.ink,'center');
        return {metrics:[['Цель',targets[s.target]],['Атомы',elements.map(i=>symbols[i]).join(' · ')],['Связей у центра',String(s.b1+s.b2)]],
          note:s.check?valid(s):'Соберите структуру и проверьте именно связи между выбранными атомами.'};
      });
    const fresh=s=>s.check=false;
    lab.choice('target','Собрать',targets,s=>{s.left=s.center=s.right=s.b1=s.b2=0;fresh(s);});
    for(const [key,title] of [['left','Левый атом'],['center','Центральный атом'],['right','Правый атом']])lab.choice(key,title,symbols,fresh);
    lab.choice('b1','Левая связь',bonds,fresh);lab.choice('b2','Правая связь',bonds,fresh);
    lab.action('Проверить сборку',s=>s.check=true,true);lab.finish();
  }

  function ph() {
    const names=['Лакмус','Фенолфталеин'];
    function shade(s){
      if(s.ind===1){
        if(s.ph>12)return ['Вне модели','#d6dbdf'];
        if(s.ph<8.2)return ['Бесцветный','#e5eff2'];
        if(s.ph>=10)return ['Малиновый','#ba3871'];
        return ['Розовый переход','#e7a4c3'];
      }
      if(s.ph<4.5)return ['Красный','#c35f61'];if(s.ph>8.3)return ['Синий','#6689b4'];
      return ['Переходный фиолетовый','#9186a8'];
    }
    const lab=bench('Проба с индикатором','Цвет жидкости показан рядом со словесным результатом. Шкала снизу описывает среду по pH.',
      {ph:7,ind:0},(s,g)=>{
        const [name,color]=shade(s);flask(g,173,126,color);
        g.text(names[s.ind],338,85,23);g.text('pH '+fmt(s.ph),338,125,35,C.ink,'left',650);
        g.text(name,338,168,19);
        for(let i=0;i<15;i++){const x=67+i*36;g.rect(x,240,35,15,i<7?'#d7958a':i===7?'#aebcb2':'#87a8c5');if(!(i%2))g.text(i,x+17,275,15,C.ink,'center');}
        const x=84+s.ph*36;g.path([[x-7,229],[x+7,229],[x,237]],C.ink,1,C.ink);
        return {metrics:[['pH',fmt(s.ph,1)],['Индикатор',names[s.ind]],['Среда',s.ph===7?'Нейтральная':s.ph<7?'Кислая':'Щелочная']],
          note:name==='Вне модели'?'Для этого индикатора при pH выше 12 модель не задаёт однозначный цвет.':'Наблюдение: '+name.toLowerCase()+' цвет. Запишите результат и поменяйте индикатор при том же pH.'};
      });
    lab.range('ph','pH раствора',0,14,.1);lab.choice('ind','Индикатор',names);lab.finish();
  }

  function flora() {
    const rate=L=>100*L/(L+25);
    const lab=bench('Лист и отклик на свет','Длина линии на графике показывает доступный диапазон модели. Точка отмечает текущий свет и расчётный индекс фотосинтеза.',
      {light:25},(s,g)=>{
        g.path([[59,235],[83,214],[108,192],[135,156],[154,107],[172,75],[208,61],[219,95],[212,138],[191,175],[154,201],[103,211],[76,230]],'#457665',3,'#83b79a');
        g.path([[62,245],[104,202],[141,168],[174,118],[201,78]],'#3d725c',3.5);
        [[108,198,103,164],[128,180,128,142],[150,154,152,117],[128,182,158,178],[154,149,185,140],[169,129,195,118]].forEach(v=>g.line(...v,'#588c71',2));
        g.dot(74,52,15+s.light*.06,C.amber);for(let i=0;i<Math.ceil(s.light/15);i++)g.arrow([33+i*22,79],[52+i*22,102],'#c39844',2);
        const p=axes(g,[290,54,300,183],[0,25,50,75,100],[0,25,50,75,100],'Свет, усл. ед.','Индекс, усл. ед.');
        g.path(Array.from({length:101},(_,i)=>p(i,rate(i))),C.green,3.5);g.dot(...p(s.light,rate(s.light)),7,C.red);
        return {metrics:[['Освещённость',s.light+' ед.'],['Индекс',fmt(rate(s.light),1)+' ед.']],
          note:s.light===0?'При нулевой освещённости заданная модель даёт нулевой индекс.':'При освещённости '+s.light+' условных единиц модель даёт индекс '+fmt(rate(s.light),1)+'. Сравните два одинаковых прибавления света.'};
      });
    lab.range('light','Освещённость',0,100,5,' ед.');lab.finish();
  }

  function mendel() {
    const genotypes=['AA','Aa','aa'];
    function cross(s){return [...genotypes[s.a]].flatMap(x=>[...genotypes[s.b]].map(y=>[x,y].sort().join('')));}
    const lab=bench('Решётка Пеннета','Каждая клетка соответствует сочетанию гамет с вероятностью 25 %. Признак модельного гороха определяется одним геном.',
      {a:0,b:2},(s,g)=>{
        const children=cross(s),left=221,top=72;
        for(let i=0;i<2;i++){g.text(genotypes[s.b][i],left+52+i*104,45,25,C.blue,'center');g.text(genotypes[s.a][i],left-29,top+43+i*86,25,C.ink,'center');}
        children.forEach((child,i)=>{const x=left+i%2*104,y=top+Math.floor(i/2)*86;g.rect(x,y,100,82,child==='aa'?'#b7d5bf':'#edd79c',5);
          g.dot(x+29,y+41,13,child==='aa'?'#57916e':'#d1a447');g.text(child,x+67,y+41,25,C.ink,'center');});
        g.text('Гаметы родителей на верхнем и левом краях',330,278,17,C.ink,'center');
        return {metrics:[['Родители',genotypes[s.a]+' × '+genotypes[s.b]],['AA / Aa / aa',genotypes.map(v=>children.filter(k=>k===v).length).join(' / ')]],
          note:'Посчитайте сочетания aa из четырёх возможных и переведите долю в проценты. Это вероятности для каждого потомка.'};
      });
    lab.choice('a','Первый родитель',genotypes);lab.choice('b','Второй родитель',genotypes);
    lab.question('Вероятность рецессивного признака, %',null,(s,v)=>cross(s).filter(c=>c==='aa').length*25===v,'Рецессивный признак проявляется только у aa. Одна клетка соответствует 25 %.');lab.finish();
  }

  function mitosis() {
    const names=['Профаза','Метафаза','Анафаза','Телофаза','Цитокинез'];
    const notes=['Четыре удвоенные хромосомы конденсируются. Каждая состоит из двух сестринских хроматид.','Четыре удвоенные хромосомы выстроились на экваторе клетки.','Сестринские хроматиды разошлись. Теперь это отдельные хромосомы, по четыре у каждого полюса.','Вокруг двух наборов формируются ядерные оболочки. Начинается разделение цитоплазмы.','Цитокинез завершён. Образовались две клетки с четырьмя хромосомами в каждой.'];
    const lab=bench('Деление клетки','На схеме исходная клетка имеет четыре хромосомы. Показаны клеточная граница, положения полюсов и перемещения хромосом.',
      {step:0},(s,g)=>{
        const k=s.step;
        if(k<3)g.ellipse(330,160,210,111,'#d9eae5','#78a797',3);
        else if(k===3){g.path([[124,159],[136,113],[178,72],[227,57],[269,63],[311,93],[330,107],[349,93],[391,63],[433,57],[482,73],[524,114],[536,160],[524,207],[480,247],[430,263],[386,251],[351,228],[330,213],[309,228],[266,251],[222,263],[176,247],[135,201]],'#78a797',3,'#d9eae5');}
        else {g.ellipse(213,160,104,95,'#d9eae5','#78a797',3);g.ellipse(447,160,104,95,'#d9eae5','#78a797',3);}
        if(k===0)g.ellipse(330,160,114,78,'','#8c9ba9',2);
        if(k>=3){for(const x of [222,438])g.ellipse(x,160,53,61,'#e4ecf1','#92a6b1',2);}
        const colors=[C.blue,C.red,C.blue,C.red];
        for(let i=0;i<4;i++){
          const y=99+i*40;
          if(k<=1){const x=k===1?330:265+(i*43)%129,cy=k===1?y:120+((i*37)%80);
            if(k===1){g.line(149,160,x,cy,'#9ab4aa');g.line(511,160,x,cy,'#9ab4aa');}
            g.line(x-8,cy-12,x+8,cy+12,colors[i],4);g.line(x+8,cy-12,x-8,cy+12,colors[i],4);
          } else {
            for(const dir of [-1,1]){
              const x=k===2?330+dir*(65+i*5):330+dir*108+(i%2)*18-9, cy=k===2?y:119+i*26;
              if(k===2)g.line(330+dir*180,160,x,cy,'#9ab4aa');
              g.path([[x-dir*8,cy-8],[x,cy],[x-dir*8,cy+8]],colors[i],4);
            }
          }
        }
        if(k===1||k===2){g.dot(149,160,7,C.amber);g.dot(511,160,7,C.amber);}
        return {metrics:[['Стадия',names[k]],['Клетки',k<4?'1':'2'],['Хромосомы',k<2?'4 удвоенные':k<4?'4 у каждого полюса':'4 в каждой клетке']],note:notes[k]};
      });
    lab.choice('step','Стадия',names);
    const next=s=>{s.step=Math.min(4,s.step+1);return s.step<4;};
    lab.action('Следующий шаг',next,true);lab.playback(next,1200);lab.finish();
  }

  function ecology() {
    const cols=20,rows=12;
    function population(s){
      const rng=seedRandom(409),cells=Array.from({length:cols*rows},(_,i)=>i);
      for(let i=cells.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[cells[i],cells[j]]=[cells[j],cells[i]];}
      let rabbits=new Set(cells.slice(0,s.start)),foxes=cells.slice(80,86).map(p=>({p,e:6}));
      const history=[[rabbits.size,foxes.length]];
      function neighbors(p){const x=p%cols,y=Math.floor(p/cols);return [y*cols+(x+1)%cols,y*cols+(x+cols-1)%cols,((y+1)%rows)*cols+x,((y+rows-1)%rows)*cols+x];}
      const pick=arr=>arr[Math.floor(rng()*arr.length)];
      for(let t=1;t<=s.step;t++){
        const moved=new Set(rabbits);
        for(const r of rabbits){moved.delete(r);const dest=neighbors(r).filter(q=>!moved.has(q));moved.add(dest.length?pick(dest):r);}
        rabbits=moved;
        if(t%4===0){for(const r of [...rabbits]){const free=neighbors(r).filter(q=>!rabbits.has(q));if(free.length)rabbits.add(pick(free));}}
        foxes=foxes.filter(f=>{const options=neighbors(f.p),food=options.filter(q=>rabbits.has(q));f.p=pick(food.length?food:options);f.e--;if(rabbits.delete(f.p))f.e+=s.rule?8:4;return f.e>0;});
        if(t%5===0){
          const young=[];
          for(const fox of foxes)if(fox.e>=15){
            const energy=Math.floor(fox.e/2);fox.e-=energy;young.push({p:fox.p,e:energy});
          }
          foxes.push(...young);
        }
        history.push([rabbits.size,foxes.length]);
      }
      return {rabbits,foxes,history};
    }
    const lab=bench('Поляна и популяции','Светлые кружки — зайцы, тёмные треугольники — лисы. У каждого зверя своё положение. График справа хранит ход этого прогона.',
      {start:36,rule:0,step:0},(s,g)=>{
        const {rabbits,foxes,history}=population(s);
        g.rect(17,38,347,243,'#d9e7d8',8);
        const xy=p=>[29+(p%cols)*17,57+Math.floor(p/cols)*18];
        for(let i=0;i<45;i++){const x=25+(i*73)%330,y=53+(i*53)%209;g.line(x,y,x+2,y-5,'#b5cdb5',1);}
        for(const r of rabbits){const [x,y]=xy(r);g.dot(x,y,4.3,'#faf8e7','#719078',1);g.line(x,y-3,x-1,y-7,'#7e9780',1.3);}
        for(const f of foxes){const [x,y]=xy(f.p);g.path([[x-5,y-4],[x-2,y-7],[x,y-3],[x+4,y-7],[x+6,y-2],[x,y+6]],'#613f36',1,'#bf7357');}
        const max=Math.max(40,Math.ceil(Math.max(...history.flat())/40)*40);
        const p=axes(g,[418,69,198,149],[0,Math.max(10,s.step)/2,Math.max(10,s.step)],[0,max/2,max],'Шаг','Особей');
        for(const [k,color] of [[0,C.green],[1,C.red]]){const points=history.map((v,i)=>p(i,v[k]));g.path(points,color,3);g.dot(...points.at(-1),4,color);}
        return {metrics:[['Шаг',String(s.step)],['Зайцы',String(rabbits.size)],['Лисы',String(foxes.length)],['Питание',(s.rule?8:4)+' тактов']],
          note:'Зелёная линия — зайцы, коралловая — лисы. Сохраните показатели перед сменой правила: сравнивайте прогоны на одинаковом шаге.'};
      });
    lab.range('start','Зайцев на старте',12,60,6,'',s=>s.step=0);
    lab.choice('rule','Энергия за добычу',['4 такта','8 тактов'],s=>s.step=0);
    const next=s=>{s.step=Math.min(60,s.step+1);return s.step<60;};
    lab.action('Шаг',next,true);lab.playback(next,430,'Запустить');lab.action('Повторить с той же поляны',s=>s.step=0);lab.finish();
  }
  Object.assign(window.LabScenes,{'reaction-rate':reaction,molecules,'ph-indicators':ph,'predator-prey':ecology,photosynthesis:flora,mendel,mitosis});
})();
