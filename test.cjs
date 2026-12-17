const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'game.js'),'utf8');
const start=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b))
const program=start('let state=', 'try{best')+start('const X=', 'function level()')+start('function pace()', 'function hud()')+start('function nextPlayer','function burst')+start('function reverse','const arrows=')+`
for(let v=0;v<2;v++){
 w=v?11:15;h=v?15:13;
 for(round=1;round<=30;round++){
  maze();resetPlayers();
  if(roads.some((b,i)=>b&&(!Number.isFinite(distances(0)[i])||graph[i].length<2)))throw Error('unreachable');
  for(const key of [-1,1,-w,w]){
    const n=graph.findIndex((links,i)=>links.includes(i+key));
    hero=actor(n,1);route=[0];goal=0;
    steer(key);move(hero,.25,()=>nextPlayer(hero));
    if(hero.to!==n+key||route.length||goal!==-1)throw Error('direction input');
    steer(-key);move(hero,.1,()=>nextPlayer(hero));
    if(hero.to!==n||Math.abs(hero.u-.85)>.0001)throw Error('reversal');
  }
  resetPlayers();
  for(let i=0;i<1800;i++){
   if(i%51===0)steer(choice([-1,1,-w,w]));
   if(i%64===0)go(choice(roads.map((v,i)=>v?i:-1).filter(n=>n>=0)));
   move(hero,.043,()=>nextPlayer(hero));
   guys.forEach((g,j)=>move(g,.037,()=>nextFan(g,j)));
   for(let p of [hero,...guys])if(!roads[p.n]||!roads[p.to]||!graph[p.n].includes(p.to))throw Error(JSON.stringify(p));
  }
 }
}
console.log('60 connected layouts, player and pursuit routes OK');
`;
new Function('choice','dodge',program)(a=>a[Math.floor(Math.random()*a.length)],()=>{});
