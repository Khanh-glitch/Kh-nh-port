export function matrixForQuad(q,w,h){
 const [p0,p1,p2,p3]=q;
 const dx1=p1.x-p2.x,dx2=p3.x-p2.x,dx3=p0.x-p1.x+p2.x-p3.x;
 const dy1=p1.y-p2.y,dy2=p3.y-p2.y,dy3=p0.y-p1.y+p2.y-p3.y;
 const det=dx1*dy2-dx2*dy1;
 if(!Number.isFinite(det)||Math.abs(det)<1e-6||w<=0||h<=0)return null;
 const g=(dx3*dy2-dx2*dy3)/det,k=(dx1*dy3-dx3*dy1)/det;
 if(Math.min(1+g,1+k,1+g+k)<=1e-5)return null;
 const a=p1.x-p0.x+g*p1.x,b=p3.x-p0.x+k*p3.x;
 const d=p1.y-p0.y+g*p1.y,e=p3.y-p0.y+k*p3.y;
 const m=[a/w,d/w,0,g/w,b/h,e/h,0,k/h,0,0,1,0,p0.x,p0.y,0,1];
 return m.every(Number.isFinite)?m:null;
}

/* Exact inverse of the homography applied to the physical screen. */
export function pointOnGlass(m,x,y){
 if(!m||!Number.isFinite(x)||!Number.isFinite(y))return null;
 const a=m[0]-x*m[3],b=m[4]-x*m[7],c=x*m[15]-m[12],d=m[1]-y*m[3],e=m[5]-y*m[7],f=y*m[15]-m[13],det=a*e-b*d;
 if(!Number.isFinite(det)||Math.abs(det)<1e-9)return null;
 const u=(c*e-b*f)/det,v=(a*f-c*d)/det;
 return Number.isFinite(u)&&Number.isFinite(v)?{x:u,y:v}:null;
}
export function signedAngleDelta(a,b){return ((a-b+540)%360)-180;}
export function detent(accumulated,spacing){const step=accumulated<0?Math.ceil(accumulated/spacing):Math.floor(accumulated/spacing);return {step,rest:accumulated-step*spacing};}
export function wheelPixels(event,page=400){return (Math.abs(event.deltaX)>Math.abs(event.deltaY)?event.deltaX:event.deltaY)*(event.deltaMode===1?16:event.deltaMode===2?page:1);}
