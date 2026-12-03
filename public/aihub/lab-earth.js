(() => {
  'use strict';
  const { C, fmt, rad, clamp, bench, axes } = window.LabStudio;
  const quarters=['Март','Июнь','Сентябрь','Декабрь'];

  // Схематичная суша служит ориентиром при повороте глобуса.
  function earthTexture() {
    const w=512,h=256,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d');
    const land=[
      [[-168,66],[-132,72],[-112,70],[-94,76],[-57,53],[-81,46],[-82,25],[-100,18],[-82,9],[-103,17],[-121,34],[-128,52],[-160,58]],
      [[-80,10],[-62,12],[-36,-5],[-41,-22],[-55,-39],[-67,-55],[-76,-40],[-72,-18],[-81,-4]],
      [[-55,60],[-44,61],[-19,78],[-42,83],[-64,76]],
      [[-17,15],[-10,32],[10,37],[31,31],[43,13],[51,11],[43,-12],[33,-31],[19,-35],[12,-19],[9,-5],[-5,5]],
      [[-10,36],[-10,44],[1,50],[5,58],[15,71],[31,71],[35,61],[55,69],[91,77],[133,70],[170,68],[177,53],[142,48],[131,35],[120,27],[107,17],[107,7],[99,8],[95,20],[79,8],[70,21],[56,26],[48,14],[40,17],[33,31],[24,36],[15,38],[12,44],[4,42]],
      [[112,-22],[116,-34],[133,-35],[147,-39],[154,-27],[145,-16],[136,-12],[128,-15]],
      [[44,-13],[50,-12],[49,-24],[44,-25]], [[129,32],[141,45],[144,44],[137,33]],[[166,-46],[176,-38],[178,-38],[169,-47]],
      [[-180,-71],[-90,-74],[0,-69],[90,-70],[180,-72],[180,-90],[-180,-90]]
    ];
    ctx.fillStyle='white';
    for(const outline of land){ctx.beginPath();outline.forEach(([lon,lat],i)=>{const x=(lon+180)/360*w,y=(90-lat)/180*h;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();ctx.fill();}
    return ctx.getImageData(0,0,w,h).data;
  }
  function globePainter() {
    const texture=earthTexture(), side=240,canvas=document.createElement('canvas');
    canvas.width=canvas.height=side;const ctx=canvas.getContext('2d'),data=ctx.createImageData(side,side);
    const points=[];
    for(let y=0;y<side;y++)for(let x=0;x<side;x++){
      const u=(x+.5-side/2)/(side/2),v=(side/2-y-.5)/(side/2),w2=1-u*u-v*v;
      if(w2<0)continue;
      const w=Math.sqrt(w2),lat=Math.asin(v),lon=Math.atan2(u,w);
      points.push({i:(y*side+x)*4,u,v,w,lat,lon});
    }
    let last='';
    return (g,phase,tilt,yaw)=>{
      const key=[phase,tilt,yaw].join('/');
      if(key!==last){
        const dec=Math.asin(Math.sin(tilt)*Math.sin(phase));
        const solarLon=Math.atan2(Math.sin(phase)*Math.cos(tilt),-Math.cos(phase));
        const meridian=solarLon+rad(67+yaw),dir=solarLon-meridian;
        const sx=Math.cos(dec)*Math.sin(dir),sy=Math.sin(dec),sz=Math.cos(dec)*Math.cos(dir);
        for(const p of points){
          const lon=((p.lon+meridian)*180/Math.PI+540)%360-180,lat=p.lat*180/Math.PI;
          const idx=(Math.min(255,Math.floor((90-lat)/180*256))*512+Math.min(511,Math.floor((lon+180)/360*512)))*4;
          const land=texture[idx+3]>110,light=p.u*sx+p.v*sy+p.w*sz;
          const grid=(Math.abs(lat/30-Math.round(lat/30))<.018 || Math.abs(lon/30-Math.round(lon/30))<.016);
          const band=Math.abs(Math.abs(lat)-50)<.76;
          const rgb=band?[245,192,112]:light>=0?(land?[164,198,161]:[73,146,178]):(land?[59,91,98]:[34,66,88]);
          const shade=band?1:(.85+.15*p.w)*(grid?1.19:1);
          for(let c=0;c<3;c++)data.data[p.i+c]=rgb[c]*shade;
          data.data[p.i+3]=255;
        }
        ctx.putImageData(data,0,0);last=key;
      }
      g.ctx.drawImage(canvas,370,44,236,236);
      g.line(488,24,488,44,'#e6b878',2);g.line(488,280,488,294,'#e6b878',2);
      g.text('С',501,31,16,'#f0cf97');g.text('Ю',501,289,16,'#f0cf97');
    };
  }
  function stars(g) {
    g.clear(C.night);
    for(let i=0;i<55;i++)g.dot(7+(i*139)%648,7+(i*i*29)%305,i%5===0?1.4:.8,i%3?'#6f8a9d':'#b7c6cb');
  }
  function seasons() {
    const paint=globePainter();
    const lab=bench('Орбита и освещение Земли','Слева — четыре положения на орбите и постоянное направление оси. Справа — увеличенная Земля со стороны экватора. Охрой отмечены параллели 50°. Размеры условны.',
      {season:1,tilt:1,yaw:0},(s,g)=>{
        const phase=rad(s.season*90),tilt=rad(s.tilt?23.44:0);
        const dec=Math.asin(Math.sin(tilt)*Math.sin(phase)),day=24*Math.acos(-Math.tan(rad(50))*Math.tan(dec))/Math.PI;
        stars(g);const x=158,y=164;g.ellipse(x,y,112,55,'','#778da1',1.5);
        g.dot(x,y,23,'#f4bd62');g.dot(x-5,y-5,12,'#f6ce84');
        for(let i=0;i<4;i++){
          const a=i*Math.PI/2,px=x+112*Math.cos(a),py=y+55*Math.sin(a);
          g.dot(px,py,i===s.season?12:5,i===s.season?'#78b7cf':'#8ca3b0');
          const dx=17*Math.sin(tilt);g.line(px-dx,py-17,px+dx,py+17,i===s.season?'#f2d09b':'#718b9a',1.8);
        }
        g.text('Орбита Земли',28,35,20,'#eff4f5');g.text(quarters[s.season],158,265,21,'#e8cf9a','center');
        paint(g,phase,tilt,s.yaw);
        return {metrics:[['Положение',quarters[s.season]],['День на 50° с. ш.',fmt(day)+' ч'],['День на 50° ю. ш.',fmt(24-day)+' ч']],
          note:!s.tilt?'Без наклона оси на обеих широтах круглый год по 12 часов дня.':Math.abs(day-12)<.01?'Равноденствие. На обеих широтах светлая часть суток около 12 часов.':'Сейчас длиннее день в '+(day>12?'Северном':'Южном')+' полушарии. Поверните модель или сравните противоположное положение на орбите.'};
      });
    lab.choice('season','Положение на орбите',quarters);lab.choice('tilt','Наклон оси',['Без наклона','23,44°']);
    lab.range('yaw','Повернуть вид глобуса',-180,180,1,'°');lab.rotate('yaw');lab.finish();
  }

  function moon() {
    const names=['Новолуние','Первая четверть','Полнолуние','Последняя четверть'];
    const lab=bench('Луна с орбиты и с Земли','Слева вид сверху, свет приходит справа. Справа — видимый с Земли диск в тот же момент. Орбита и размеры показаны схематично.',
      {phase:0,labels:1},(s,g)=>{
        stars(g);const a=rad(s.phase*90),lit=(1-Math.cos(a))/2;
        g.ellipse(158,160,102,74,'','#7c92a2',1.5);g.dot(158,160,23,'#66a8bf');
        g.ellipse(154,158,9,15,'#b9c99d','',0,-.5);
        const mx=158+102*Math.cos(a),my=160-74*Math.sin(a);
        g.dot(mx,my,11,'#91a1b3');g.ctx.save();g.ctx.beginPath();g.ctx.arc(mx,my,11,0,Math.PI*2);g.ctx.clip();g.rect(mx,my-11,12,23,'#e7ddba');g.ctx.restore();
        for(let k=0;k<3;k++)g.arrow([329,91+k*54],[286,91+k*54],'#d9b66d',2);
        g.text('Солнечный свет',310,269,15,'#efe1bf','center');
        const cx=496,cy=152,r=96,sx=Math.sin(a),sz=-Math.cos(a);
        g.dot(cx,cy,r,'#425368','#8497a4',1.5);
        // Для главных фаз линия терминатора совпадает с краем или диаметром.
        g.ctx.save();g.ctx.beginPath();g.ctx.arc(cx,cy,r,0,2*Math.PI);g.ctx.clip();
        if(sz>.99)g.rect(cx-r,cy-r,2*r,2*r,'#e5dfcb');
        else if(Math.abs(sx)>.99)g.rect(sx>0?cx:cx-r,cy-r,r,2*r,'#e5dfcb');
        for(let i=0;i<28;i++){
          const x=(i*37%173)-85,y=(i*i*13%157)-75,k=4+i%6;
          if(x*x+y*y>r*r*.85)continue;
          const bright=sx*x/r+sz*Math.sqrt(1-(x*x+y*y)/(r*r))>0;
          g.ellipse(cx+x,cy+y,k,k*.77,bright?'#c6c2b3':'#38495b');
        }
        g.ctx.restore();g.text(s.labels?names[s.phase]:'Вид с Земли',cx,282,19,'#f3f3e9','center');
        return {metrics:[['Положение',String(s.phase*90)+'°'],['Видимая светлая часть',fmt(lit*100,0)+' %'],['Фаза',s.labels?names[s.phase]:'Скрыта']],
          note:'Солнце освещает половину Луны. Доля видимого с Земли диска, на которую падает свет, составляет '+fmt(lit*100,0)+' %.'};
      });
    lab.range('phase','Положение Луны',0,3,1,n=>n*90+'°');lab.choice('labels','Название фазы',['Скрыто','Показано']);
    lab.question('Как называется фаза?',names,(s,i)=>s.phase===i,'Сравните освещённую сторону диска и место Луны на орбите.');lab.finish();
  }

  function zones() {
    const utcLabel=n=>'UTC'+(n<0?'−':'+')+Math.abs(n), dayLabel=k=>['предыдущие сутки','те же сутки','следующие сутки'][k+1];
    const lab=bench('Идеальные часовые пояса','Учебная развёртка долгот. Полосы имеют ширину 15°. У настоящих часовых поясов границы зависят и от административных решений.',
      {utc:22,offset:-5,lines:1,dates:0},(s,g)=>{
        const left=35,w=590/24,y=64,h=153;
        for(let i=0;i<24;i++) {
          const off=i-11,day=Math.floor((s.utc+off)/24),x=left+i*w;
          g.rect(x,y,w+.4,h,s.dates?['#d3d9e4','#d3e5ec','#f0d7ad'][day+1]:(i%2?'#d5e8ef':'#dfecf0'));
          if(s.lines)g.line(x,y,x,y+h,'#8ca6b4',1);
          if(off===s.offset){g.rect(x+1,y,w-2,h,'#507b9a');g.path([[x+2,y-9],[x+w-2,y-9],[x+w/2,y]],C.ink,1,C.ink);}
        }
        for(const off of [-9,-6,-3,0,3,6,9,12])g.text(off>0?'+'+off:off,left+(off+11.5)*w,236,15,C.ink,'center');
        g.text('Запад',37,38,20);g.text('Восток',626,38,20,C.ink,'right');
        if(s.dates){['Вчера','Сегодня','Завтра'].forEach((v,i)=>{g.rect(100+i*157,272,17,17,['#d3d9e4','#d3e5ec','#f0d7ad'][i],2);g.text(v,123+i*157,281,16);});}
        const local=s.utc+s.offset,hour=(local+24)%24;
        return {metrics:[['Пояс',utcLabel(s.offset)],['Местное время',String(hour).padStart(2,'0')+':00'],['Дата',dayLabel(Math.floor(local/24))]],
          note:'К '+String(s.utc).padStart(2,'0')+':00 UTC прибавили смещение '+s.offset+' ч. Слой даты показывает, где уже наступили другие сутки.'};
      });
    lab.range('utc','Время UTC',0,23,1,n=>String(n).padStart(2,'0')+':00');
    lab.range('offset','Пояс',-11,12,1,utcLabel);
    lab.choice('lines','Границы',['Скрыты','Показаны']);lab.choice('dates','Слой даты',['Выключен','Включён']);lab.finish();
  }

  function climate() {
    const months=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
    const temp=[-6,-5,0,7,14,18,21,19,13,7,1,-3],rain=[35,30,32,40,52,65,75,60,50,48,42,36];
    const lab=bench('Год на одной климатограмме','Синие столбцы читаются по левой шкале осадков. Коралловая линия — по правой шкале температуры. Тёмным отмечен выбранный месяц.',
      {month:6,temps:temp,rains:rain,t:21,r:75},(s,g)=>{
        const left=64,w=514,base=254,top=57,x=i=>left+(i+.5)*w/12,yRain=v=>base-v/150*(base-top),yTemp=v=>base-(v+30)/70*(base-top);
        g.text('Осадки, мм',left,29,18,C.blue);g.text('Температура, °C',609,29,18,C.red,'right');
        for(const tick of [0,50,100,150]){g.line(left,yRain(tick),left+w,yRain(tick),C.line,1);g.text(tick,left-8,yRain(tick),15,C.blue,'right');}
        for(const tick of [-30,-10,10,30,40])g.text(tick,left+w+10,yTemp(tick),15,C.red);
        s.rains.forEach((v,i)=>{g.rect(x(i)-13,yRain(v),26,base-yRain(v),i===s.month?C.blue:'#9fcbd9');g.text(months[i].slice(0,3),x(i),273,14,C.ink,'center');});
        const pts=s.temps.map((v,i)=>[x(i),yTemp(v)]);g.path(pts,C.red,3);pts.forEach((p,i)=>g.dot(...p,i===s.month?6:3,C.red));
        const sum=s.rains.reduce((a,b)=>a+b,0),amp=Math.max(...s.temps)-Math.min(...s.temps);
        return {metrics:[['Месяц',months[s.month]],['Амплитуда',fmt(amp)+' °C'],['Осадки за год',fmt(sum)+' мм']],
          note:months[s.month]+': '+s.t+' °C, '+s.r+' мм. Самый тёплый период: '+months.filter((_,i)=>s.temps[i]===Math.max(...s.temps)).join(', ')+'.'};
      });
    lab.range('month','Месяц',0,11,1,i=>months[i],s=>{s.t=s.temps[s.month];s.r=s.rains[s.month];});
    lab.range('t','Температура месяца',-30,40,1,' °C',s=>s.temps[s.month]=s.t);
    lab.range('r','Осадки месяца',0,150,1,' мм',s=>s.rains[s.month]=s.r);lab.finish();
  }

  function water() {
    const steps=['Испарение','Конденсация','Дождь','Поверхностный сток'];
    const notes=['С поверхности водоёма вода переходит в невидимый водяной пар.','При охлаждении из пара образуются мельчайшие капли облака.','Укрупнившиеся капли падают из облака на склон.','Вода течёт вниз по склону и попадает в водоём.'];
    const lab=bench('Путь воды','Стрелка показывает выбранный переход. Водяной пар невидим. Белое облако на схеме состоит из маленьких капель.',
      {step:0},(s,g)=>{
        g.clear('#dceef2');g.dot(91,70,28,'#efc36c');
        g.path([[0,218],[103,213],[205,227],[301,202],[459,141],[539,113],[660,163],[660,320],[0,320]],null,0,'#97b6a3');
        g.path([[0,236],[102,224],[212,238],[305,211],[459,147],[539,113],[470,181],[323,239],[207,258],[76,245],[0,258]],null,0,'#6e9782');
        g.path([[0,235],[97,225],[183,231],[245,246],[300,320],[0,320]],null,0,'#79b5cc');
        g.path([[505,142],[488,166],[451,174],[425,193],[353,211],[331,231],[248,244],[212,245]],'#78b7d0',8);
        [[336,78,39],[377,57,43],[422,67,41],[459,79,31]].forEach(([x,y,r])=>g.dot(x,y,r,'#fafcf8'));
        const paths=[[[148,209],[174,173],[195,132],[224,109]],[[241,105],[278,89],[316,80]],[[426,100],[416,123],[404,152]],[[479,169],[423,196],[351,217],[263,241]]];
        const pts=paths[s.step];g.path(pts,C.blue,4);g.arrow(pts.at(-2),pts.at(-1),C.blue,4);
        if(s.step===2)for(let i=0;i<10;i++)g.line(356+i*11,105+(i%3)*12,349+i*11,119+(i%3)*12,C.blue,2);
        g.text(steps[s.step],27,292,22,C.ink,'left',650);
        return {metrics:[['Процесс',steps[s.step]],['Шаг',(s.step+1)+' из 4']],note:notes[s.step]};
      });
    lab.choice('step','Процесс',steps);
    const next=s=>{s.step=Math.min(3,s.step+1);return s.step<3;};
    lab.action('Дальше',next,true);lab.playback(next,1100);lab.finish();
  }
  Object.assign(window.LabScenes,{seasons,'moon-phases':moon,'time-zones':zones,climograph:climate,'water-cycle':water});
})();
