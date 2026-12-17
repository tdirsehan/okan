'use strict';
const $=id=>document.getElementById(id), field=$('field'), c=field.getContext('2d');
const back=document.createElement('canvas'), art=new Image(), opening=new Image(), bits=$('confetti'),fx=bits.getContext('2d');
const TAU=2*Math.PI,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b)),choice=a=>a[Math.floor(Math.random()*a.length)];
const rects=[[49,2,302,419],[465,3,322,403],[897,2,296,417],[62,442,305,393],[497,426,269,353],[888,420,314,417],[54,836,306,418],[464,837,313,417],[880,838,320,416]];
const frames=rects.map(()=>document.createElement('canvas'));
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
let state='home',prior='',score=0,best=0,round=1,lives=3,elapsed=0,age=0,levelTime=0,freeze=0,shield=0,immune=0,stars,balls,total,guys,hero,route=[],direction=0,flip=0,pending=0;
let w=15,h=13,unit,roads,graph,clock=0,particles=[],goal=-1,ready=false,muted=false,ac,mixer,soundtrack,rail,seed=1;
try{best=+localStorage.derbiRecord||0;muted=localStorage.derbiMuted==='true'}catch{}
$('record').textContent=best;
const clips={};
for(const id of ['tribun','gol','tepki']){
  clips[id]=fetch(id+'.mp3').then(r=>r.arrayBuffer()).catch(()=>null);
}
function audioStart(){
  if(muted)return;
  if(ac){if(ac.state==='suspended')ac.resume();return}
  try{
    ac=new (window.AudioContext||window.webkitAudioContext)();
    mixer=ac.createGain();mixer.gain.value=.68;mixer.connect(ac.destination);ac.resume();
    for(const id of Object.keys(clips))clips[id].then(data=>data&&ac.decodeAudioData(data)).then(buffer=>{
      if(!buffer)return;clips[id]=buffer;
      if(id==='tribun'){soundtrack=ac.createGain();soundtrack.gain.value=.54;soundtrack.connect(mixer);
        const loop=ac.createBufferSource();loop.loop=true;loop.buffer=buffer;loop.connect(soundtrack);loop.start();volume()}
    }).catch(()=>{});
  }catch{ac=null}
}
function volume(){
  if(soundtrack)soundtrack.gain.setTargetAtTime(state==='pause'?.1:state==='play'?.77:.45,ac.currentTime,.12);
}
function sample(id,volume=.74){
  if(!ac||muted||!clips[id]?.duration)return;
  const s=ac.createBufferSource(),g=ac.createGain();s.buffer=clips[id];g.gain.value=volume;
  s.connect(g).connect(mixer);s.start();
}
function note(f,end,d=.13,v=.16,type='sine',delay=0){
  if(!ac||muted)return;
  const osc=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+delay;
  osc.type=type;osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(end,t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  osc.connect(g).connect(mixer);osc.start(t);osc.stop(t+d);
}
function muteUI(){
  $('mute').setAttribute('aria-label',muted?'Sesi aç':'Sesi kapat');
  $('waves').setAttribute('d',muted?'M16 9l6 6m0-6-6 6':'M16 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14');
}
muteUI();
$('mute').onclick=()=>{muted=!muted;try{localStorage.derbiMuted=muted}catch{}audioStart();if(mixer)mixer.gain.setTargetAtTime(muted?0:.68,ac.currentTime,.025);muteUI()};
function change(s){state=s;age=0;volume()}
function setScreen(s){
  $('game').dataset.screen=s;$('home').hidden=s==='game';$('arena').hidden=s!=='game';
  $('skip').hidden=s!=='intro';$('pause').hidden=s!=='game';$('info').hidden=s==='game';
}
function start(){
  if(!ready||state!=='home')return;
  audioStart();change('intro');setScreen('intro');$('picture').classList.remove('pinch');
  note(365,247,.38,.22,'triangle');note(247,183,.55,.21,'triangle',.27);
}
$('start').onclick=start;
$('skip').onclick=begin;
function begin(){
  lives=3;score=elapsed=0;round=1;setScreen('game');
  w=innerHeight>innerWidth?11:15;h=w===11?15:13;
  level();
}
function menu(){
  $('modal').close();change('home');setScreen('home');$('picture').ariaLabel='Okan Buruk ve José Mourinho karşı karşıya.';$('picture').classList.remove('pinch');
}
function dialog(kind){
  const playing=kind==='pause',info=kind==='info';prior=state;change('pause');
  $('how').hidden=!info;$('results').hidden=info;
  $('return').hidden=info;
  $('headline').textContent=playing?'MOLA':'YAKALANDIN!';
  $('portrait').replaceChildren(frames[playing?5:3].cloneNode());
  const pic=$('portrait').firstChild;pic.getContext('2d').drawImage(frames[playing?5:3],0,0);
  $('summary').textContent=round+'. tur  ·  '+(total-(stars?.size||0)||0)+' yıldız  ·  '+Math.floor(elapsed)+' sn';
  $('total').textContent=score+' PUAN';
  $('continue').textContent=info?'ANLADIM':playing?'DEVAM ET':'TEKRAR OYNA';
  $('modal').showModal();
}
function unpause(){
  $('modal').close();if(prior==='over'){begin();return}
  state=prior;volume();if(state==='play')field.focus();
}
$('modal').oncancel=e=>{e.preventDefault();if(prior==='over')menu();else unpause()};
$('return').onclick=menu;$('continue').onclick=unpause;
$('info').onclick=()=>dialog('info');
$('pause').onclick=()=>{if(state==='play')dialog('pause')};
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&state==='play')dialog('pause');
  if(ac)(document.hidden?ac.suspend():ac.resume()).catch(()=>{});
});
const X=n=>n%w,Y=n=>Math.floor(n/w),at=(x,y)=>y*w+x;
function neighbors(n){
  return [X(n)>0?n-1:-1,X(n)<w-1?n+1:-1,n-w,n+w].filter(i=>i>=0&&i<w*h&&roads[i]);
}
function distances(target){
  const q=[target],dist=Array(w*h).fill(Infinity);dist[target]=0;
  for(let i=0;i<q.length;i++){
    const n=q[i];for(const j of graph[n])if(dist[j]===Infinity){q.push(j);dist[j]=dist[n]+1}
  }return dist;
}
function random(){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;
}
function maze(){
  seed=91821+round*479+w;roads=Array.from({length:w*h},(_,n)=>!(X(n)%2&&Y(n)%2));
  const edges=[];
  for(let n=0;n<w*h;n++){
    const x=X(n),y=Y(n);
    if((x+y)%2&&x>0&&y>0&&x<w-1&&y<h-1&&y!==Math.floor(h/2)-1)edges.push(n);
  }
  const build=()=>graph=roads.map((open,n)=>open?neighbors(n):[]);
  build();
  let removed=0;
  while(edges.length&&removed<Math.min(12+round*2,22)){
    const n=edges.splice(Math.floor(random()*edges.length),1)[0];
    if(graph[n].some(k=>graph[k].length<=2))continue;
    roads[n]=false;build();
    const d=distances(0);
    if(roads.some((b,i)=>b&&d[i]===Infinity)){roads[n]=true;build()}else removed++;
  }
}
function actor(n,face){return {n,to:n,u:0,prev:-1,face,x:X(n),y:Y(n),step:0,stun:0}}
function resetPlayers(){
  const home=at(Math.floor(w/4)*2,h-3);hero=actor(home,1);
  route=[];goal=-1;direction=1;flip=pending=0;shield=0;immune=1.7;
  guys=[actor(0,1),actor(w-1,-1)];
  if(round>=2)guys.push(actor(at(w-1,h-1),-1));
  if(round>=4)guys.push(actor(at(0,h-1),1));
  particles=[];freeze=1.04;
}
function level(){
  change('play');levelTime=0;maze();resetPlayers();stars=new Set();balls=new Set([at(0,h-1),at(w-1,h-1),at(2,0),at(w-3,0)]);
  for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
    const n=at(x,y);if(!balls.has(n)&&n!==hero.n)stars.add(n)
  }
  total=stars.size;fit();drawPitch();hud();$('message').textContent='TUR '+round;
  $('tip').textContent='Yön tuşlarına bas veya sahaya dokun.';
  field.focus({preventScroll:true});note(610,650);note(910,930,.17,.14,'sine',.14);
}
function pace(){return 1+Math.min(.9,elapsed*.0035+(round-1)*.09)}
function hud(){
  $('score').textContent=score;$('round').textContent=round;
  $('stars').textContent=(total-stars.size)+'/'+total;
  $('life').innerHTML=[0,1,2].map(n=>'<svg viewBox="0 0 26 23" class="'+(n>=lives?'lost':'')+'"><path d="M13 21 3 11C-3 4 7-3 13 4 19-3 29 4 23 11Z"/></svg>').join('');
  $('life').ariaLabel=lives+' can';
  if(score>best){best=score;$('record').textContent=best;try{localStorage.derbiRecord=best}catch{}}
}
function coords(e){
  const box=field.getBoundingClientRect(),x=(e.clientX-box.left)/box.width*(w+1)-1,y=(e.clientY-box.top)/box.height*(h+1)-1;
  let best=Infinity,n=0;
  roads.forEach((open,i)=>{if(open){const d=(X(i)-x)**2+(Y(i)-y)**2;if(d<best){best=d;n=i}}});return n;
}
function flipNow(){
  flip=.43;note(244,960,.18,.115,'triangle');note(910,230,.18,.07,'sine',.145);
  burst(hero.x,hero.y,7,'#fff4c6');
}
function dodge(){
  if(flip>0)pending=Math.min(3,pending+1);else flipNow();
}
function reverse(){
  if(hero.to!==hero.n){[hero.to,hero.n]=[hero.n,hero.to];hero.u=1-hero.u;hero.face*=-1}
}
function go(n){
  const d=distances(n);
  if(hero.to!==hero.n&&d[hero.n]+hero.u<d[hero.to]+1-hero.u)reverse();
  route=[];let i=hero.to;
  while(i!==n&&route.length<w*h){
    i=graph[i].find(next=>d[next]<d[i]);route.push(i);
  }
  goal=n;direction=0;dodge();
}
function steer(key){
  if(key){
    route=[];goal=-1;
    if(hero.n-hero.to===key)reverse();
    direction=hero.to-hero.n===key?0:key;
  }
  dodge();
}
const arrows=[...$('pad').querySelectorAll('button')];
function drive(code){
  if(state!=='play')return;
  const key={ArrowLeft:-1,ArrowRight:1,ArrowUp:-w,ArrowDown:w}[code];
  freeze=0;$('message').textContent='';audioStart();
  steer(key);
  const btn=arrows.find(b=>b.dataset.dir===code);
  if(btn){
    clearTimeout(btn.timer);btn.classList.add('flash');
    btn.timer=setTimeout(()=>btn.classList.remove('flash'),140);
  }
}
for(const btn of arrows){
  btn.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    e.preventDefault();drive(btn.dataset.dir);
  });
  // Keyboard and assistive clicks have no preceding pointer press.
  btn.addEventListener('click',e=>{if(e.detail===0)drive(btn.dataset.dir)});
  btn.addEventListener('contextmenu',e=>e.preventDefault());
}
field.addEventListener('pointerdown',e=>{
  if(e.button!==0||state!=='play')return;
  e.preventDefault();audioStart();freeze=0;$('message').textContent='';go(coords(e));
});
window.addEventListener('keydown',e=>{
  if(state==='pause'||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.target.tagName==='BUTTON'&&(e.key==='Enter'||e.code==='Space'))return;
  if(state==='home'&&(e.code==='Space'||e.key==='Enter')){e.preventDefault();start();return}
  if(state==='intro'&&['Escape','Enter',' '].includes(e.key)){begin();return}
  if(state!=='play')return;
  if(e.code==='KeyP'||e.key==='Escape'){dialog('pause');return}
  const code={KeyA:'ArrowLeft',KeyD:'ArrowRight',KeyW:'ArrowUp',KeyS:'ArrowDown'}[e.code]||e.code;
  if(code!=='Space'&&!arrows.some(b=>b.dataset.dir===code))return;
  e.preventDefault();if(!e.repeat)drive(code);
});
function nextPlayer(p){
  const choices=graph[p.n],straight=p.n+(p.n-p.prev);
  if(route.length)return route.shift();
  goal=-1;
  if(direction&&choices.includes(p.n+direction)){const n=p.n+direction;direction=0;return n}
  if(p.prev>=0&&choices.includes(straight))return straight;
  return choice(choices.filter(n=>n!==p.prev))??p.prev;
}
function nextFan(p,i){
  const choices=graph[p.n].filter(n=>n!==p.prev);
  if(!choices.length)return p.prev;
  if(choices.length===1)return choices[0];
  const d=distances(i===1&&route.length>2?route[2]:hero.to);
  if(Math.random()<Math.max(.07,.29-round*.035))return choice(choices);
  const cost=n=>(shield>0?-d[n]:d[n])+guys.filter(q=>q!==p&&q.to===n).length*2.5;
  return choices.reduce((a,b)=>cost(a)<cost(b)?a:b);
}
function move(p,delta,next){
  if(p.stun>0)return;
  if(p.to===p.n)p.to=next();
  if(p.to===p.n||p.to==null)return;
  if(X(p.to)!==X(p.n))p.face=Math.sign(X(p.to)-X(p.n));
  p.step+=delta;p.u+=delta;
  if(p.u>=1){p.prev=p.n;p.n=p.to;p.u-=1;p.to=next()}
  p.x=X(p.n)+(X(p.to)-X(p.n))*p.u;p.y=Y(p.n)+(Y(p.to)-Y(p.n))*p.u;
}
function burst(x,y,num,color){
  for(let i=0;i<num;i++){
    const a=Math.random()*TAU,r=Math.random()*2+.55;
    particles.push({x,y,dx:Math.cos(a)*r,dy:Math.sin(a)*r-1,life:.25+Math.random()*.32,color});
  }
}
function collect(){
  const n=at(Math.round(hero.x),Math.round(hero.y));
  if(Math.hypot(X(n)-hero.x,Y(n)-hero.y)>.41)return;
  if(stars.delete(n)){
    score+=10;burst(X(n),Y(n),10,'#ffda42');note(640+(total-stars.size)%5*85,1170,.11,.12);hud();
    if(!stars.size){
      score+=round*100;hud();change('cleared');sample('gol');$('message').textContent='TUR TAMAM!';
    }
  }else if(balls.delete(n)){
    score+=30;shield=4;hud();burst(X(n),Y(n),21,'#77ffff');note(408,1540,.39,.18,'triangle');
  }
}
function step(dt){
  if(freeze>0){freeze-=dt;if(freeze<=0)$('message').textContent='';return}
  elapsed+=dt;levelTime+=dt;immune=Math.max(0,immune-dt);shield=Math.max(0,shield-dt);
  flip=Math.max(0,flip-dt);
  if(!flip&&pending>0){pending--;flipNow()}
  const mult=pace();
  if(levelTime>18&&guys.length<3)guys.push(actor(hero.x<w/2?w-1:0,1));
  if(levelTime>45&&guys.length<4)guys.push(actor(hero.x<w/2?w*h-1:w*(h-1),-1));
  move(hero,dt*mult*(flip>0?4.52:3.62),()=>nextPlayer(hero));collect();
  if(state!=='play')return;
  for(const [i,p] of guys.entries()){
    p.stun=Math.max(0,p.stun-dt);
    move(p,dt*mult*(2.35+Math.min(1.55,elapsed*.013+round*.105)+i*.055),()=>nextFan(p,i));
    if(p.stun||immune>0||Math.hypot(p.x-hero.x,p.y-hero.y)>.63)continue;
    if(shield>0||flip>.066&&flip<.412){
      p.stun=shield>0?1.82:.93;score+=25;hud();burst(p.x,p.y,15,'#6decff');note(287,884,.2,.14);continue;
    }
    lives--;hud();sample('tepki',.55);note(274,65,.41,.32,'triangle');change('hit');
    $('message').textContent=lives?'YAKALANDIN!':'MAÇ BİTTİ';break;
  }
  $('pace').textContent=mult.toFixed(2).replace('.',',')+'×';
  $('shield').hidden=shield<=0;$('shield').firstChild.style.width=shield*25+'%';
  $('tip').textContent=shield>0?'Koruma · '+Math.ceil(shield)+' sn':levelTime>6?'Topu kap, 4 saniye korun.':'Yön tuşlarına bas veya sahaya dokun.';
}

function fit(){
  const dpi=Math.min(2,devicePixelRatio||1);
  bits.width=innerWidth*dpi;bits.height=innerHeight*dpi;fx.setTransform(dpi,0,0,dpi,0,0);
  $('pitch').style.setProperty('--ratio',(w+1)/(h+1));

  if($('arena').hidden)return;
  const arena=$('arena'),pad=$('pad'),hudBox=arena.querySelector('.hud');
  const css=getComputedStyle(arena);
  const side=getComputedStyle(pad).position==='absolute';
  const inline=[hudBox,$('tip'),pad].filter(el=>el.offsetHeight&&getComputedStyle(el).position!=='absolute');
  const space=arena.clientHeight-parseFloat(css.paddingBottom)-inline.reduce((sum,el)=>sum+el.offsetHeight+parseFloat(css.rowGap),0);
  let span=arena.clientWidth;
  if(side&&arena.offsetLeft===0)span=2*pad.getBoundingClientRect().left-innerWidth-20;
  const width=Math.min(span*.99,(space-4)*(w+1)/(h+1));
  $('pitch').style.width=Math.max(100,width)+'px';
  unit=Math.max(22,Math.round(width*dpi/(w+1)));
  field.width=back.width=unit*(w+1);field.height=back.height=unit*(h+1);
  c.setTransform(unit,0,0,unit,unit,unit);
  if(roads)drawPitch();
}
function block(g,x,y,a,b,r,color,stroke,weight=.04){
  g.beginPath();g.roundRect(x,y,a,b,r);g.fillStyle=color;g.fill();
  if(stroke){g.strokeStyle=stroke;g.lineWidth=weight;g.stroke()}
}
function circle(g,x,y,r,color){
  g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=color;g.fill();
}
function drawPitch(){
  const g=back.getContext('2d');
  g.setTransform(unit,0,0,unit,unit,unit);g.clearRect(-1,-1,w+1,h+1);
  block(g,-.95,-.91,w+.9,h+.88,.48,'#030d20','#447ba6',.07);
  block(g,-.84,-.85,w+.68,h+.65,.4,'#132e50','#83d9ff',.045);
  block(g,-.66,-.67,w+.32,h+.29,.28,'#086050','#031c33',.09);
  for(let x=0;x<w;x+=2)g.fillStyle='#7ee89810',g.fillRect(x-.5,-.58,1,h+.14);
  for(let i=0;i<4200;i++){
    g.fillStyle=i%2?'#03192c18':'#bdffcf1a';g.fillRect(Math.random()*w-.51,Math.random()*h-.51,.035,.056);
  }
  g.strokeStyle='#d1fbd933';g.lineWidth=.045;g.beginPath();g.arc((w-1)/2,(h-1)/2,2.12,0,TAU);g.stroke();
  g.fillStyle='#d1fbd933';g.fillRect(-.51,h/2-.52,w,.052);
  for(let i=0;i<w;i++){
    const col=i%3===1?'#ffcf40':i<w/2?'#4a9bff':'#fa4051';
    for(let y of [-.8,h-.36])block(g,i-.42,y,.84,.086,.04,col);
  }
  for(let n=0;n<roads.length;n++){
    if(roads[n])continue;
    const x=X(n),y=Y(n);
    const horizontal=x===0||roads[n-1],vertical=y===0||roads[n-w];
    const widths=[];
    for(const axis of [0,1]){
      if(axis===0&&!horizontal||axis===1&&!vertical)continue;
      let a=1,b=1;
      if(axis===0)while(x+a<w&&!roads[n+a])a++;
      if(axis===1)while(y+b<h&&!roads[n+b*w])b++;
      if(a+b>2)widths.push([a,b]);
    }
    if(!widths.length&&horizontal&&vertical)widths.push([1,1]);
    for(let [a,b] of widths){
    const left=x-.424,top=y-.456;
    block(g,left-.035,top+.15,a-.08,b-.11,.24,'#022436ac');
    block(g,left,top+.09,a-.15,b-.17,.22,'#05152c','#041025',.057);
    const gr=g.createLinearGradient(0,top,0,top+b-.17);
    gr.addColorStop(0,'#265999');gr.addColorStop(.2,'#193c70');gr.addColorStop(1,'#0c224c');
    block(g,left,top,a-.15,b-.17,.2,gr,'#65c7ff',.043);
    block(g,left+.079,top+.074,a-.31,b-.325,.149,'#06153140','#3d7aad',.023);
    if(a>=3||b>=3){
      g.save();g.translate(left+(a-.15)/2,top+(b-.17)/2);if(b>a)g.rotate(-Math.PI/2);
      for(let k=-1;k<=1;k++){
        g.fillStyle=k===0?'#ffbf2d':'#4481b2';g.beginPath();
        g.moveTo(k*.22-.13,.12);g.lineTo(k*.22,.12);g.lineTo(k*.22+.13,-.12);g.lineTo(k*.22,-.12);g.fill();
      }g.restore()
    }
    }
  }
}
function star(x,y,r){
  c.save();c.translate(x,y);c.beginPath();
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5-Math.PI/2,k=i%2?.53:1;
    c.lineTo(Math.cos(a)*r*k,Math.sin(a)*r*k)
  }
  c.closePath();c.lineJoin='round';c.strokeStyle='#b25a00';c.lineWidth=.07;c.stroke();
  c.fillStyle='#ffcf28';c.fill();c.strokeStyle='#fff192';c.lineWidth=.029;c.stroke();
  c.restore();
}
function foot(x,y){
  circle(c,x,y,.345+.025*Math.sin(clock*5),'#2ce1f0a1');
  circle(c,x,y,.26,'#fff');circle(c,x,y,.092,'#102247');
  for(let i=0;i<5;i++)circle(c,x+.223*Math.cos(i*TAU/5),y+.223*Math.sin(i*TAU/5),.055,'#102247');
}
function drawActor(p,i){
  const me=i<0,jump=me&&flip>0,u=1-flip/.43,air=jump?Math.sin(Math.PI*u):0;
  const run=Math.sin(p.step*4.5),jitter=p.stun>0?.045*Math.sin(clock*66):0;
  c.save();c.translate(p.x,p.y);
  c.beginPath();c.ellipse(0,.32,.43-air*.12,.118,0,0,TAU);c.fillStyle='#01182699';c.fill();
  if(me){
    c.strokeStyle=shield>0?'#56f8ff':'#ffea64';c.lineWidth=.045;
    c.beginPath();c.ellipse(0,.305,.47,.15,0,0,TAU);c.stroke();
    if(shield>0||immune>0){circle(c,0,-.1,.62,shield>0?'#41dfff45':'#fffbbe25');c.strokeStyle=shield>0?'#82f8ff':'#fff9';c.stroke()}
  }
  c.translate(jitter,-.12-(p.stun?0:.064*Math.abs(run))-.53*air);
  c.scale(p.face,1);
  const id=me?jump?(u<.09||u>.91?3:4):state==='cleared'?5:state==='hit'?3:[0,1,2,1][Math.floor(p.step*2.9)%4]:6+i%3;
  const img=frames[id],size=me?(jump?1.14:1.36):1.07;
  if(jump)c.rotate(TAU*(u-.072*Math.sin(TAU*u)));
  else if(!reduced)c.rotate(p.stun?.2:run*.052);
  if(p.stun)c.globalAlpha=.6;
  c.drawImage(img,-size*img.width/img.height*.5,-size/2,size*img.width/img.height,size);
  c.restore();
  if(p.stun)star(p.x,p.y-.83,.14);
  if(me&&!jump&&(levelTime<3||freeze>0)){
    c.fillStyle='#ffed72';c.beginPath();c.moveTo(p.x-.16,p.y-.99);c.lineTo(p.x+.16,p.y-.99);c.lineTo(p.x,p.y-.8);c.fill();
  }
}
function render(dt){
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,field.width,field.height);c.drawImage(back,0,0);
  c.setTransform(unit,0,0,unit,unit,unit);
  if(route.length){
    c.beginPath();c.moveTo(hero.x,hero.y);c.lineTo(X(hero.to),Y(hero.to));
    for(let n of route)c.lineTo(X(n),Y(n));
    c.strokeStyle='#fefcb280';c.lineWidth=.061;c.setLineDash([.12,.13]);c.stroke();c.setLineDash([]);
  }
  if(goal>=0){c.beginPath();c.arc(X(goal),Y(goal),.32+.04*Math.sin(clock*10),0,TAU);c.strokeStyle='#fff';c.lineWidth=.046;c.stroke()}
  for(let n of stars)star(X(n),Y(n),.198+.013*Math.sin(clock*4+n));
  for(let n of balls)foot(X(n),Y(n));
  guys.forEach((p,i)=>drawActor(p,i));drawActor(hero,-1);
  for(const p of particles){
    p.life-=dt;p.x+=p.dx*dt;p.y+=p.dy*dt;p.dy+=dt*5;
    if(p.life>0)circle(c,p.x,p.y,p.life*.104,p.color);
  }
  particles=particles.filter(p=>p.life>0);
}
function paper(){
  fx.clearRect(0,0,innerWidth,innerHeight);
  if(reduced||state==='play'||state==='pause')return;
  for(let i=1;i<=62;i++){
    const x=((i*617)%109)/109*innerWidth+Math.sin(clock+i)*29,y=((i*187+clock*(27+i%47))%(innerHeight+70))-35;
    fx.save();fx.translate(x,y);fx.rotate(i+clock*.92);
    fx.fillStyle=['#ffcb22','#56caff','#ff4747','#fff'][i%4];fx.globalAlpha=.72;
    fx.fillRect(0,0,Math.sin(clock*3+i)*4,9);fx.restore()
  }
}
let previous=0;
function tick(now){
  requestAnimationFrame(tick);
  const dt=Math.min(.05,(now-previous)/1000);previous=now;
  if(!ready||state==='pause')return;
  age+=dt;clock+=dt;paper();
  if(state==='home')return;
  if(state==='intro'){
    if(age>.72&&!$('picture').classList.contains('pinch')){
      $('picture').classList.add('pinch');note(760,140,.19,.3,'triangle');note(190,780,.21,.24,'sine',.1);sample('tepki',.46);
      $('picture').ariaLabel='José Mourinho, Okan Buruk’un burnunu sıkıyor.';
    }
    if(age>2.14)begin();return
  }
  if(state==='play'){
    const ticks=Math.ceil(dt/.012);
    for(let i=0;i<ticks&&state==='play';i++)step(dt/ticks);
  }else if(state==='cleared'&&age>1.55){round++;level()}
  else if(state==='hit'&&age>1.06){
    if(lives){resetPlayers();change('play');$('message').textContent=lives+' CAN';levelTime=0}
    else{state='over';dialog('over');return}
  }
  render(dt);
}
window.addEventListener('resize',fit);
art.src='oyuncular.webp';opening.src='derbi.webp?v=2';
Promise.all([art.decode(),opening.decode()]).then(()=>{
  rects.forEach(([x,y,w,h],i)=>{
    const img=frames[i];img.width=w;img.height=h;
    const g=img.getContext('2d');g.drawImage(art,x,y,w,h,0,0,w,h);
    const pixels=g.getImageData(0,0,w,h);
    for(let j=3;j<pixels.data.length;j+=4)if(pixels.data[j]<65)pixels.data[j]=0;
    g.putImageData(pixels,0,0)
  });
  ready=true;fit();$('start').disabled=false;$('start').lastChild.textContent='OYNA';requestAnimationFrame(tick)
}).catch(()=>{$('start').lastChild.textContent='TEKRAR YÜKLE';$('start').disabled=false;$('start').onclick=()=>location.reload()});
