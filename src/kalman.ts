import type {Observation,Estimate} from "./types";
export interface KalmanOptions {processNoise?:number;measurementNoise?:number;initialVariance?:number}
interface State {t:number;x:number;v:number;p00:number;p01:number;p11:number;xp:number;vp:number;pred00:number;pred01:number;pred11:number;dt:number}
export function kalmanRts(data:Observation[],o:KalmanOptions={}):Estimate[]{
 if(!data.length)return [];
 const q=Math.max(0,o.processNoise??0.0004),r=Math.max(1e-9,o.measurementNoise??0.04);
 let x=data[0]!.value,v=0,p00=o.initialVariance??1,p01=0,p11=1,prev=data[0]!.t;
 const states:State[]=[];
 for(const z of data){
  const dt=Math.max(1e-6,z.t-prev),xp=x+dt*v,vp=v;
  const pred00=p00+2*dt*p01+dt*dt*p11+q*dt**3/3,pred01=p01+dt*p11+q*dt*dt/2,pred11=p11+q*dt;
  const innovationVariance=pred00+r,k0=pred00/innovationVariance,k1=pred01/innovationVariance,innovation=z.value-xp;
  x=xp+k0*innovation;v=vp+k1*innovation;p00=Math.max(0,(1-k0)*pred00);p01=(1-k0)*pred01;p11=Math.max(0,pred11-k1*pred01);
  states.push({t:z.t,x,v,p00,p01,p11,xp,vp,pred00,pred01,pred11,dt});prev=z.t;
 }
 const smooth=states.map(s=>({...s}));
 for(let i=states.length-2;i>=0;i--){
  const a=states[i]!,n=states[i+1]!,next=smooth[i+1]!,det=n.pred00*n.pred11-n.pred01*n.pred01;
  if(det<=1e-15)continue;
  const inv00=n.pred11/det,inv01=-n.pred01/det,inv11=n.pred00/det,dt=n.dt;
  const g00=a.p00+dt*a.p01,g01=a.p01,g10=a.p01+dt*a.p11,g11=a.p11;
  const c00=g00*inv00+g01*inv01,c01=g00*inv01+g01*inv11,c10=g10*inv00+g11*inv01,c11=g10*inv01+g11*inv11;
  const dx=next.x-n.xp,dv=next.v-n.vp;
  const d00=next.p00-n.pred00,d01=next.p01-n.pred01,d11=next.p11-n.pred11;
  smooth[i]={...a,x:a.x+c00*dx+c01*dv,v:a.v+c10*dx+c11*dv,
   p00:Math.max(0,a.p00+c00*(d00*c00+d01*c01)+c01*(d01*c00+d11*c01)),
   p01:a.p01+c00*(d00*c10+d01*c11)+c01*(d01*c10+d11*c11),
   p11:Math.max(0,a.p11+c10*(d00*c10+d01*c11)+c11*(d01*c10+d11*c11))};
 }
 return smooth.map(s=>({t:s.t,value:s.x,velocity:s.v,variance:s.p00,velocityVariance:s.p11}));
}
