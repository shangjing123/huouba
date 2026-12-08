import {mkdir,cp,writeFile,access} from 'node:fs/promises';
await mkdir(new URL('../public/vision/',import.meta.url),{recursive:true});
await mkdir(new URL('../public/models/',import.meta.url),{recursive:true});
await cp(new URL('../node_modules/@mediapipe/tasks-vision/wasm/',import.meta.url),new URL('../public/vision/',import.meta.url),{recursive:true});
const target=new URL('../public/models/pose_landmarker_lite.task',import.meta.url);
try{await access(target);}catch{const r=await fetch('https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task');if(!r.ok)throw Error(`Model download ${r.status}`);await writeFile(target,new Uint8Array(await r.arrayBuffer()));}
console.log('本地姿态模型与 WASM 已就绪');
