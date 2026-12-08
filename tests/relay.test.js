import test from 'node:test';
import assert from 'node:assert/strict';
import {createRelayServer} from '../server/relay.mjs';
import {PeerManager} from '../src/network/PeerManager.js';
const until=async(condition,timeout=4000)=>{const start=Date.now();while(!condition()){if(Date.now()-start>timeout)throw Error('test timeout');await new Promise(r=>setTimeout(r,10));}};
test('真实 WebSocket 双端：创建/加入、视频帧、完整结算、重赛和离线',async()=>{
  const service=createRelayServer();await new Promise(r=>service.server.listen(0,'127.0.0.1',r));
  const baseURL=`http://127.0.0.1:${service.server.address().port}`;
  const aEvents=[],bEvents=[];let frame,disconnected=false;
  const a=new PeerManager({result:(...r)=>aEvents.push(r)},{baseURL});
  const b=new PeerManager({result:(...r)=>bEvents.push(r),frame:f=>frame=f,error:()=>disconnected=true},{baseURL});
  try{
    const room=await a.open(null,null,'naruto');assert.match(room,/^\d{4}$/);await b.open(room,null,'hogwarts');await until(()=>a.conn?.open&&b.conn?.open);
    a.ws.send(JSON.stringify({type:'FRAME',jpeg:'data:image/jpeg;base64,/9j/2Q==',sequence:1,blind:true}));await until(()=>frame);assert.equal(frame.sequence,1);assert.equal(frame.blind,true);
    for(let match=0;match<2;match++){
      a.newMatch();await until(()=>b.round===0);a.startRound();await until(()=>b.round===1);
      await Promise.all([a.lock('STRIKE'),b.lock('ULTIMATE')]);await until(()=>aEvents.length===match+1&&bEvents.length===match+1);
      assert.deepEqual(aEvents[match],['STRIKE','ULTIMATE',false]);assert.deepEqual(bEvents[match],['ULTIMATE','STRIKE',false]);
    }
    const third=new PeerManager({}, {baseURL});await assert.rejects(third.open(room,null,'naruto'),/已有两名/);third.close();
    a.close();await until(()=>disconnected);await until(()=>service.rooms.size===0);
    const missing=new PeerManager({}, {baseURL});await assert.rejects(missing.open(room,null,'naruto'),/不存在/);missing.close();
    const forbidden=await fetch(baseURL+'/.env');assert.equal(forbidden.status,403);
    const outside=await fetch(baseURL+'/src/main.js');assert.equal(outside.status,404);
  }finally{a.close();b.close();await service.close();}
});
