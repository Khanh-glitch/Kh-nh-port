/** DOM access is deliberately SAME-ORIGIN only. Never pretend postMessage
 * can control an uncooperative remote page. The local RIPPLE document is the
 * owner's exact Git build, not a portfolio recreation of its UI/gameplay. */
export function clickLocalFrame(frame:HTMLIFrameElement,x:number,y:number){
 try{
  const doc=frame.contentDocument,win=frame.contentWindow
  if(!doc||!win||doc.readyState==='loading')return false
  const px=Math.max(0,Math.min(win.innerWidth-1,x*win.innerWidth)),py=Math.max(0,Math.min(win.innerHeight-1,y*win.innerHeight))
  const target=doc.elementFromPoint(px,py)
  if(!target)return false
  const inner=win as Window&typeof globalThis
  const pointer={bubbles:true,cancelable:true,composed:true,clientX:px,clientY:py,button:0,pointerId:1,pointerType:'mouse',isPrimary:true,view:win}
  target.dispatchEvent(new inner.PointerEvent('pointermove',{...pointer,buttons:0}))
  target.dispatchEvent(new inner.PointerEvent('pointerdown',{...pointer,buttons:1}))
  target.dispatchEvent(new inner.MouseEvent('mousedown',{...pointer,buttons:1}))
  target.dispatchEvent(new inner.PointerEvent('pointerup',{...pointer,buttons:0}))
  target.dispatchEvent(new inner.MouseEvent('mouseup',{...pointer,buttons:0}))
  target.dispatchEvent(new inner.MouseEvent('click',{...pointer,buttons:0,detail:1}))
  return true
 }catch{return false}
}
