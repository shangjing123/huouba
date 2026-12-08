// Explicit public-network integration check. Uses a bundled test image, never a camera.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {PeerManager} from '../src/network/PeerManager.js';
const baseURL=process.argv[2];
if(!baseURL?.startsWith('https://'))throw Error('Provide the HTTPS game URL');
const until=async(fn,ms=20000)=>{const start=Date.now();while(!fn()){if(Date.now()-start>ms)throw Error('network timeout');await new Promise(r=>setTimeout(r,25));}};
const jpeg='data:image/jpeg;base64,'+(await readFile(new URL('../public/portraits/studio-depth.jpg',import.meta.url))).toString('base64');
assert.ok(jpeg.length<170000);
const resultsA=[],resultsB=[],errors=[];let framesA=0,framesB=0,timerA,timerB,seqA=0,seqB=0;
const a=new PeerManager({result:r=>resultsA.push(r),frame:()=>framesA++,error:e=>errors.push(e)},{baseURL});
const b=new PeerManager({result:r=>resultsB.push(r),frame:()=>framesB++,error:e=>errors.push(e)},{baseURL});
try{
 const room=await a.open(null,null,'naruto');await b.open(room,null,'hogwarts');await until(()=>a.conn?.open&&b.conn?.open);
 console.log('Public WSS pair connected');
 timerA=setInterval(()=>{if(a.ws?.readyState===1&&a.ws.bufferedAmount<150000)a.ws.send(JSON.stringify({type:'FRAME',jpeg,sequence:++seqA,blind:false}));},200);
 timerB=setInterval(()=>{if(b.ws?.readyState===1&&b.ws.bufferedAmount<150000)b.ws.send(JSON.stringify({type:'FRAME',jpeg,sequence:++seqB,blind:false}));},200);
 a.newMatch();await until(()=>b.round===0);
 for(let i=1;i<=3;i++){a.startRound();await until(()=>b.round===i);await Promise.all([a.lock('STRIKE'),b.lock('ULTIMATE')]);await until(()=>resultsA.length===i&&resultsB.length===i);}
 const start=Date.now();while(Date.now()-start<35000){assert.equal(errors.length,0,errors.join('; '));await new Promise(r=>setTimeout(r,500));}
 assert.equal(a.conn?.open,true);assert.equal(b.conn?.open,true);assert.ok(framesA>=25&&framesB>=25,`frames=${framesA}/${framesB}`);assert.equal(errors.length,0);
 const report={passed:true,publicURL:baseURL,transport:'real WSS over Cloudflare',rounds:3,framesReceived:[framesA,framesB],rttMs:[a.rtt,b.rtt],physicalComputers:1,fixture:'bundled depth JPEG; no webcam',idleAndTrafficStabilityMs:35000};
 console.log(JSON.stringify(report,null,2));
}finally{clearInterval(timerA);clearInterval(timerB);a.close();b.close();}
