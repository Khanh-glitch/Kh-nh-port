import {useEffect,useRef} from 'react'

export type PlayableCoverOptions={poster?:string;title:string;caption:string;eyebrow?:string;index?:string;accent?:string;onPlay?:()=>void}
export function ensurePlayableCoverStyle(){
 if(document.querySelector('link[data-playable-cover-style]'))return
 const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./assets/ui/playable-cover.css',document.baseURI).href;link.dataset.playableCoverStyle='true';document.head.append(link)
}
/** One visual programme language for physical product glass and cinema. The
 * actual action remains a world-space Hit; the DOM button is also accessible
 * when the browser owns the pointer. No fake screenshot of a running app. */
export function createPlayableCover({poster,title,caption,eyebrow='INTERACTIVE EXPERIENCE',index='',accent='#a6e8d1',onPlay}:PlayableCoverOptions){
 ensurePlayableCoverStyle()
 const root=document.createElement('section');root.className='orbita-play-cover';root.style.setProperty('--play-accent',accent)
 root.setAttribute('aria-label',title)
 if(poster){const image=document.createElement('img');image.className='orbita-play-cover__image';image.src=poster;image.alt='';image.decoding='async';root.append(image)}
 const head=document.createElement('div');head.className='orbita-play-cover__head'
 const tag=document.createElement('span');tag.textContent=eyebrow;const number=document.createElement('span');number.textContent=index;head.append(tag,number)
 const play=document.createElement('button');play.type='button';play.className='orbita-play-cover__play';play.setAttribute('aria-label','PLAY · '+title)
 const triangle=document.createElement('span');triangle.className='orbita-play-cover__triangle';triangle.setAttribute('aria-hidden','true');const copy=document.createElement('strong');copy.textContent='PLAY';play.append(triangle,copy);if(onPlay)play.onclick=onPlay
 const foot=document.createElement('div');foot.className='orbita-play-cover__foot'
 const rule=document.createElement('div');rule.className='orbita-play-cover__rule';const heading=document.createElement('h2');heading.className='orbita-play-cover__title';heading.textContent=title
 const note=document.createElement('p');note.className='orbita-play-cover__caption';note.textContent=caption;foot.append(rule,heading,note);root.append(head,play,foot)
 return root
}
export function PlayableCover(props:PlayableCoverOptions){
 const ref=useRef<HTMLDivElement>(null)
 useEffect(()=>{const node=createPlayableCover(props);ref.current?.append(node);return()=>node.remove()},[props.poster,props.title,props.caption,props.eyebrow,props.index,props.accent,props.onPlay])
 return <div ref={ref} style={{position:'absolute',inset:0}}/>
}
