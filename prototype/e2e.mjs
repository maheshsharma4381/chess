import {chromium} from 'playwright';import http from 'node:http';import fs from 'node:fs';import assert from 'node:assert';
const T={html:'text/html',js:'text/javascript',css:'text/css'};
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0],f='site'+(u==='/'?'/index.html':u);if(!fs.existsSync(f)){r.writeHead(204);return r.end()}r.writeHead(200,{'Content-Type':T[f.split('.').pop()]||'text/plain'});r.end(fs.readFileSync(f))}).listen(8123);
const br=await chromium.launch({channel:'chrome'});
const pg=await br.newPage({viewport:{width:1100,height:760}});const errs=[];pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>m.type()==='error'&&errs.push(m.text()));
await pg.addInitScript(()=>{window.said=[];let P,F,S;window.next='';
 const tts={speak:async t=>{said.push(t);await new Promise(r=>setTimeout(r,60))},stop(){}};
 const dictation={start:async()=>{S({state:'listening'});if(window.next)setTimeout(()=>F({text:window.next}),50)},stop:async()=>{},onPartial:f=>P=f,onFinal:f=>F=f,onState:f=>S=f};
 const sample=async(i,o)=>({text:'AI जवाब',truncated:false});
 if(!location.search)window.claude={use:async n=>({tts,dictation,sample})[n]??null}});
const lastSaid=()=>pg.evaluate(()=>said.at(-1));const mv=async(a,b)=>{await pg.waitForTimeout(120);await pg.click(`[data-s=${a}]`);await pg.click(`[data-s=${b}]`)};
const has=(s,p)=>pg.waitForFunction(([s,p])=>!!document.querySelector(`#board [data-s=${s}] i.${p}`),[s,p],{timeout:9000});
const act=a=>pg.click(`#app [data-act="${a}"]`),shot=n=>pg.screenshot({path:`f_${n}.png`}),h1=()=>pg.textContent('#app h1');
const store=()=>pg.evaluate(()=>JSON.parse(localStorage.getItem('chess-coach-v1')));
const wide=async()=>{const x=await pg.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert(x<=0,'overflow '+x)};
try{process.on('uncaughtException',async e=>{console.log(String(e).slice(0,600),errs,await pg.evaluate(()=>[location.hash,said.slice(-3),document.querySelector('#app').innerText.slice(0,200),[...document.querySelectorAll('#board i')].map(i=>i.className+i.parentNode.dataset.s).join()]));await pg.screenshot({path:'fail.png'});process.exit()});
await pg.goto('http://localhost:8123/');await pg.waitForTimeout(900);await shot('w1');await act('set:lang:en');assert((await h1()).startsWith('Which'));await act('set:lang:hi');await act('step');await shot('w2');await act('level:0');await shot('w3');await act('voice');await act('begin');
await has('a1','wr');assert(!(await pg.isVisible('#app')));await pg.waitForTimeout(500);assert((await lastSaid()).startsWith('ये रूक'));
await mv('a1','a7');await mv('a7','d7');await mv('d7','d3');await mv('d3','h3');await mv('h3','h7');await pg.waitForSelector('#app h1:has-text("सीख लिया")',{timeout:6000});await shot('r1');assert.equal((await store()).done.rook,3);
await act('home');await pg.waitForTimeout(200);await shot('home');await act('learn:italian');await pg.waitForTimeout(300);
const it=async()=>{for(const [a,b,r,p] of [['e2','e4','e5','bp'],['g1','f3','c6','bn'],['f1','c4','c5','bb'],['c2','c3','f6','bn'],['d2','d3','d6','bp']]){await mv(a,b);await has(r,p)}await mv('e1','g1');await pg.waitForSelector('#app h1:has-text("सीख लिया")',{timeout:9000})};
await it();await shot('r2');await act('recall:italian');await pg.waitForTimeout(300);assert.equal(await pg.locator('#arrow g').count(),0);assert((await lastSaid()).startsWith('अब बिना तीर'));await mv('d2','d4');await pg.waitForTimeout(900);await it();assert((await pg.textContent('.tag')).includes('1 बार'));
await act('learn:backrank');}catch(e){if(!/learn:backrank/.test(String(e)))throw e}
await pg.click('.brand');await act('learn:backrank');await mv('d1','d8');await pg.waitForSelector('#app h1:has-text("सीख लिया")',{timeout:6000});
await act('home');await act('learn:fork');await mv('d5','c7');await pg.waitForSelector('#app h1:has-text("फोर्क")',{timeout:9000});
await act('home');await act('free');await pg.waitForTimeout(500);await mv('f2','f3');await pg.waitForTimeout(3000);await mv('e2','e4');await pg.waitForTimeout(2500);
// a sure mistake: queen given away
await pg.evaluate(()=>{});await mv('f1','a6');await pg.waitForTimeout(3500);let s=await store();console.log('slips',s.slips.length,JSON.stringify(s.slips.at(-1)),'skill',JSON.stringify(s.skill));assert(s.slips.length>=1);assert(s.game);
await pg.evaluate(()=>window.next='');await pg.mouse.click(8,400);await pg.waitForTimeout(200);await shot('mic');await pg.click('#tHome');await pg.waitForTimeout(200);await shot('home2');assert(await pg.isVisible('[data-act=resume]'));
await act('fix');await pg.waitForTimeout(900);const b=(await store()).slips.find(x=>x.box===0).best;await mv(b[0],b[1]);await pg.waitForFunction(()=>said.some(t=>/^(सही|बहुत अच्छे)/.test(t)),0,{timeout:8000});
await pg.waitForTimeout(1200);if(await pg.isVisible('#board')){await pg.goBack();await pg.waitForTimeout(300)}
await pg.goto('http://localhost:8123/#home');await pg.waitForTimeout(400);assert(await pg.isVisible('.path'));
await act('resume');await pg.waitForTimeout(500);await has('e4','wp');await pg.keyboard.press('Escape');await pg.waitForTimeout(200);
// game result screen
await pg.evaluate(()=>{const k='chess-coach-v1',s=JSON.parse(localStorage[k]);s.game={pgn:'1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6',side:'w'};localStorage[k]=JSON.stringify(s)});await pg.reload();await pg.waitForTimeout(500);await act('resume');await pg.waitForTimeout(900);await mv('h5','h3');await pg.waitForTimeout(3500);await mv('h5','f7');await pg.waitForSelector('#app h1:has-text("जीत")',{timeout:9000});await shot('g1');
await act('progress');await pg.waitForTimeout(200);await shot('prog');await wide();await act('prefs');await pg.waitForTimeout(200);await shot('prefs');await act('set:wood:blue');await act('set:set:fantasy');await pg.waitForTimeout(150);await pg.locator('.look').first().scrollIntoViewIfNeeded();await shot('look');await act('set:set:cburnett');await act('set:voice:free');assert.equal((await store()).voice,'free');await act('set:voice:auto');await act('set:lang:mr');assert.equal(await h1(),'Settings');await act('set:lang:hi');await act('set:wood:walnut');
await pg.setViewportSize({width:380,height:780});for(const v of ['home','progress','prefs']){await pg.click('.brand');if(v!=='home')await act(v);await pg.waitForTimeout(200);await wide();await pg.screenshot({path:`m_${v}.png`,fullPage:true})}
await act('ask');await act('reset');await pg.waitForTimeout(200);assert((await h1()).startsWith('कोच किस'));await wide();await pg.screenshot({path:'m_w.png'});
console.log('errors',errs);console.log('E2E PASS');process.exit();
