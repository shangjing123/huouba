import Peer from 'peerjs';
import {rtcConfig} from './iceConfig.js';
const MOVES=['STRIKE','ULTIMATE','SHIELD','IDLE'];
export async function commitment(room,round,pose,nonce){const bytes=new TextEncoder().encode(`${room}|${round}|${pose}|${nonce}`);return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');}
export class PeerManager {
  constructor(callbacks={},options={}){this.cb=callbacks;this.baseURL=options.baseURL||(typeof location!=='undefined'?location.origin:'');this.room='';this.host=false;this.conn=null;this.round=0;this.offset=0;this.rtt=0;this.closed=false;this.transport='webrtc';this.sequence=0;}
  async open(room,stream,school){
    if(this.baseURL){try{const response=await fetch(new URL('/api/network',this.baseURL),{signal:AbortSignal.timeout(8000)});if(response.ok){const config=await response.json();if(config.relay){this.publicURL=config.publicURL;return this.openRelay(room,null,school);}}}catch{throw new Error('读取联机配置超时，请重试连接');}}
    return this.openWebRTC(room,typeof stream==='function'?stream():stream,school);
  }
  async openWebRTC(room,stream,school){this.close();this.transport='webrtc';this.closed=false;this.host=!room;this.room=room||String(Math.floor(1000+Math.random()*9000));this.stream=stream;this.school=school;this.cb.status?.('正在连接房间信令…');let attempts=0;return new Promise((resolve,reject)=>{const attempt=()=>{const p=new Peer(this.host?`p2p-duel-${this.room}`:undefined,{debug:2,config:rtcConfig()});this.peer=p;const timeout=setTimeout(()=>{p.destroy();reject(new Error('信令服务连接超时，请检查网络'));},15000);p.on('error',e=>{clearTimeout(timeout);if(e.type==='unavailable-id'&&this.host&&attempts++<4){p.destroy();this.room=String(Math.floor(1000+Math.random()*9000));attempt();return;}this.cb.error?.(e.type==='peer-unavailable'?'房间不存在或房主已离开':`联机连接失败：${e.type}`);reject(e);});p.on('open',()=>{clearTimeout(timeout);resolve(this.room);this.cb.status?.(this.host?`房间 ${this.room} · 等待另一位玩家`:'正在加入房间…');if(!this.host)this.bind(p.connect(`p2p-duel-${this.room}`,{reliable:true}));});p.on('connection',c=>{console.info('Duel incoming data connection');if(!this.host||this.conn?.open){c.on('open',()=>{c.send({type:'FULL'});setTimeout(()=>c.close(),200);});return;}this.bind(c);});p.on('call',call=>{if(call.peer!==this.conn?.peer){call.close();return;}this.call=call;call.answer(this.stream);call.on('stream',s=>this.cb.stream?.(s));});p.on('disconnected',()=>{if(!this.closed)this.cb.status?.('信令断开；已有点对点连接可继续');});};attempt();});}
  bind(c){this.conn=c;clearTimeout(this.connectTimer);this.connectTimer=setTimeout(()=>{if(!c.open)this.fail('点对点连接超时：当前浏览器或网络未建立 WebRTC 通道，可重试或更换网络');},18000);c.on('iceStateChanged',state=>{console.info('Duel ICE:',state);if(state==='checking')this.cb.status?.('正在协商 WebRTC 通道…');});c.on('open',()=>{clearTimeout(this.connectTimer);this.send({type:'HELLO',school:this.school});this.send({type:'PING',at:Date.now()});this.cb.connected?.();this.cb.status?.('已连接 · 双方准备后由房主开局');if(this.host){this.call=this.peer.call(c.peer,this.stream);this.call.on('stream',s=>this.cb.stream?.(s));}});c.on('data',d=>this.receive(d).catch(()=>this.fail('出招校验失败，本局已停止')));c.on('close',()=>{if(!this.closed)this.fail('对手已离开房间');});c.on('error',()=>this.fail('数据连接中断'));}
  async openRelay(room,stream,school){
    this.close();this.closed=false;this.transport='relay';this.stream=stream;this.school=school;this.room=room||'';this.host=!room;this.sequence=0;
    this.cb.status?.('正在连接安全联机通道…');
    const endpoint=new URL('/relay',this.baseURL);endpoint.protocol=endpoint.protocol==='https:'?'wss:':'ws:';
    const ws=new WebSocket(endpoint);this.ws=ws;
    const key=typeof location!=='undefined'?new URLSearchParams(location.search).get('key'):null;
    return new Promise((resolve,reject)=>{
      let opened=false;
      const timeout=setTimeout(()=>{reject(new Error('联机服务连接超时'));this.fail('联机服务连接超时，请重试');},15000);
      ws.onopen=()=>ws.send(JSON.stringify(room?{type:'JOIN',code:room,key}:{type:'CREATE'}));
      ws.onmessage=event=>{
        if(this.ws!==ws)return;
        let msg;try{msg=JSON.parse(event.data);}catch{return;}
        if(msg.type==='ROOM'){
          clearTimeout(timeout);opened=true;this.room=msg.code;this.host=msg.host;this.inviteKey=msg.key;
          this.conn={open:false,send:data=>{if(ws.readyState===1)ws.send(JSON.stringify({type:'DATA',data}));},close:()=>ws.close()};
          this.cb.status?.(this.host?`房间 ${this.room} · 等待另一位玩家`:'已加入，正在连接对手…');resolve(this.room);
        }else if(msg.type==='PAIRED'){
          if(!this.conn)return;this.conn.open=true;this.send({type:'HELLO',school:this.school});this.send({type:'PING',at:Date.now()});
          this.pingTimer=setInterval(()=>this.send({type:'PING',at:Date.now()}),4000);
          this.cb.connected?.();this.cb.status?.('联机已连接 · 安全中继 / 640×480 动态画面');
        }else if(msg.type==='DATA')this.receive(msg.data).catch(()=>this.fail('出招校验失败，本局已停止'));
        else if(msg.type==='FRAME')this.cb.frame?.(msg);
        else if(msg.type==='LEFT')this.fail('对手已离开房间，重新创建或加入即可');
        else if(msg.type==='ERROR'){clearTimeout(timeout);reject(new Error(msg.message));this.fail(msg.message);}
      };
      ws.onerror=()=>{if(this.ws!==ws)return;clearTimeout(timeout);if(!opened)reject(new Error('无法连接联机服务，请确认使用完整 HTTPS 网址'));if(!this.closed)this.fail('网络连接失败，请重新加入房间');};
      ws.onclose=()=>{if(this.ws!==ws)return;clearTimeout(timeout);if(!opened)reject(new Error('联机连接已关闭'));if(!this.closed)this.fail('连接已断开，请重新加入房间');};
    });
  }
  sendFrame(canvas,blind){
    if(this.transport!=='relay'||!this.conn?.open||this.ws?.readyState!==1||this.ws.bufferedAmount>150000)return;
    const now=performance.now();if(now-(this.lastFrame||0)<125)return;this.lastFrame=now;
    this.ws.send(JSON.stringify({type:'FRAME',jpeg:canvas.toDataURL('image/jpeg',.48),sequence:++this.sequence,blind}));
  }
  send(data){if(this.conn?.open)this.conn.send(data);}
  async receive(d){if(!d||typeof d!=='object')return;switch(d.type){case 'FULL':this.fail('房间已有两名玩家');break;case 'HELLO':this.cb.school?.(d.school);break;case 'VIDEO_STATE':this.cb.videoState?.(d);break;case 'PING':this.send({type:'PONG',at:d.at,hostAt:Date.now()});break;case 'PONG':this.rtt=Date.now()-d.at;if(!this.host)this.offset=d.hostAt-(d.at+Date.now())/2;this.cb.latency?.(this.rtt);break;case 'READY':this.cb.ready?.();break;case 'MATCH':if(!this.host){this.prepareRound(0);this.cb.match?.();}break;case 'START':if(this.host||!Number.isInteger(d.round)||d.round!==this.round+1||!Number.isFinite(d.deadline))return;this.prepareRound(d.round);this.cb.round?.({round:d.round,delay:Math.max(0,Math.min(5000,d.deadline-this.offset-Date.now()))});break;case 'COMMIT':if(d.round!==this.round||this.remoteHash||typeof d.hash!=='string'||d.hash.length!==64)return;this.remoteHash=d.hash;this.tryReveal();break;case 'REVEAL':if(d.round!==this.round||!this.remoteHash||this.remoteMove||!MOVES.includes(d.pose)||typeof d.nonce!=='string'||d.nonce.length>80)return;if(await commitment(this.room,this.round,d.pose,d.nonce)!==this.remoteHash)throw Error('hash');this.remoteMove={pose:d.pose,nonce:d.nonce};this.maybeResolve();break;case 'RESULT':if(this.host||d.round!==this.round||this.finished)return;if(!MOVES.includes(d.hostMove?.pose)||!MOVES.includes(d.guestPose))throw Error('move');if(!this.remoteHash||await commitment(this.room,this.round,d.hostMove.pose,d.hostMove.nonce)!==this.remoteHash)throw Error('host hash');if(d.guestPose!=='IDLE'&&d.guestPose!==this.local?.pose)throw Error('guest mismatch');clearTimeout(this.timer);this.finished=true;this.cb.result?.(d.guestPose,d.hostMove.pose,d.timeout);break;case 'SCHOOL':this.cb.school?.(d.school);break;case 'LANDMARKS':if(Array.isArray(d.points)&&d.points.length===33)this.cb.landmarks?.(d.points);break;case 'ABORT':this.fail('对手结束了本局');break;}}
  prepareRound(round){clearTimeout(this.timer);this.round=round;this.local=null;this.remoteHash=null;this.remoteMove=null;this.revealed=false;this.finished=false;}
  startRound(){if(!this.host)return;this.prepareRound(this.round+1);const deadline=Date.now()+3200;this.send({type:'START',round:this.round,deadline});this.cb.round?.({round:this.round,delay:3200});}
  ready(){this.send({type:'READY'});}
  newMatch(){if(!this.host)return;this.prepareRound(0);this.send({type:'MATCH'});}
  async lock(pose){if(this.local)return;const round=this.round;const nonce=[...crypto.getRandomValues(new Uint8Array(16))].map(v=>v.toString(16).padStart(2,'0')).join('');const hash=await commitment(this.room,round,pose,nonce);if(round!==this.round)return;this.local={pose,nonce,hash};this.send({type:'COMMIT',round,hash});this.tryReveal();this.timer=setTimeout(()=>{if(this.host)this.maybeResolve(true);else if(!this.finished)this.fail('本轮同步超时，请重新准备开局');},this.host?Math.max(1600,this.rtt*4+600):Math.max(4000,this.rtt*5+2000));this.maybeResolve();}
  tryReveal(){if(this.local&&this.remoteHash&&!this.revealed){this.revealed=true;this.send({type:'REVEAL',round:this.round,pose:this.local.pose,nonce:this.local.nonce});}}
  maybeResolve(timeout=false){if(!this.host||this.finished||!this.local||(!this.remoteMove&&!timeout))return;this.finished=true;clearTimeout(this.timer);const other=this.remoteMove?.pose??'IDLE';this.send({type:'RESULT',round:this.round,hostMove:{pose:this.local.pose,nonce:this.local.nonce},guestPose:other,timeout:!this.remoteMove});this.cb.result?.(this.local.pose,other,!this.remoteMove);}
  fail(message){this.close();this.cb.error?.(message);}
  close(){this.closed=true;clearTimeout(this.connectTimer);clearTimeout(this.timer);clearInterval(this.pingTimer);this.call?.close();this.conn?.close();this.ws?.close();this.ws=null;this.peer?.destroy();this.conn=null;this.round=0;this.lastFrame=0;}
}
