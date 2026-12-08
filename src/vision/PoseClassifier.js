const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>.45;
function angle(a,b,c){const x=[a.x-b.x,a.y-b.y],y=[c.x-b.x,c.y-b.y];const d=Math.hypot(...x)*Math.hypot(...y);return d?Math.acos(Math.max(-1,Math.min(1,(x[0]*y[0]+x[1]*y[1])/d)))*180/Math.PI:180;}
export class PoseClassifier {
  constructor(){this.smooth=null;this.samples=[];}
  reset(){this.smooth=null;this.samples=[];}
  classify(points,time=performance.now()){
    if(!points||![0,11,12,13,14,15,16].every(i=>valid(points[i]))){this.smooth=null;this.push('IDLE',time);return {pose:'IDLE',landmarks:null};}
    this.smooth=points.map((p,i)=>{const old=this.smooth?.[i];return old?{...p,x:old.x*.55+p.x*.45,y:old.y*.55+p.y*.45,z:(old.z??0)*.55+(p.z??0)*.45}: {...p};});
    const p=this.smooth,n=p[0],ls=p[11],rs=p[12],lw=p[15],rw=p[16];const sw=Math.hypot(ls.x-rs.x,ls.y-rs.y),cy=(ls.y+rs.y)/2;
    if(sw<.04){this.push('IDLE',time);return {pose:'IDLE',landmarks:null};}
    const la=angle(ls,p[13],lw),ra=angle(rs,p[14],rw);let pose='IDLE';
    if(Math.hypot(lw.x-rw.x,lw.y-rw.y)<sw*.65&&lw.y>n.y&&rw.y>n.y&&Math.abs(lw.y-cy)<sw*.9&&Math.abs(rw.y-cy)<sw*.9)pose='ULTIMATE';
    else if((lw.y<ls.y+sw*.15&&la<115)||(rw.y<rs.y+sw*.15&&ra<115))pose='SHIELD';
    else if(((la>140||(ls.z??0)-(lw.z??0)>.18)&&lw.y<ls.y+sw*.65)||((ra>140||(rs.z??0)-(rw.z??0)>.18)&&rw.y<rs.y+sw*.65))pose='STRIKE';
    this.push(pose,time);return {pose,landmarks:this.smooth};
  }
  push(pose,time=performance.now()){this.samples.push({pose,time});this.samples=this.samples.filter(p=>p.time>=time-500);}
  lock(time=performance.now()){const recent=this.samples.filter(s=>s.time>=time-250&&s.time<=time);const active=recent.filter(s=>s.pose!=='IDLE');if(!active.length)return 'IDLE';const c={};active.forEach(s=>c[s.pose]=(c[s.pose]||0)+1);return [...active].reverse().sort((a,b)=>c[b.pose]-c[a.pose])[0].pose;}
}
export function demoLandmarks(pose='IDLE',t=0){const p=Array.from({length:33},()=>({x:.5,y:.55,z:0,visibility:1}));const set=(i,x,y,z=0)=>p[i]={x,y,z,visibility:1};const bob=Math.sin(t*.002)*.008;set(0,.5,.16+bob);set(7,.43,.16+bob);set(8,.57,.16+bob);set(11,.36,.4);set(12,.64,.4);set(23,.42,.78);set(24,.58,.78);set(13,.3,.58);set(14,.7,.58);set(15,.3,.76);set(16,.7,.76);if(pose==='STRIKE'){set(13,.2,.4);set(15,.07,.38,-.25);}if(pose==='SHIELD'){set(13,.25,.5);set(15,.39,.27);set(14,.75,.5);set(16,.61,.27);}if(pose==='ULTIMATE'){set(13,.26,.58);set(14,.74,.58);set(15,.47,.48);set(16,.53,.48);}return p;}
