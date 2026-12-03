(() => {
  'use strict';
  const { C, fmt, rad, bench, axes, seedRandom } = window.LabStudio;
  function cube() {
    const vertices=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
    const edges=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
    function cut(s) {
      const signed=p=>(s.plane?p[0]+p[1]+p[2]:p[2])-s.h;
      const pts=[];
      for (const [i,j] of edges) {
        const a=vertices[i],b=vertices[j],u=signed(a),v=signed(b);
        if (u*v>0) continue;
        const t=u/(u-v);
        if(Number.isFinite(t))pts.push(a.map((x,k)=>x+t*(b[k]-x)));
      }
      const flat=p=>s.plane?[(p[0]-p[1])/Math.sqrt(2),(p[0]+p[1]-2*p[2])/Math.sqrt(6)]:[p[0],p[1]];
      pts.sort((a,b)=>{const [ax,ay]=flat(a),[bx,by]=flat(b);return Math.atan2(ay,ax)-Math.atan2(by,bx);});
      const xy=pts.map(flat), area=Math.abs(xy.reduce((sum,[x,y],i)=>{const [u,v]=xy[(i+1)%xy.length];return sum+x*v-u*y;},0))/2;
      return {pts,xy,area};
    }
    const lab=bench('Куб и истинная форма сечения','Слева — пространственная проекция. Справа — вид перпендикулярно секущей плоскости, в котором углы и пропорции сохраняются.',
      {plane:0,h:0,yaw:32,pitch:22},(s,g)=>{
        const a=rad(s.yaw),b=rad(s.pitch);
        const project=([x,y,z])=>[209+83*(x*Math.cos(a)-y*Math.sin(a)),159-83*(z*Math.cos(b)-(x*Math.sin(a)+y*Math.cos(a))*Math.sin(b))];
        const {pts,xy,area}=cut(s);
        g.path([0,1,5,4].map(i=>project(vertices[i])),null,0,'#dbe6ed');
        g.path([4,5,6,7].map(i=>project(vertices[i])),null,0,'#e5edf1');
        edges.forEach(([i,j])=>g.path([project(vertices[i]),project(vertices[j])],'#819ba9',1.8));
        g.path(pts.map(project),C.blue,3,'rgba(86,167,199,.57)');pts.forEach(p=>g.dot(...project(p),4,C.ink));
        g.line(405,40,405,273,C.line,1);g.text('Сечение',525,45,22,C.ink,'center');
        const corners=xy.map(([x,y])=>[530+x*52,157-y*52]);g.path(corners,C.blue,3,'#c8e2ec');
        corners.forEach(p=>g.dot(...p,4,C.red));g.text(pts.length===6?'6 вершин':'4 вершины',530,271,17,C.ink,'center');
        return {metrics:[['Плоскость',s.plane?'x + y + z = '+fmt(s.h):'z = '+fmt(s.h)],['Вершины',String(pts.length)],['Площадь',fmt(area)+' кв. ед.']],
          note:s.plane?'Все вершины отмечены точками пересечения плоскости с рёбрами. В центральном положении шесть сторон равны.':'Плоскость параллельна грани. При повороте вида её квадратное сечение сохраняется.'};
      });
    lab.choice('plane','Семейство плоскостей',['Параллельно грани','Поперёк диагонали']);
    lab.range('h','Положение h',-.8,.8,.1);lab.range('yaw','Поворот',-180,180,1,'°');
    lab.range('pitch','Наклон вида',-65,65,1,'°');lab.rotate('yaw');lab.finish();
  }

  function parabola() {
    const lab=bench('График функции','Шаг сетки одинаков в обоих направлениях. Вершина и ось симметрии пересчитываются при изменении коэффициентов.',
      {a:1,b:0,c:0},(s,g)=>{
        const f=x=>s.a*x*x+s.b*x+s.c, p=(x,y)=>[330+26*x,155-26*y];
        for(let x=-11;x<=11;x++)g.path([p(x,-5),p(x,5)],x===0?C.ink:C.pale,x===0?2:1);
        for(let y=-5;y<=5;y++)g.path([p(-11,y),p(11,y)],y===0?C.ink:C.pale,y===0?2:1);
        for(const x of [-10,-5,5,10])g.text(x,p(x,0)[0],172,14,C.ink,'center');
        g.text('x',630,153,19);g.text('y',334,15,18);
        for(const y of [-4,-2,2,4])g.text(y,318,p(0,y)[1],14,C.ink,'right');
        g.ctx.save();g.ctx.beginPath();g.ctx.rect(44,25,572,260);g.ctx.clip();
        g.path(Array.from({length:401},(_,i)=>{const x=-11+i*22/400;return p(x,f(x));}),C.blue,4);
        const x0=s.a?-s.b/(2*s.a):0;
        if(s.a){g.dashed(()=>g.path([p(x0,-5),p(x0,5)],C.red,1.5));g.dot(...p(x0,f(x0)),6,C.red);}
        g.ctx.restore();
        return {metrics:[['Коэффициенты',[s.a,s.b,s.c].join(' / ')],['Вершина',s.a?'('+fmt(x0)+'; '+fmt(f(x0))+')':'Нет'],['Ветви',s.a>0?'Вверх':s.a<0?'Вниз':'Нет']],
          note:s.a?'В точке x = '+fmt(x0)+' функция принимает '+(s.a>0?'наименьшее':'наибольшее')+' значение '+fmt(f(x0))+'.':'При a = 0 получается '+(s.b?'прямая с наклоном '+fmt(s.b):'постоянная функция y = '+s.c)+'.'};
      });
    for(const key of ['a','b','c'])lab.range(key,'Коэффициент '+key,-3,3,1);
    lab.finish();
  }

  function pythagoras() {
    const lab=bench('Квадраты на сторонах','Все три квадрата построены в одном масштабе. Маленькая ячейка сетки соответствует единице площади.',
      {a:3,b:4,reveal:false},(s,g)=>{
        const tri=[[0,0],[s.a,0],[0,s.b]];
        const squares=tri.map((v,i)=>{const w=tri[(i+1)%3],dx=w[0]-v[0],dy=w[1]-v[1];return [v,w,[w[0]+dy,w[1]-dx],[v[0]+dy,v[1]-dx]];});
        const all=squares.flat(),xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);
        const mx=(Math.min(...xs)+Math.max(...xs))/2,my=(Math.min(...ys)+Math.max(...ys))/2;
        const scale=Math.min(550/(Math.max(...xs)-Math.min(...xs)),270/(Math.max(...ys)-Math.min(...ys)));
        const p=([x,y])=>[330+(x-mx)*scale,160-(y-my)*scale];
        const areas=[s.a*s.a,s.a*s.a+s.b*s.b,s.b*s.b],colors=['#bddce8','#e9bd9f','#a4cbb8'];
        squares.forEach((square,i)=>{
          g.path(square.map(p),C.ink,2,colors[i]);
          const [a,b,,d]=square, count=i===0?s.a:i===2?s.b:0;
          for(let n=1;n<count;n++){
            const v=(u,w,k)=>u.map((x,j)=>x+(w[j]-x)*k);
            g.path([v(a,b,n/count),v(d,square[2],n/count)].map(p),'#ffffffaa',1);
            g.path([v(a,d,n/count),v(b,square[2],n/count)].map(p),'#ffffffaa',1);
          }
          const center=p([(a[0]+square[2][0])/2,(a[1]+square[2][1])/2]);
          g.text(i===1&&!s.reveal?'?':areas[i],...center,25,C.ink,'center',700);
        });
        g.path(tri.map(p),C.ink,2,C.white);
        g.path([[.34,0],[.34,.34],[0,.34]].map(p),C.ink,2);
        return {metrics:[['Первый квадрат',s.a*s.a+' ед²'],['Второй квадрат',s.b*s.b+' ед²'],['Третий квадрат',s.reveal?areas[1]+' ед²':'?']],
          note:'Сложите площади двух квадратов на катетах и проверьте свой прогноз для квадрата на гипотенузе.'};
      });
    lab.range('a','Катет a',2,6,1,' ед.',s=>s.reveal=false);lab.range('b','Катет b',2,6,1,' ед.',s=>s.reveal=false);
    lab.question('Площадь третьего квадрата, ед²',null,(s,v)=>{s.reveal=v===s.a*s.a+s.b*s.b;lab.render();return s.reveal;},'Сложите площади квадратов, а не длины их сторон.');
    lab.finish();
  }

  function coin() {
    const lab=bench('Частота орла в серии','Горизонталь отмечает теоретическую вероятность. Линия показывает накопленную долю орлов, начиная с первого броска.',
      {seed:73,series:[]},(s,g)=>{
        const n=s.series.length,heads=s.series.reduce((a,b)=>a+b,0);
        const limit=Math.max(10,Math.ceil(n/10)*10);
        const pos=axes(g,[66,49,525,184],[0,limit/2,limit],[0,.25,.5,.75,1],'Номер броска','Доля орлов');
        g.dashed(()=>g.path([pos(0,.5),pos(limit,.5)],C.red,2));
        let h=0;const path=s.series.map((x,i)=>{h+=x;return pos(i+1,h/(i+1));});g.path(path,C.blue,2.4);
        if(n)g.dot(...path.at(-1),5,C.blue);
        s.series.slice(-12).forEach((v,i)=>{g.dot(85+i*28,292,10,v?C.amber:C.aqua);g.text(v?'О':'Р',85+i*28,292,12,C.ink,'center');});
        return {metrics:[['Броски',String(n)],['Орлы / решки',heads+' / '+(n-heads)],['Частота',n?fmt(heads/n,3):'—']],
          note:n?'Отклонение от 0,5 равно '+fmt(Math.abs(heads/n-.5),3)+'. Запишите долю перед следующей серией.':'До первого броска относительная частота ещё не определена.'};
      });
    let rng=seedRandom(73);
    function run(s,count){for(let i=0;i<count;i++)s.series.push(rng()<.5?1:0);}
    for(const n of [1,10,90])lab.action(n===1?'Бросить один раз':'Ещё '+n+' бросков',s=>run(s,n),n===10);
    lab.action('Другая серия',s=>{s.seed+=17;s.series=[];rng=seedRandom(s.seed);});
    lab.finish(s=>{rng=seedRandom(s.seed);});
  }
  Object.assign(window.LabScenes,{'model-3d':cube,parabola,pythagoras,coin});
})();
