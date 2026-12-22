import assert from 'node:assert';import {createRequire} from 'node:module';import {spawn} from 'node:child_process';
import {Chess} from './site/chess.js';import * as C from './site/coach.js';
const p=spawn('node',['node_modules/stockfish/bin/stockfish-19-lite-single.js']);let buf='',cb;
p.stdout.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i);buf=buf.slice(i+1);cb&&cb(l)}});
const an=(fen,n=3,d=16)=>new Promise(r=>{const o=[];cb=l=>{const m=l.match(/multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/);if(m&&!/bound/.test(l))o[m[1]-1]={[m[2]]:+m[3],pv:m[4].trim().split(' ')};if(l.startsWith('bestmove'))r(o)};p.stdin.write(`setoption name MultiPV value ${n}\nposition fen ${fen}\ngo depth ${d}\n`)});
assert.equal(C.phase(new Chess().fen(),0),'opening');assert.equal(C.phase('8/8/4k3/8/4K3/8/4P3/8 w - - 0 1',0),'endgame');assert.equal(C.phase(new Chess().fen(),20),'middlegame');
assert.equal(C.intent('एंडगेम सिखाओ').next,'endgame');assert.equal(C.intent('chaal wapas lo').cmd,'back');assert.equal(C.intent('ye move kyun galat hai'),null);assert.equal(C.intent('इशारा दो').cmd,'hint');
assert.equal(C.pickReply([{cp:50,pv:['a']},{cp:-900,pv:['b']}],0,()=>.99),'a');
{const g=new Chess();for(const m of ['e4','e5','Nf3','Nc6'])g.move(m);const b=await an(g.fen());g.move('Nxe5');const a=await an(g.fen(),1);const j=C.judge(b,'f3e5',a);console.log('Nxe5',j);assert.equal(j.kind,'danger');assert.equal(C.toSan(g.fen(),a[0].pv)[0],'Nxe5')}
for(const [id,L] of Object.entries(C.LESSONS)){
 if(L.goal==='collect'){let q=[[L.fen,0]],seen=new Set,ok=0;while(q.length){const [f,n]=q.shift();const g=new Chess(f,{skipValidation:true});const b=f.split(' ')[0];if(!/p/.test(b)&&(id!=='pawn'||/Q/.test(b))){ok=n;break}for(const m of g.moves({verbose:true})){const f2=m.after.split(' ')[0]+' w - - 0 1';if(!seen.has(f2)&&n<9){seen.add(f2);q.push([f2,n+1])}}}console.log(id,'moves',ok);assert(ok>1,id);continue}
 const g=new Chess(L.fen);
 if(L.line){const mv=L.line.split(' ');let n=0;for(const s of mv){if(g.turn()===L.side){n++;const b=await an(g.fen(),3,14);const m=g.move(s);const a=await an(g.fen(),1,14);const j=C.judge(b,m.lan,a);if(j.loss>6)console.log(id,s,j)}else g.move(s)}assert.equal(L.hi.length,n,id);assert.equal(L.en.length,n,id);console.log(id,'ok',n)}
 else{const b=await an(L.fen,3,20);console.log(id,b.map(x=>C.toSan(L.fen,x.pv,5).join(' ')+' '+(x.mate!=null?'#'+x.mate:x.cp)));if(L.best)assert.equal(C.toSan(L.fen,b[0].pv)[0],L.best,id)}
}
for(const k in C.LINES.hi)assert(k in C.LINES.en,k);
const S=await import('./site/store.js');const s=S.fresh();assert.equal(S.nextLesson(s),'rook');s.start=1;assert.equal(S.nextLesson(s),'italian');assert.equal(S.finishLesson(s,'italian',1,100),2);assert.equal(S.nextLesson(s),'london');
S.addSlip(s,{fen:'x'},100);S.addSlip(s,{fen:'x'},100);assert.equal(s.slips.length,1);assert.equal(S.due(s,100).length,1);S.grade(s,'x',true,100);assert.equal(S.due(s,100).length,0);assert.equal(S.due(s,101).length,1);S.grade(s,'x',true,101);assert.equal(S.due(s,103).length,0);assert.equal(S.due(s,104).length,1);S.grade(s,'x',false,104);assert.equal(s.slips[0].box,0);
assert.equal(S.streak(s,102),2);assert.equal(S.streak(s,105),0);assert.equal(S.week(s,102).active,2);assert.equal(S.strength(s,'opening'),null);for(let i=0;i<10;i++)S.countMove(s,'opening',i<2,100);assert.equal(S.strength(s,'opening'),80);
assert.equal(C.intent('home chalo').cmd,'home');console.log('PASS');p.kill();
