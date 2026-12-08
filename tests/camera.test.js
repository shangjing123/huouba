import test from 'node:test';
import assert from 'node:assert/strict';
import {CameraManager} from '../src/vision/CameraManager.js';
import {RelayVideo} from '../src/network/RelayVideo.js';
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
const tick=()=>new Promise(r=>setImmediate(r));
function fixture(deps={}) {
  const states=[], track={stopped:false,stop(){this.stopped=true;}};
  const stream={getTracks:()=>[track]}, video={srcObject:null,readyState:0,play:async()=>{}};
  const model={closed:false,close(){this.closed=true;},detectForVideo(){return {landmarks:[]};}};
  const camera=new CameraManager(video,()=>{},(state,text)=>states.push({state,text}),{getMedia:async()=>stream,loadModel:async()=>model,requestFrame:()=>1,cancelFrame:()=>{},...deps});
  return {camera,video,track,stream,model,states};
}
test('camera is opt-in, stops every track, and can be started again',async()=>{
  const f=fixture();assert.equal(f.video.srcObject,null);assert.equal(f.camera.active,false);
  await f.camera.start();assert.equal(f.camera.active,true);assert.equal(f.states.at(-1).state,'ready');
  f.camera.stop();assert.equal(f.track.stopped,true);assert.equal(f.video.srcObject,null);assert.equal(f.camera.active,false);
  await f.camera.start();assert.equal(f.camera.active,true);f.camera.dispose();assert.equal(f.model.closed,true);
});
test('canceling a pending permission request stops a late camera stream',async()=>{
  const pending=deferred(),f=fixture({getMedia:()=>pending.promise});
  const start=f.camera.start();f.camera.stop();await start;
  pending.resolve(f.stream);await tick();
  assert.equal(f.track.stopped,true);assert.equal(f.camera.active,false);assert.equal(f.video.srcObject,null);
  assert.equal(f.states.some(s=>s.state==='ready'),false);
});
test('stopping during video playback or model loading cannot reactivate capture',async()=>{
  const playback=deferred(),f=fixture();f.video.play=()=>playback.promise;
  const start=f.camera.start();await tick();f.camera.stop();playback.resolve();await start;
  assert.equal(f.track.stopped,true);assert.equal(f.camera.active,false);assert.equal(f.video.srcObject,null);
  const loading=deferred(),g=fixture({loadModel:()=>loading.promise});const next=g.camera.start();await tick();g.camera.dispose();loading.resolve(g.model);await next;
  assert.equal(g.track.stopped,true);assert.equal(g.camera.active,false);assert.equal(g.model.closed,true);
  assert.equal(g.states.some(s=>s.state==='ready'),false);
});
test('permission timeout still releases any later granted camera',async()=>{
  const pending=deferred(),f=fixture({getMedia:()=>pending.promise,permissionTimeout:5});
  await f.camera.start();assert.equal(f.states.at(-1).state,'error');
  pending.resolve(f.stream);await tick();assert.equal(f.track.stopped,true);assert.equal(f.video.srcObject,null);
});
test('relay video drops stale frames and cannot draw after leaving a room',()=>{
  const images=[],drawn=[],stats=[];const original=globalThis.Image;
  globalThis.Image=class {constructor(){images.push(this);}set src(v){this.url=v;}};
  try{
    const canvas={width:640,height:480,getContext:()=>({drawImage:i=>drawn.push(i.url),clearRect:()=>drawn.push('clear')})};
    const relay=new RelayVideo(canvas,(n)=>stats.push(n));
    relay.receive({sequence:1,jpeg:'one'});relay.receive({sequence:0,jpeg:'stale'});images[0].onload();
    relay.receive({sequence:2,jpeg:'two'});relay.dispose();images[1].onload();
    relay.receive({sequence:3,jpeg:'three'});
    assert.deepEqual(drawn,['one','clear']);assert.deepEqual(stats,[1]);assert.equal(images.length,2);
  }finally{globalThis.Image=original;}
});
