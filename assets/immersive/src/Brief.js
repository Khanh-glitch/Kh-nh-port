import { jsx as h, jsxs } from 'react/jsx-runtime';
import { useEffect, useRef } from 'react';
import { portfolio } from 'ship/portfolioData';

export default function Brief({open,selected,onSelect,onClose,onEnter}) {
    const dialog=useRef(null);
    const item=portfolio.works.find(work=>work.id===selected)??portfolio.works[0];
    useEffect(()=>{
        const el=dialog.current;
        if(open&&!el.open)el.showModal();
        if(!open&&el.open)el.close();
    },[open]);
    return h('dialog',{ref:dialog,className:'hx9-dossier','aria-labelledby':'hx9-dossier-title',
        onCancel:e=>{e.preventDefault();onClose();},onClose,
        onClick:e=>{if(e.target===e.currentTarget)onClose();},
        children:open&&jsxs('div',{className:'hx9-dossier-inner',children:[
            jsxs('header',{className:'hx9-dossier-header',children:[
                jsxs('div',{children:[h('p',{className:'hx9-overline',children:'LÊ QUỐC KHÁNH / SELECTED WORK'}),
                    h('h1',{id:'hx9-dossier-title',children:'Đằng sau một trải nghiệm.'})]}),
                h('button',{type:'button',className:'hx9-close',onClick:onClose,'aria-label':'Đóng hồ sơ',children:'×'})
            ]}),
            h('p',{className:'hx9-dossier-intro',children:portfolio.introduction}),
            h('nav',{'aria-label':'Chọn tác phẩm',className:'hx9-work-tabs',children:portfolio.works.map(work=>
                jsxs('button',{type:'button','aria-pressed':work.id===item.id,onClick:()=>onSelect(work.id),
                    children:[h('span',{children:work.number}),work.category.split(' · ')[0]]},work.id))}),
            jsxs('article',{className:'hx9-case',children:[
                h('div',{className:'hx9-case-media',children:item.audio?
                    jsxs('div',{className:'hx9-record',children:[
                        h('span',{className:'hx9-record-number',children:'18'}),
                        h('p',{className:'hx9-overline',children:'MÙA HẠ THỨ 18 / ORIGINAL COMPOSITION'}),
                        h('h2',{children:'Một mùa hạ.\nMột giai điệu ở lại.'}),
                        h('audio',{key:item.id,src:item.audio,controls:true,preload:'none','aria-label':'Nghe Mùa Hạ Thứ 18',
                            onLoadedMetadata:e=>{if(e.currentTarget.duration>item.cue)e.currentTarget.currentTime=item.cue;}})
                    ]}):
                    h('img',{src:portfolio.photographs[item.image],alt:item.id==='stage'?'Ảnh ê-kíp tại Một Chút Yêu Thương 3':'Hoạt động nhóm tại Prompt to Play',decoding:'async'})}),
                jsxs('div',{className:'hx9-case-copy',children:[
                    h('p',{className:'hx9-overline',children:item.category}),
                    h('h2',{children:item.title}),
                    h('p',{className:'hx9-role',children:item.role}),
                    h('p',{className:'hx9-contribution',children:item.contribution}),
                    h('ul',{className:'hx9-tags',children:item.tags.map(tag=>h('li',{children:tag},tag))}),
                    h('a',{className:'hx9-case-link',href:item.url,target:'_blank',rel:'noopener noreferrer',children:item.action+' ↗'}),
                    h('p',{className:'hx9-evidence',children:item.evidence})
                ]})
            ]}),
            jsxs('footer',{className:'hx9-dossier-footer',children:[
                jsxs('div',{children:[h('strong',{children:'Muốn nhìn sâu hơn?'}),h('p',{children:'Tác phẩm, không gian và những câu chuyện tiếp tục trên đảo.'})]}),
                h('button',{type:'button',className:'hx9-primary',onClick:onEnter,children:'Khám phá ORBITA ↗'}),
                h('a',{href:portfolio.links.linkedin,target:'_blank',rel:'noopener noreferrer',children:'Cùng trò chuyện ↗'})
            ]})
        ]})
    });
}
