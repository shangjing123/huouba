export class SoundSynth {
  constructor(){this.muted=false;this.ctx=null;this.lastAlarm=0;}
  async unlock(){try{this.ctx??=new (window.AudioContext||window.webkitAudioContext)();await this.ctx.resume();}catch{}}
  tone(freq=440,duration=.12,type='sine',gain=.07,slide=1){if(this.muted||!this.ctx||this.ctx.state!=='running')return;const c=this.ctx,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(freq,c.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(20,freq*slide),c.currentTime+duration);g.gain.setValueAtTime(gain,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+duration);o.connect(g).connect(c.destination);o.start();o.stop(c.currentTime+duration);}
  play(name){const s={tick:[650,.1,'sine',.045,.8],STRIKE:[130,.22,'sawtooth',.06,.2],ULTIMATE:[100,.65,'sawtooth',.045,9],SHIELD:[880,.3,'sine',.08,.7],change:[520,.07,'sine',.025,1.2],win:[440,.7,'triangle',.08,2],charge:[200,.2,'triangle',.025,1.7]};if(s[name])this.tone(...s[name]);}
  alarm(){if(performance.now()-this.lastAlarm>2500){this.lastAlarm=performance.now();this.tone(260,.2,'sine',.025,.8);}}
  dispose(){this.ctx?.close();}
}
