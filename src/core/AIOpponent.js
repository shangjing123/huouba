export class AIOpponent {
  constructor(){this.history=[];this.style='balanced';}
  reset(){this.history=[];}
  observe(move){if(move!=='IDLE')this.history.push(move);this.history=this.history.slice(-8);}
  choose(random=Math.random){const r=random();if(this.style==='aggressive')return r<.62?'STRIKE':r<.85?'ULTIMATE':'SHIELD';if(this.style==='adaptive'&&this.history.length>=2&&r<.72){const counts={STRIKE:0,ULTIMATE:0,SHIELD:0};this.history.forEach(p=>counts[p]++);const favorite=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];return {STRIKE:'SHIELD',ULTIMATE:'STRIKE',SHIELD:'ULTIMATE'}[favorite];}return ['STRIKE','ULTIMATE','SHIELD'][Math.min(2,Math.floor(random()*3))];}
}
