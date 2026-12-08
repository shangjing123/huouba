import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomInt,randomBytes} from 'node:crypto';
import {WebSocketServer,WebSocket} from 'ws';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../dist');
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.wasm':'application/wasm','.task':'application/octet-stream','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml'};
const ALLOWED=new Set(['HELLO','PING','PONG','READY','MATCH','START','COMMIT','REVEAL','RESULT','SCHOOL','LANDMARKS','ABORT','VIDEO_STATE']);
export function createRelayServer({directory=ROOT,publicURL='',maxRooms=100}={}){
  const rooms=new Map(),sockets=new Set();
  const send=(ws,value)=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(value));};
  const server=http.createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost');
    res.setHeader('X-Content-Type-Options','nosniff');
    if(url.pathname==='/api/network'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({relay:true,publicURL:typeof publicURL==='function'?await publicURL():publicURL,protocol:2}));return;}
    if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return;}
    let pathname;try{pathname=decodeURIComponent(url.pathname);}catch{res.writeHead(400);res.end();return;}
    const filename=path.resolve(directory,'.'+(pathname==='/'?'/index.html':pathname));
    if(!filename.startsWith(path.resolve(directory)+path.sep)||pathname.split('/').some(v=>v.startsWith('.'))){res.writeHead(403);res.end();return;}
    try{const info=await stat(filename);if(!info.isFile())throw Error();const data=await readFile(filename);res.writeHead(200,{'Content-Type':MIME[path.extname(filename)]||'application/octet-stream','Content-Length':data.length,'Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:data);}catch{res.writeHead(404);res.end('Not found');}
  });
  const wss=new WebSocketServer({noServer:true,maxPayload:180000,perMessageDeflate:false});
  server.on('upgrade',(req,socket,head)=>{
    if(new URL(req.url,'http://localhost').pathname!=='/relay'||sockets.size>=200){socket.destroy();return;}
    // Only pages on this game origin may open browser relay connections.
    if(req.headers.origin){try{const origin=new URL(req.headers.origin);if(origin.host!==req.headers.host){socket.destroy();return;}}catch{socket.destroy();return;}}
    wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));
  });
  wss.on('connection',ws=>{
    sockets.add(ws);ws.alive=true;ws.lastSeen=Date.now();ws.room=null;ws.role=null;ws.budgetAt=Date.now();ws.messages=0;ws.frameAt=0;
    const handshake=setTimeout(()=>{if(!ws.room)ws.close(1008,'Join timeout');},12000);
    ws.on('pong',()=>{ws.alive=true;ws.lastSeen=Date.now();});
    ws.on('message',(raw,isBinary)=>{
      ws.lastSeen=Date.now();ws.alive=true;
      if(isBinary)return ws.close(1008,'JSON required');
      if(Date.now()-ws.budgetAt>1000){ws.budgetAt=Date.now();ws.messages=0;}
      if(++ws.messages>100)return ws.close(1008,'Rate limit');
      let msg;try{msg=JSON.parse(raw);}catch{return ws.close(1008,'Invalid JSON');}
      if(!msg||typeof msg!=='object')return;
      if(msg.type==='CREATE'&&!ws.room){
        if(rooms.size>=maxRooms){send(ws,{type:'ERROR',message:'当前房间已满，请稍后重试'});return;}
        let code;do{code=String(randomInt(1000,10000));}while(rooms.has(code));
        const room={code,host:ws,guest:null,key:randomBytes(18).toString('base64url')};rooms.set(code,room);ws.room=room;ws.role='host';clearTimeout(handshake);send(ws,{type:'ROOM',code,host:true,key:room.key});return;
      }
      if(msg.type==='JOIN'&&!ws.room){
        const room=rooms.get(msg.code);if(!room){send(ws,{type:'ERROR',message:'房间不存在，或房主已离开'});return;}
        if(room.guest){send(ws,{type:'ERROR',message:'房间已有两名玩家'});return;}
        if(msg.key&&msg.key!==room.key){send(ws,{type:'ERROR',message:'邀请链接已失效'});return;}
        room.guest=ws;ws.room=room;ws.role='guest';clearTimeout(handshake);send(ws,{type:'ROOM',code:room.code,host:false,key:room.key});send(room.host,{type:'PAIRED'});send(ws,{type:'PAIRED'});return;
      }
      if(!ws.room)return;
      const other=ws.role==='host'?ws.room.guest:ws.room.host;
      if(msg.type==='DATA'&&msg.data&&ALLOWED.has(msg.data.type)){
        if(raw.length>12000)return;
        send(other??{}, {type:'DATA',data:msg.data});
      }else if(msg.type==='FRAME'&&typeof msg.jpeg==='string'&&msg.jpeg.startsWith('data:image/jpeg;base64,')&&msg.jpeg.length<170000){
        if(Date.now()-ws.frameAt<80)return;ws.frameAt=Date.now();
        if(other?.readyState===WebSocket.OPEN&&other.bufferedAmount<220000)send(other,{type:'FRAME',jpeg:msg.jpeg,sequence:msg.sequence,blind:!!msg.blind});
      }
    });
    ws.on('error',()=>{});
    ws.on('close',(code,reason)=>{if(process.env.RELAY_DIAGNOSTICS==='1')console.info('Relay connection closed',ws.role,code,String(reason));clearTimeout(handshake);sockets.delete(ws);const room=ws.room;if(!room)return;ws.room=null;rooms.delete(room.code);const other=ws.role==='host'?room.guest:room.host;if(other){other.room=null;send(other,{type:'LEFT'});} });
  });
  const heartbeat=setInterval(()=>{for(const ws of sockets){if(Date.now()-ws.lastSeen>90000){ws.terminate();continue;}if(ws.readyState===WebSocket.OPEN)ws.ping();}},15000);heartbeat.unref();
  return {server,rooms,async close(){clearInterval(heartbeat);for(const ws of sockets)ws.terminate();await new Promise(r=>wss.close(r));await new Promise(r=>server.close(r));}};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const port=Number(process.env.PORT||8770);const app=createRelayServer({publicURL:async()=>{try{return (await readFile(new URL('../.runtime/public-url.txt',import.meta.url),'utf8')).trim();}catch{return process.env.PUBLIC_URL||'';}}});
  app.server.listen(port,'127.0.0.1',()=>console.log(`互欧巴联机服务已就绪 http://127.0.0.1:${port}`));
  for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>app.close().then(()=>process.exit()));
}
