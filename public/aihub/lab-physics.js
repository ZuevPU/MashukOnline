(() => {
  'use strict';
  const { C, fmt, rad, bench, axes } = window.LabStudio;
  const gravity = 9.81;

  function fall() {
    const end = s => Math.sqrt(2*s.h/gravity);
    const height = (s,t) => Math.max(0,s.h-gravity*t*t/2);
    const lab = bench('Шарик и высотная рейка','Слева — положение шарика. Точки следа разнесены на равные интервалы времени. Справа — высота по показаниям секундомера.',
      { h:5,t:0 }, (s,g)=>{
        const y = h => 255-h*10;
        g.rect(42,258,168,10,C.ink,3);
        for (let h=0;h<=20;h++) {
          g.line(65,y(h),h%5?74:86,y(h),C.line,h%5?1:2);
          if (!(h%5)) g.text(h+' м',58,y(h),15,C.ink,'right');
        }
        g.dashed(()=>g.line(150,y(s.h),150,255,C.line));
        for (let t=0;t<s.t;t+=.16) g.dot(150,y(height(s,t)),3,C.aqua);
        const current=height(s,s.t);
        g.dot(150,y(current),10,C.red); g.dot(147,y(current)-3,2.4,'#f7c7bc');
        const p=axes(g,[285,53,315,195],[0,.5,1,1.5,2,2.5],[0,5,10,15,20],'t, с','Высота, м');
        const path=Array.from({length:71},(_,i)=>{const t=end(s)*i/70;return p(t,height(s,t));});
        g.path(path,C.blue,3); g.dot(...p(s.t,current),6,C.red);
        return {metrics:[['Высота старта',fmt(s.h)+' м'],['Секундомер',fmt(s.t)+' с'],['Над землёй',fmt(current)+' м']],
          note:current<1e-8?'Шарик у земли. Запишите время и измените высоту старта.':'Шарик движется из состояния покоя. Сравнивайте время в один и тот же момент — при касании земли.'};
      });
    lab.range('h','Высота старта',1,20,1,' м',s=>s.t=0);
    function advance(s) { s.t=Math.min(end(s),s.t+.05);return s.t<end(s); }
    lab.playback(advance,50,'Отпустить шарик');
    lab.action('Шаг 0,05 с',advance);
    lab.action('Вернуть наверх',s=>s.t=0);
    lab.finish();
  }

  function arc() {
    const vx=s=>s.v*Math.cos(rad(s.angle)), vy=s=>s.v*Math.sin(rad(s.angle));
    const duration=s=>2*vy(s)/gravity, top=s=>vy(s)**2/(2*gravity);
    const lab=bench('Траектория мяча','Оси показывают метры. Контур всей траектории и метки времени позволяют сравнить два броска при одинаковой скорости.',
      {v:10,angle:30,t:0},(s,g)=>{
        const p=axes(g,[63,47,535,190],[0,5,10,15,20,25],[0,3,6,9,12],'Расстояние, м','Высота, м');
        const point=t=>p(vx(s)*t,Math.max(0,vy(s)*t-gravity*t*t/2));
        const T=duration(s);
        const path=Array.from({length:90},(_,i)=>point(i*T/89));
        g.path(path,C.blue,3); for(let t=.2;t<T;t+=.2)g.dot(...point(t),3.2,C.blue);
        const high=point(T/2);g.dashed(()=>g.path([high,p(vx(s)*T/2,0)],C.line));
        const [x,y]=point(s.t);g.dot(x,y,8,C.red,C.white);g.dot(x-2,y-2,2,'#ffd0b6');
        return {metrics:[['Угол',s.angle+'°'],['Дальность',fmt(vx(s)*T)+' м'],['Верхняя точка',fmt(top(s))+' м']],
          note:'Время полёта '+fmt(T)+' с. Сейчас прошло '+fmt(s.t)+' с, высота мяча '+fmt(Math.max(0,vy(s)*s.t-gravity*s.t*s.t/2))+' м.'};
      });
    lab.range('angle','Угол броска',15,75,5,'°',s=>s.t=0); lab.range('v','Начальная скорость',5,15,1,' м/с',s=>s.t=0);
    lab.playback(s=>{s.t=Math.min(duration(s),s.t+.04);return s.t<duration(s);},40,'Бросить мяч');
    lab.action('В начало броска',s=>s.t=0); lab.finish();
  }

  function optics() {
    const media=['Воздух','Вода','Стекло'], n=[1,1.33,1.5];
    const lab=bench('Луч на границе сред','Пунктир — нормаль к границе. Углы измеряются от неё. Стрелки показывают направление распространения света.',
      {from:0,to:2,i:45},(s,g)=>{
        const blues=['#f5f7f6','#d4eaf1','#b9d7e2'];
        g.rect(0,0,660,160,blues[s.from]);g.rect(0,160,660,160,blues[s.to]);
        g.line(0,160,660,160,C.ink,2);g.dashed(()=>g.line(335,13,335,308,C.ink,1.5));
        g.text(media[s.from],21,28,23); g.text(media[s.to],21,287,23);
        const a=rad(s.i), k=n[s.from]*Math.sin(a)/n[s.to], tir=k>1;
        const point=(x,y,d=135)=>[335+d*x,160+d*y];
        g.arrow(point(-Math.sin(a),-Math.cos(a)),[335,160],C.red,4);
        const b=tir?a:Math.asin(k);
        g.arrow([335,160],point(Math.sin(b),tir?-Math.cos(b):Math.cos(b)),tir?C.red:C.blue,4);
        const angleArc=(start,finish,color,r)=>{ const path=Array.from({length:26},(_,i)=>point(Math.cos(start+(finish-start)*i/25),Math.sin(start+(finish-start)*i/25),r)); g.path(path,color,2); };
        angleArc(-Math.PI/2-a,-Math.PI/2,C.red,42);
        if(!tir)angleArc(Math.PI/2-b,Math.PI/2,C.blue,55);
        g.dot(335,160,5,C.ink);
        return {metrics:[['Падение',s.i+'°'],['Преломление',tir?'Нет луча':fmt(b*180/Math.PI)+'°'],['Показатели n',fmt(n[s.from])+' → '+fmt(n[s.to])]],
          note:tir?'Преломлённого луча нет. Угол превышает критический — наблюдается полное внутреннее отражение.':s.i===0?'При падении по нормали направление луча сохраняется.':n[s.from]===n[s.to]?'Показатели одинаковы, направление сохраняется.':n[s.to]>n[s.from]?'В среде с большим показателем луч отклонён к нормали.':'Луч отклонён от нормали.'};
      });
    lab.choice('from','Первая среда',media);lab.choice('to','Вторая среда',media);
    lab.range('i','Угол падения',0,80,1,'°'); lab.action('Поменять среды местами',s=>{[s.from,s.to]=[s.to,s.from];},true);
    lab.finish();
  }

  function buoyancy() {
    const names=['Дерево','Лёгкий пластик','Камень'], density=[.6,.9,2.5];
    const lab=bench('Кубик в аквариуме','У всех кубиков одинаковый размер. Смотрите на линию воды относительно верхней грани кубика.',
      {kind:0,drop:0},(s,g)=>{
        const water=143,base=273,size=71, ratio=density[s.kind];
        const target=ratio>1?base-size:water-size*(1-ratio);
        const y=45+(target-45)*s.drop;
        g.rect(66,water,526,base-water,'#bfdfed');g.rect(66,base,526,17,'#d6ccac');
        for(let i=0;i<22;i++)g.dot(79+i*23,281+(i%3)*2,2,'#ac9f83');
        g.path([[62,47],[62,292],[598,292],[598,47]],C.ink,5);
        const fill=['#bc814c','#5a9a97','#85919a'][s.kind];
        g.rect(293,y,size,size,fill,5);
        if(s.kind===0)for(let i=0;i<4;i++)g.path([[301,y+11+i*13],[321,y+8+i*13],[351,y+13+i*13]],'#8b5c39',2);
        if(s.kind===2)for(let i=0;i<8;i++)g.dot(301+(i*17)%53,y+9+(i*13)%51,2,'#566570');
        g.line(66,water,592,water,'#407e9b',3);g.text('Линия воды',81,water-14,17);g.text(names[s.kind],328,23,19,C.ink,'center');
        const finished=s.drop>=1;
        return {metrics:[['Материал',names[s.kind]],['Состояние',finished?(ratio>1?'На дне':'Плавает'):s.drop?'Опускается':'Над водой'],['Под водой',fmt(Math.min(1,Math.max(0,(y+size-water)/size))*100,0)+' %']],
          note:!finished?'Опустите кубик. Посмотрите, остановится ли он у поверхности.':ratio>1?'Камень плотнее воды. На дне он полностью погружён.':'Кубик легче равного объёма воды и остаётся у поверхности.'};
      });
    lab.choice('kind','Материал',names,s=>s.drop=0);
    lab.playback(s=>{s.drop=Math.min(1,s.drop+.05);return s.drop<1;},45,'Опустить кубик');
    lab.action('Вынуть кубик',s=>s.drop=0);lab.finish();
  }

  function balance() {
    const lab=bench('Плечи рычага','Длины показаны от опоры до груза. Угол балки условно обозначает направление перевеса.',
      {m1:2,l1:3,m2:3,l2:1},(s,g)=>{
        const left=s.m1*s.l1,right=s.m2*s.l2,angle=(right-left)*.012;
        const p=(u,v)=>[330+Math.cos(angle)*u-Math.sin(angle)*v,180+Math.sin(angle)*u+Math.cos(angle)*v];
        g.path([[330,180],[276,260],[384,260]],C.ink,2,'#9eb9c9');g.line(118,263,542,263,C.line,3);
        g.path([p(-231,0),p(231,0)],C.ink,10);
        for(let i=-4;i<=4;i++)g.dot(...p(i*50,0),3,C.white);
        function loadAt(pos,m,color){const [x,y]=p(pos,0);for(let i=0;i<m;i++)g.rect(x-17,y-13-i*12,34,10,color,3);}
        loadAt(-s.l1*50,s.m1,C.blue);loadAt(s.l2*50,s.m2,C.red);g.dot(330,180,5,C.amber);
        g.text('Левый груз',45,35,20,C.blue);g.text('Правый груз',615,35,20,C.red,'right');
        return {metrics:[['Слева',left+' кг·м'],['Справа',right+' кг·м'],['Балка',left===right?'Равновесие':left>right?'Ниже слева':'Ниже справа']],
          note:left===right?'Произведения массы на плечо совпали. Балка в равновесии.':'Чтобы уравновесить балку, измените массу или расстояние до опоры.'};
      });
    lab.range('m1','Масса слева',1,4,1,' кг');lab.range('l1','Плечо слева',1,4,1,' м');
    lab.range('m2','Масса справа',1,4,1,' кг');lab.range('l2','Плечо справа',1,4,1,' м');lab.finish();
  }
  Object.assign(window.LabScenes,{'free-fall':fall,'ball-arc':arc,refraction:optics,buoyancy,balance});
})();
