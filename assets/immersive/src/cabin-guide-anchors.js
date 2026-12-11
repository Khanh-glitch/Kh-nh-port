// Screen-space geometry shared by the guide and its regression tests.
// No DOM measurements for transformed glass: use the renderer's live quad.
export function quadBounds(quad){
 const xs=quad.map(p=>p.x),ys=quad.map(p=>p.y);
 const x=Math.min(...xs),y=Math.min(...ys);
 return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y};
}
export function nearestQuadEdge(quad,point){
 let nearest=null,distance=Infinity;
 quad.forEach((a,i)=>{
  const b=quad[(i+1)%quad.length],dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/(dx*dx+dy*dy||1)));
  const p={x:a.x+t*dx,y:a.y+t*dy},d=(p.x-point.x)**2+(p.y-point.y)**2;
  if(d<distance){distance=d;nearest=p;}
 });
 return nearest;
}
export function guideRoute(card,button,quad){
 const center=quad.reduce((p,q)=>({x:p.x+q.x/quad.length,y:p.y+q.y/quad.length}),{x:0,y:0});
 const source={x:Math.max(card.left+12,Math.min(card.right-12,button.left+button.width/2)),y:card.top};
 let normal={x:0,y:-1};
 if(center.y>=card.bottom){source.y=card.bottom;normal.y=1;}
 else if(center.y>card.top){
  const left=center.x<(card.left+card.right)/2;
  source.x=left?card.left:card.right;source.y=Math.max(card.top+12,Math.min(card.bottom-12,center.y));normal={x:left?-1:1,y:0};
 }
 const target=nearestQuadEdge(quad,source),bend=Math.min(64,Math.hypot(target.x-source.x,target.y-source.y)/3);
 return {source,target,path:`M${source.x} ${source.y}C${source.x+normal.x*bend} ${source.y+normal.y*bend},${target.x-normal.x*bend} ${target.y-normal.y*bend},${target.x} ${target.y}`};
}
export function quadCornersPath(quad){
 return quad.map((p,i)=>{
  const before=quad[(i+3)%4],after=quad[(i+1)%4];
  const toward=q=>{const dx=q.x-p.x,dy=q.y-p.y,t=Math.min(.22,8/(Math.hypot(dx,dy)||1));return {x:p.x+dx*t,y:p.y+dy*t};};
  const a=toward(before),b=toward(after);
  return `M${a.x} ${a.y}L${p.x} ${p.y}L${b.x} ${b.y}`;
 }).join('');
}
