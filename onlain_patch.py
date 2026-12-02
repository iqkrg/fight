import sys,re
p=sys.argv[1];s=open(p,encoding='utf-8').read()
def rep(a,b,cnt=1):
    global s
    n=s.count(a)
    assert n==cnt,(a[:80],n)
    s=s.replace(a,b)
# native random for audio (so sim RNG is not consumed by sound)
rep("a[i]=Math.random()*2-1","a[i]=RNDN()*2-1")
rep("n.start(t,Math.random()*.5)","n.start(t,RNDN()*.5)")
rep("const au=()=>{","const RNDN=Math.random.bind(Math);let NETI=null,NETSIDE=0,NETON=false,LOADED=false;const MEF=()=>NETSIDE===1?P2:P1;\nconst au=()=>{")
rep("const ids=Object.keys(CSH).filter(k=>pickable(k,f))","const ids=Object.keys(CARDJ).filter(k=>CSH[k]&&pickable(k,f))")
rep("Object.assign(ASC.rasul,CARDJ[id].sc);for(const a in CARDJ[id].J)CANIM[a]=id;","for(const q in CARDJ)if(CSH[q]||q===id){Object.assign(ASC.rasul,CARDJ[q].sc);for(const a in CARDJ[q].J)CANIM[a]=q}")
# tick inputs
rep("readInput(P1,gInv(P1,endT>0||frozen?{}:inp()));readInput(P2,gInv(P2,endT>0||frozen||IDLE2?{}:botInput(P2,P1)));",
    "readInput(P1,gInv(P1,endT>0||frozen?{}:(NETI?NETI[0]:inp())));readInput(P2,gInv(P2,endT>0||frozen||IDLE2?{}:(NETI?NETI[1]:botInput(P2,P1))));")
# roulette pick by any human
rep("if(f===P1&&!r.pick){const I=P1.I||{};","if(!f.bot&&!r.pick){const I=f.I||{};")
rep("if(roul&&roul.ph==='pick'&&roul.f===P1&&!roul.pick&&p.y>180&&p.y<320&&(p.x<300||p.x>W-300)){roul.pick=p.x<W/2?'r':'b';return}",
    "if(roul&&roul.ph==='pick'&&roul.f===MEF()&&!roul.pick&&p.y>180&&p.y<320&&(p.x<300||p.x>W-300)){if(NETON)TAP[p.x<W/2?'L':'R']=true;else roul.pick=p.x<W/2?'r':'b';return}")
# touch buttons follow my fighter
rep("if(b.ab!=null&&!(P1&&P1.def.ab))continue;if(b.ult&&!(P1&&ULT[P1.def.ab]))continue;",
    "const MF=MEF();if(b.ab!=null&&!(MF&&MF.def.ab))continue;if(b.ult&&!(MF&&ULT[MF.def.ab]))continue;")
a=s.index("function drawPad(){const ab=P1.def.ab;");b=s.index("// ---------- меню",a)
body=s[a:b].replace("function drawPad(){const ab=P1.def.ab;","function drawPad(){const P1=MEF(),ab=P1.def.ab;")
s=s[:a]+body+s[b:]
# loop
rep("function loop(n){acc+=Math.min(.25,(n-last)/1000);last=n;if(FREEZE)acc=0;while(acc>=DT){tick();acc-=DT}draw();requestAnimationFrame(loop)}",
    "function loop(n){const dt=Math.min(.25,(n-last)/1000);last=n;if(NETON&&window.NET)NET.frame(dt);else{acc+=dt;if(FREEZE)acc=0;while(acc>=DT){tick();acc-=DT}}draw();if(window.NET&&NET.draw)NET.draw(cx);requestAnimationFrame(loop)}")
# over screen
rep("const w=P1.wins>=2;txt(w?'ПОБЕДА!':'ПОРАЖЕНИЕ',W/2,200,30,w?'#ffd86b':'#fca5a5');txt((w?P1:P2).def.name+' побеждает',W/2,245,11,'#fff');",
    "const ME=MEF(),OP=ME===P1?P2:P1,w=ME.wins>=2;txt(w?'ПОБЕДА!':'ПОРАЖЕНИЕ',W/2,200,30,w?'#ffd86b':'#fca5a5');txt((w?ME:OP).def.name+' побеждает',W/2,245,11,'#fff');")
rep("if(scene==='over'){if(p.y>290&&p.y<336){if(p.x>300&&p.x<460){",
    "if(scene==='over'&&NETON){if(p.y>290&&p.y<336){if(p.x>300&&p.x<460)NET.rematch();if(p.x>500&&p.x<660)NET.toLobby()}return}\n  if(scene==='over'){if(p.y>290&&p.y<336){if(p.x>300&&p.x<460){")
# menu start
rep("if(p.x>W/2-110&&p.x<W/2+110&&p.y>450&&p.y<504)startFight();return}",
    "if(p.x>W/2-110&&p.x<W/2+110&&p.y>450&&p.y<504){if(NETON)NET.pick(sel);else startFight()}return}")
rep("if(scene==='menu'&&(e.code==='Enter'||e.code==='Space'))startFight()",
    "if(scene==='menu'&&(e.code==='Enter'||e.code==='Space')){if(NETON)NET.pick(sel);else startFight()}")
# loaded flag
rep("buildSheets();const l=document.getElementById('ld');","buildSheets();LOADED=true;const l=document.getElementById('ld');")
# net API
NETAPI="""
// ---------- онлайн: точки входа для net.js ----------
window.FNET={
  get on(){return NETON},set on(v){NETON=v},set side(v){NETSIDE=v},get side(){return NETSIDE},set inputs(v){NETI=v},
  get loaded(){return LOADED},get cardsReady(){return Object.keys(CSH).length>=Object.keys(CARDJ).length},loadCards(){loadCards()},
  get scene(){return scene},set scene(v){scene=v},get sel(){return sel},set sel(v){sel=v},roster:ROSTER,
  inp(){return inp()},BTN,tick(){tick()},
  begin(a,b){const A=ROSTER[a],B=ROSTER[b];IC=0;slowCnt=0;camZ=1;P1=mkF(A,WW/2-220,1,false);P2=mkF(B,WW/2+220,-1,false);for(const f of[P1,P2])f.wins=0;round=1;scene='fight';newRound()},
  hash(){let h=2166136261>>>0;const add=v=>{const s=String(typeof v==='number'?Math.round(v*1000):v);for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}};
    for(const f of[P1,P2]){add(f.hp);add(f.x);add(f.y);add(f.st);add(f.t);add(f.sp||0);add(f.wins)}add(clock);add(round);add(projs.length);return h},
  dump(){const o=[];for(const f of[P1,P2]){const r={};for(const k in f){const v=f[k];if(typeof v==='number'||typeof v==='string'||typeof v==='boolean')r[k]=v}o.push(r)}return JSON.stringify([o,clock,camX,camZ,projs.length,fx.length,parts.length])},\n  get P1(){return P1},get P2(){return P2},get round(){return round}};
"""
i=s.rindex("})();");s=s[:i]+NETAPI+s[i:]
open(p,'w',encoding='utf-8').write(s)
print('ok')
