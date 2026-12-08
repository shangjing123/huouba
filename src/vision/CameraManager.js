import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import {assetURL} from '../config/assets.js';

async function loadPoseModel() {
  const files = await FilesetResolver.forVisionTasks(assetURL('vision'));
  return PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: assetURL('models/pose_landmarker_lite.task'), delegate: 'GPU' },
    runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: .5, minTrackingConfidence: .5,
  });
}

export class CameraManager {
  constructor(video, onFrame, onStatus, deps = {}) {
    this.video = video; this.onFrame = onFrame; this.onStatus = onStatus;
    this.active = false; this.starting = false; this.model = null;
    this.raf = 0; this.last = 0; this.requestId = 0; this.disposed = false;
    this.getMedia = deps.getMedia || (constraints => {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('摄像头需要 localhost 或 HTTPS');
      return navigator.mediaDevices.getUserMedia(constraints);
    });
    this.loadModel = deps.loadModel || loadPoseModel;
    this.requestFrame = deps.requestFrame || (callback => requestAnimationFrame(callback));
    this.cancelFrame = deps.cancelFrame || (id => cancelAnimationFrame(id));
    this.permissionTimeout = deps.permissionTimeout ?? 15000;
  }
  async start() {
    if (this.active || this.starting || this.disposed) return;
    const id = ++this.requestId;
    this.starting = true;
    let timer, expired = false;
    this.onStatus('requesting', '等待摄像头授权 · 可随时取消');
    try {
      const canceled = new Promise((_, reject) => { this.cancelRequest = () => reject(new Error('canceled')); });
      const pending = Promise.resolve(this.getMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false,
      })).then(stream => {
        // Late permission responses must never restart a camera the user closed.
        if (expired || id !== this.requestId) {
          stream.getTracks().forEach(track => track.stop());
          throw new Error('摄像头请求已取消');
        }
        return stream;
      });
      const stream = await Promise.race([pending, canceled, new Promise((_, reject) => {
        timer = setTimeout(() => { expired = true; reject(new Error('摄像头授权未完成，可重试或继续触控体验')); }, this.permissionTimeout);
      })]);
      clearTimeout(timer);
      if (id !== this.requestId) { stream.getTracks().forEach(track => track.stop()); return; }
      this.stream = stream;
      this.video.srcObject = stream;
      await this.video.play();
      if (id !== this.requestId) return;
      this.active = true;
      this.onStatus('loading', '摄像头已开启 · 正在加载姿态模型');
      if (!this.model) {
        this.modelPromise ||= this.loadModel().then(model => {
          if (this.disposed) { model.close(); throw new Error('disposed'); }
          this.model = model; return model;
        }).finally(() => { this.modelPromise = null; });
        await this.modelPromise;
      }
      if (id !== this.requestId) return;
      this.onStatus('ready', '姿态识别已连接');
      this.loop();
    } catch (error) {
      if (id !== this.requestId) return;
      if (this.active) this.onStatus('preview', '摄像头预览可用；识别模型加载失败，可用触控出招');
      else {
        this.stream?.getTracks().forEach(track => track.stop());
        this.stream = null; this.video.srcObject = null;
        this.onStatus('error', error.name === 'NotAllowedError' ? '摄像头未授权，可继续触控体验' : error.name === 'NotFoundError' ? '未检测到摄像头，可继续触控体验' : error.message);
      }
    } finally {
      clearTimeout(timer);
      if (id === this.requestId) { this.starting = false; this.cancelRequest = null; }
    }
  }
  loop() {
    if (!this.active) return;
    this.raf = this.requestFrame(() => this.loop());
    const now = performance.now();
    if (now - this.last < 50 || this.video.readyState < 2) return;
    this.last = now;
    try { this.onFrame(this.model.detectForVideo(this.video, now).landmarks?.[0] ?? null, now); }
    catch { this.stop(); this.onStatus('error', '识别中断，请重新开启摄像头'); }
  }
  stop(message = '摄像头已关闭') {
    ++this.requestId;
    this.cancelRequest?.(); this.cancelRequest = null;
    this.starting = false; this.active = false;
    this.cancelFrame(this.raf);
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null; this.video.srcObject = null;
    this.onFrame(null, performance.now());
    this.onStatus('off', message);
  }
  dispose() { this.disposed = true; this.stop(); this.model?.close(); this.model = null; }
}
