// Direct frame rendering avoids creating an extra video stream on mobile.
export class RelayVideo {
  constructor(canvas, onStats) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.onStats = onStats;
    this.frames = 0; this.sequence = -1; this.busy = false; this.last = null; this.disposed = false;
  }
  receive(frame) {
    if (this.disposed || !Number.isFinite(frame.sequence) || frame.sequence <= this.sequence) return;
    this.sequence = frame.sequence; this.last = frame;
    if (!this.busy) this.decode();
  }
  decode() {
    const frame = this.last;
    if (!frame || this.disposed) return;
    this.last = null; this.busy = true;
    const img = new Image();
    img.onload = () => {
      if (this.disposed) return;
      this.ctx.drawImage(img, 0, 0, this.canvas.width, this.canvas.height);
      this.frames++; this.onStats?.(this.frames, frame.blind); this.busy = false;
      if (this.last) this.decode();
    };
    img.onerror = () => { this.busy = false; if (this.last) this.decode(); };
    img.src = frame.jpeg;
  }
  dispose() { this.disposed = true; this.last = null; this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); }
}
