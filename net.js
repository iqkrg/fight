// Онлайн 1 на 1: lockstep по тикам. Телефоны шлют друг другу только нажатия,
// бой каждый считает сам. Хост = левый боец (P1), гость = правый (P2).
(function(){
'use strict';
const F=window.FNET;if(!F)return;
const DT=1/60,WIN=40,PFX='m4fight-v1-';
const Q=new URLSearchParams(location.search);
const ROOM=(Q.get('room')||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);
const HOST=Q.get('host')==='1';const DBG=Q.get('dbg')?[]:null;window.NETDBG=DBG;

// ---------- детерминированная математика (одинакова на iPhone и Android) ----------
const PI=Math.PI,TAU=2*PI,HPI=PI/2,sqrt=Math.sqrt,abs=Math.abs,rnd=Math.round;
function dsin(x){if(!isFinite(x))return NaN;x=x-rnd(x/TAU)*TAU;if(x>HPI)x=PI-x;else if(x<-HPI)x=-PI-x;const x2=x*x;
  return x*(1+x2*(-1/6+x2*(1/120+x2*(-1/5040+x2*(1/362880+x2*(-1/39916800+x2*(1/6227020800+x2*(-1/1307674368000))))))))}
function dcos(x){return dsin(x+HPI)}
function datan(x){let s=1;if(x<0){x=-x;s=-1}let off=0;if(x>1){x=1/x;off=1}
  // два раза половиним угол: atan(x)=2·atan(x/(1+√(1+x²)))
  let k=1;for(let i=0;i<2;i++){x=x/(1+sqrt(1+x*x));k*=2}
  const x2=x*x;let r=0,t=x;for(let n=0;n<12;n++){r+=(n%2?-t:t)/(2*n+1);t*=x2}r*=k;if(off)r=HPI-r;return s*r}
function datan2(y,x){if(x>0)return datan(y/x);if(x<0)return y>=0?datan(y/x)+PI:datan(y/x)-PI;return y>0?HPI:y<0?-HPI:0}
function dhypot(){let s=0;for(let i=0;i<arguments.length;i++){const v=+arguments[i];s+=v*v}return sqrt(s)}
let seed=1;function rng(){seed=(seed+0x6D2B79F5)|0;let t=seed;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
const NM={random:Math.random,sin:Math.sin,cos:Math.cos,atan2:Math.atan2,hypot:Math.hypot};
function simTick(){Math.random=rng;Math.sin=dsin;Math.cos=dcos;Math.atan2=datan2;Math.hypot=dhypot;
  try{F.tick()}finally{Math.random=NM.random;Math.sin=NM.sin;Math.cos=NM.cos;Math.atan2=NM.atan2;Math.hypot=NM.hypot}}

// ---------- ввод: 11 кнопок -> число ----------
const BTN=F.BTN;
const enc=o=>{let m=0;BTN.forEach((b,i)=>{if(o[b])m|=1<<i});return m};
const dec=m=>{const o={};BTN.forEach((b,i)=>{o[b]=!!(m&(1<<i))});return o};

// ---------- состояние ----------
const S={ph:'lobby',pick:-1,mid:0,rm:0,seed:0,a:-1,b:-1,delay:6};
let R=null;           // последнее состояние соперника
let conn=null,peer=null,status='',lastRecv=0,rtt=0,desync=false;
let M=null;           // текущий матч
const HASHES=new Map();
function startMatch(mid,sd,a,b,delay){
  M={mid,simT:0,acc:0,lastAdv:performance.now(),D:delay,loc:new Map(),rem:new Map(),remMax:-1,stall:0};
  for(let t=0;t<delay;t++){M.loc.set(t,0);M.rem.set(t,0)}M.remMax=delay-1;
  seed=sd|0;HASHES.clear();desync=false;F.side=HOST?0:1;F.on=true;F.begin(a,b);hideUI();
}
function step(){
  const t=M.simT;M.loc.set(t+M.D,enc(F.inp()));
  const me=M.loc.get(t),op=M.rem.get(t);F.inputs=HOST?[dec(me),dec(op)]:[dec(op),dec(me)];
  simTick();F.inputs=null;M.simT++;if(DBG&&M.simT<1200)DBG.push(M.simT+'|'+seed+'|'+F.dump());M.loc.delete(t-WIN*2);M.rem.delete(t-WIN*2);
  if(M.simT%60===0){HASHES.set(M.simT,F.hash());if(HASHES.size>40)HASHES.delete(HASHES.keys().next().value)}
}
function frame(dt){
  if(!M||F.scene==='menu'){send();return}
  M.acc+=dt;let n=0;
  while(n<4){
    const ahead=M.remMax-M.simT; // насколько соперник впереди нас
    if(M.acc<DT&&!(ahead>M.D+2&&n<2))break;
    if(!M.rem.has(M.simT)){M.stall++;if(M.acc>DT*3)M.acc=DT*3;break}
    step();M.acc=Math.max(0,M.acc-DT);n++;M.lastAdv=performance.now();
  }
  send();
}
// ---------- сеть ----------
let lastSend=0;
function send(){if(!conn||!conn.open)return;const now=performance.now();if(now-lastSend<14)return;lastSend=now;
  const o={v:1,ph:F.scene==='menu'?'lobby':S.ph,pick:S.pick,mid:S.mid,rm:S.rm,ld:F.loaded&&F.cardsReady?1:0,ts:now,pong:R?R.ts:0,pdt:R?now-R._at:0};
  if(HOST){o.seed=S.seed;o.a=S.a;o.b=S.b;o.delay=S.delay}
  if(M){o.mmid=M.mid;const from=Math.max(0,M.simT+M.D-WIN);o.base=from;o.in=[];for(let t=from;t<M.simT+M.D;t++)o.in.push(M.loc.get(t)||0);
    const hk=[...HASHES.keys()];if(hk.length){const k=hk[hk.length-1];o.h=[k,HASHES.get(k)]}}
  try{conn.send(o)}catch(e){}
}
function recv(o){if(!o||o.v!==1)return;o._at=performance.now();lastRecv=o._at;
  if(o.pong){const r=o._at-o.pong-(o.pdt||0);if(r>0&&r<5000)rtt=rtt?rtt*.8+r*.2:r}
  R=o;
  if(M&&o.mmid===M.mid&&o.in){for(let i=0;i<o.in.length;i++){const t=o.base+i;if(t>=M.simT&&!M.rem.has(t))M.rem.set(t,o.in[i])}
    while(M.rem.has(M.remMax+1))M.remMax++}
  if(o.h&&HASHES.has(o.h[0])&&HASHES.get(o.h[0])!==o.h[1]&&!desync){desync=true;console.warn('[net] рассинхрон на тике',o.h[0])}
  if(!HOST&&o.mid>S.mid&&o.ph==='fight'){S.mid=o.mid;S.ph='fight';S.pick=-1;startMatch(o.mid,o.seed,o.a,o.b,o.delay)}
  if(o.ph==='lobby'&&F.scene==='over')goLobby();
  hostCheck();
}
function hostCheck(){if(!HOST||!R)return;
  const bothLoaded=F.loaded&&F.cardsReady&&R.ld;
  if(S.ph==='lobby'&&F.scene==='menu'&&S.pick>=0&&R.pick>=0&&bothLoaded)newMatch(S.pick,R.pick);
  else if(S.ph==='fight'&&F.scene==='over'&&S.rm===S.mid&&R.rm===S.mid)newMatch(S.a,S.b);
}
function newMatch(a,b){S.mid++;S.seed=(Math.random()*2**31)|0;S.a=a;S.b=b;S.ph='fight';S.pick=-1;
  S.delay=Math.max(4,Math.min(12,Math.ceil((rtt||120)/2/16.7)+3));startMatch(S.mid,S.seed,a,b,S.delay);send()}
function goLobby(){S.ph='lobby';S.pick=-1;M=null;F.scene='menu';F.inputs=null;showUI()}

window.NET={frame,
  pick(i){if(!conn||!conn.open){toast('Соперник ещё не подключился');return}if(!(F.loaded&&F.cardsReady)){toast('Ещё грузится…');return}S.pick=i;send();hostCheck()},
  rematch(){S.rm=S.mid;send();hostCheck()},
  toLobby(){goLobby();send()},
  draw(cx){if(!F.on)return;cx.save();cx.font='8px "Press Start 2P",monospace';cx.textAlign='left';
    const ok=conn&&conn.open&&performance.now()-lastRecv<2000;
    let s=ok?'ОНЛАЙН '+Math.round(rtt)+' мс':'НЕТ СВЯЗИ…';if(M&&M.stall&&ok&&performance.now()-lastRecv<2000){}
    if(desync)s+=' · РАССИНХРОН';
    if(M&&F.scene==='fight'&&performance.now()-M.lastAdv>800){cx.fillStyle='rgba(10,6,20,.75)';cx.fillRect(0,300,960,44);cx.textAlign='center';cx.font='11px "Press Start 2P",monospace';cx.fillStyle='#ffd86b';cx.fillText(ok?'Ждём соперника… (у него тормозит связь или свернул игру)':'Нет связи с соперником…',480,328);cx.textAlign='left';cx.font='8px "Press Start 2P",monospace'}
    cx.fillStyle='#000';cx.fillText(s,8,534);cx.fillStyle=ok?(desync?'#ffb14a':'#7fe08a'):'#ff6b6b';cx.fillText(s,7,533);
    if(F.scene==='menu'){const txt=S.pick<0?'Выбери бойца и жми «В БОЙ!»':R&&R.pick>=0?'Начинаем…':'Ждём выбор соперника…';
      cx.textAlign='center';cx.font='10px "Press Start 2P",monospace';cx.fillStyle='#000';cx.fillText(txt,481,186);cx.fillStyle='#ffd86b';cx.fillText(txt,480,185);
      if(R&&R.pick>=0){const n='Соперник: '+(F.roster[R.pick]?F.roster[R.pick].name:'?');cx.fillStyle='#fff';cx.fillText(n,480,205)}}
    if(F.scene==='over'&&S.rm===S.mid){cx.textAlign='center';cx.font='9px "Press Start 2P",monospace';cx.fillStyle='#ffd86b';cx.fillText(R&&R.rm===S.mid?"Начинаем…":"Ждём соперника…",480,526)}
    cx.restore()},
  get state(){return{S,M:M&&{simT:M.simT,D:M.D,stall:M.stall,remMax:M.remMax},rtt,desync,open:!!(conn&&conn.open),hash:M?F.hash():0,scene:F.scene}}
};

// ---------- экран «Онлайн» ----------
const css=`#nt{position:fixed;left:6px;top:6px;z-index:4;height:38px;padding:0 12px;border:2px solid #ffd86b;border-radius:8px;background:rgba(14,10,24,.7);color:#ffd86b;font:9px 'Press Start 2P',monospace}
#np{position:fixed;inset:0;z-index:7;display:none;align-items:center;justify-content:center;background:rgba(8,5,16,.86)}
#np .b{background:#1a1222;border:3px solid #ffd86b;border-radius:12px;padding:16px 18px;max-width:min(92vw,520px);color:#fff;font:10px 'Press Start 2P',monospace;line-height:1.9;text-align:center}
#np h3{margin:0 0 8px;color:#ffd86b;font-size:13px}#np button{margin:6px 4px;padding:10px 14px;border:2px solid #ffd86b;border-radius:8px;background:#b5453a;color:#fff;font:10px 'Press Start 2P',monospace}
#np button.g{background:#3a6fd8}#np input{width:7em;padding:8px;border:2px solid #ffd86b;border-radius:8px;background:#0e0a18;color:#ffd86b;font:14px 'Press Start 2P',monospace;text-align:center;text-transform:uppercase}
#np .code{font-size:22px;color:#7fe0ff;letter-spacing:4px}#np .s{color:#c9c0d8;font-size:8px}
#ntoast{position:fixed;left:50%;top:50px;transform:translateX(-50%);z-index:8;background:#1a1222;color:#ffd86b;border:2px solid #ffd86b;border-radius:8px;padding:8px 12px;font:9px 'Press Start 2P',monospace;display:none}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const btn=document.createElement('button');btn.id='nt';btn.textContent='ОНЛАЙН';document.body.appendChild(btn);
const pn=document.createElement('div');pn.id='np';pn.innerHTML='<div class="b"></div>';document.body.appendChild(pn);
const tst=document.createElement('div');tst.id='ntoast';document.body.appendChild(tst);
const box=pn.firstChild;
['touchstart','pointerdown','mousedown'].forEach(t=>{btn.addEventListener(t,e=>e.stopPropagation());pn.addEventListener(t,e=>e.stopPropagation())});
function toast(s){tst.textContent=s;tst.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>tst.style.display='none',2500)}
function hideUI(){pn.style.display='none';btn.style.display='none'}
function showUI(){btn.style.display=F.on?'none':'block'}
setInterval(()=>{btn.style.display=F.scene==='menu'&&!F.on?'block':'none'},500);
const link=c=>location.origin+location.pathname+'?room='+c;
function panel(html){box.innerHTML=html;pn.style.display='flex'}
btn.onclick=()=>panel(`<h3>ОНЛАЙН 1 НА 1</h3><div>Создай комнату и отправь ссылку другу</div>
 <button id="nc">СОЗДАТЬ КОМНАТУ</button><div style="margin-top:10px">или введи код друга</div>
 <input id="ncode" maxlength="6" autocomplete="off"> <button class="g" id="nj">ВОЙТИ</button><br><button class="g" id="nx" style="background:#555">ЗАКРЫТЬ</button>`)||bind();
function bind(){const $=id=>document.getElementById(id);
  $('nc').onclick=()=>{const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let c='';for(let i=0;i<4;i++)c+=A[Math.floor(Math.random()*A.length)];location.href='?room='+c+'&host=1'};
  $('nj').onclick=()=>{const c=$('ncode').value.toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.length<3){toast('Введи код');return}location.href='?room='+c};
  $('nx').onclick=()=>pn.style.display='none'}

// ---------- подключение (PeerJS: общий сервер знакомит телефоны, дальше напрямую) ----------
const ICE={iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']},
  {urls:['turn:openrelay.metered.ca:80','turn:openrelay.metered.ca:443','turn:openrelay.metered.ca:443?transport=tcp'],username:'openrelayproject',credential:'openrelayproject'}]};
function peerOpts(){const o={debug:1,config:ICE};const ps=Q.get('ps');if(ps){const [h,p]=ps.split(':');o.host=h;o.port=+p||9000;o.path='/';o.secure=false}return o}
function hostWait(){panel(`<h3>КОМНАТА</h3><div class="code">${ROOM}</div><div>Отправь ссылку другу:</div><div class="s" style="word-break:break-all">${link(ROOM)}</div>
  <button id="nsh">ОТПРАВИТЬ ССЫЛКУ</button><div class="s" id="nst">${status}</div>`);
  document.getElementById('nsh').onclick=()=>{const u=link(ROOM);if(navigator.share)navigator.share({title:'Место №4: Файт',text:'Го драться! Комната '+ROOM,url:u}).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(u).then(()=>toast('Ссылка скопирована'));}}
function setStatus(s){status=s;const e=document.getElementById('nst');if(e)e.textContent=s}
function wire(c){conn=c;c.on('open',()=>{setStatus('Соединились!');F.on=true;F.side=HOST?0:1;F.loadCards();setTimeout(()=>{if(F.scene==='menu')pn.style.display='none'},700);toast('Соперник на связи')});
  const LAG=+Q.get('lag')||0;c.on('data',LAG?o=>setTimeout(()=>recv(o),LAG*(.6+Math.random()*.8)):recv);c.on('close',()=>{toast('Соперник отключился');setStatus('Соперник отключился');if(F.scene!=='menu')goLobby()});c.on('error',e=>console.warn('[net] conn',e))}
function connect(){
  if(!window.Peer){panel('<h3>ОШИБКА</h3><div>Не загрузилась связь (peerjs)</div>');return}
  F.loadCards();
  if(HOST){hostWait();setStatus('Создаём комнату…');peer=new Peer(PFX+ROOM,peerOpts());
    peer.on('open',()=>setStatus('Ждём друга…'));
    peer.on('connection',c=>{if(conn&&conn.open){c.close();return}wire(c)});
    peer.on('error',e=>{console.warn('[net]',e);setStatus(e.type==='unavailable-id'?'Такая комната уже есть, создай новую':'Ошибка связи: '+e.type)});
    peer.on('disconnected',()=>{try{peer.reconnect()}catch(e){}});
  }else{panel(`<h3>КОМНАТА ${ROOM}</h3><div class="s" id="nst">Подключаемся…</div>`);peer=new Peer(undefined,peerOpts());
    let tries=0;const go=()=>{tries++;setStatus('Подключаемся… '+(tries>1?'(попытка '+tries+')':''));const c=peer.connect(PFX+ROOM,{reliable:false,serialization:'json'});wire(c);
      setTimeout(()=>{if(!c.open&&tries<6)go();else if(!c.open)setStatus('Не получилось. Проверь код или попробуй по Wi-Fi')},6000)};
    peer.on('open',go);peer.on('error',e=>{console.warn('[net]',e);if(e.type==='peer-unavailable')setStatus('Комната не найдена. Друг должен открыть её первым')});
  }
}
if(ROOM){F.on=true;F.side=HOST?0:1;addEventListener('load',connect)}
})();
