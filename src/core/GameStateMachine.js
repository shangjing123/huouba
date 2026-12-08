import { resolveCombat } from './CombatResolver.js';
export const TIMING = { countdown:3000, reveal:1800, interval:450 };
export class GameStateMachine {
  constructor(onEvent=()=>{}, clock=()=>performance.now()) { this.emit=()=>{};this.clock=clock;this.reset();this.emit=onEvent; }
  reset() { this.state='LOBBY';this.hp=[5,5];this.round=0;this.deadline=0;this.result=null;this.emit('state',this.snapshot()); }
  snapshot(){return {state:this.state,hp:[...this.hp],round:this.round,deadline:this.deadline,result:this.result};}
  start(){this.hp=[5,5];this.round=0;this.beginRound();}
  beginRound(deadline=this.clock()+TIMING.countdown){if(this.hp.some(v=>v<=0))return;this.round++;this.state='COUNTDOWN';this.deadline=deadline;this.result=null;this.emit('countdown',this.snapshot());}
  update(){const now=this.clock();if(this.state==='COUNTDOWN'&&now>=this.deadline){this.state='LOCKED';this.emit('lock',this.snapshot());}else if(this.state==='REVEAL'&&now>=this.deadline){if(this.hp.some(v=>v<=0)){this.state='GAME_OVER';this.emit('gameover',this.snapshot());}else{this.state='ROUND_END';this.deadline=now+TIMING.interval;this.emit('roundend',this.snapshot());}}else if(this.state==='ROUND_END'&&now>=this.deadline){this.state='WAITING';this.emit('next',this.snapshot());}}
  reveal(self,enemy){if(this.state!=='LOCKED'&&this.state!=='COUNTDOWN')return false;this.result=resolveCombat(self,enemy);this.hp=[Math.max(0,this.hp[0]-this.result.selfDamage),Math.max(0,this.hp[1]-this.result.enemyDamage)];this.state='REVEAL';this.deadline=this.clock()+TIMING.reveal;this.emit('reveal',this.snapshot());return true;}
}
