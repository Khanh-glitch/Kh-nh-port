import * as THREE from 'three';
import { portfolio } from 'ship/portfolioData';

const ink='#08141d', paper='#f5f0e5', muted='#bdcbd1', mint='#baffd6', amber='#f0ba73';
const face='"Segoe UI", system-ui, sans-serif';
function text(c,value,x,y,size=38,color=paper,weight=500,max=Infinity) {
    c.fillStyle=color; c.font=`${weight} ${size}px ${face}`;
    while(c.measureText(value).width>max && size>20) c.font=`${weight} ${--size}px ${face}`;
    c.fillText(value,x,y);
}
function photo(c,image,x,y,w,h) {
    if(!image)return;
    const scale=Math.max(w/image.naturalWidth,h/image.naturalHeight);
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
    c.drawImage(image,x+(w-image.naturalWidth*scale)/2,y+(h-image.naturalHeight*scale)/2,image.naturalWidth*scale,image.naturalHeight*scale);
    c.restore();
}
function plate(c,w,h,color=ink){c.clearRect(0,0,w,h);c.fillStyle=color;c.fillRect(0,0,w,h);}
function rule(c,x,y,w,color){c.fillStyle=color;c.fillRect(x,y,w,3);}

export function createDisplays(renderer) {
    const images={}, displays=new Map(), retiredTextures=new Set();
    let disposed=false, imageRevision=0, lastUpdate=0, lastCard=-1, showcaseStarted=0;
    const journey={progress:0,ready:false,stage:'Đang mở không gian',distance:12000};
    const prepare=()=>Promise.all(Object.entries(portfolio.photographs).map(([id,url])=>new Promise(resolve=>{
        const image=new Image();image.decoding='async';
        image.onload=()=>{if(!disposed){images[id]=image;imageRevision++}resolve();};
        image.onerror=()=>resolve();image.src=new URL(url,document.baseURI).href;
    })));
    const receive=event=>{
        if(event.source!==parent || event.origin!==location.origin || event.data?.type!=='ORBITA_SPACE_READY')return;
        const p=Number(event.data.progress);
        if(!Number.isFinite(p))return;
        journey.ready=event.data.ready===true;
        journey.progress=journey.ready?100:Math.min(99,Math.max(journey.progress,Math.max(0,p)));
        journey.stage=typeof event.data.stage==='string'?event.data.stage:'Đang mở không gian';
        journey.distance=Math.ceil(12000*(1-journey.progress/100));
    };
    window.addEventListener('message',receive);

    function paint(display,card=0) {
        const {c,canvas,index}=display, w=canvas.width,h=canvas.height;
        plate(c,w,h);
        if(index===0) {
            photo(c,images.stage,w*.44,0,w*.56,h);
            const shade=c.createLinearGradient(0,0,w,0);
            shade.addColorStop(0,ink);shade.addColorStop(.38,ink);shade.addColorStop(.7,'rgba(8,20,29,.65)');shade.addColorStop(1,'rgba(8,20,29,.12)');
            c.fillStyle=shade;c.fillRect(0,0,w,h);
            text(c,'LÊ QUỐC',64,226,124,paper,800);
            text(c,'KHÁNH',58,366,170,paper,800);
            text(c,'EVENTS  /  GAMES  /  MUSIC',64,88,30,amber,650);
            text(c,portfolio.signature[0],68,449,42,paper,500);
            text(c,portfolio.signature[1],68,505,42,paper,500);
            c.fillStyle=paper;c.fillRect(64,580,690,110);
            text(c,'BƯỚC VÀO ORBITA  ↗',98,651,43,ink,750,620);
            text(c,'MỘT CHÚT YÊU THƯƠNG 3  /  Ê-KÍP',916,695,23,paper,600,560);
        } else if(index===2) {
            const item=portfolio.works[card];
            if(item.image)photo(c,images[item.image],0,0,w,455);
            else {
                plate(c,w,h,'#dcd0bb');
                text(c,'18',510,420,420,'#9e7860',800);
                text(c,'MÙA HẠ THỨ 18',54,110,51,ink,800);
                text(c,'Một tác phẩm của Lê Quốc Khánh',58,168,30,ink,500);
                text(c,'SÁNG TÁC  /  ÂM NHẠC',58,240,30,ink,650);
            }
            const shade=c.createLinearGradient(0,170,0,520);
            shade.addColorStop(0,'rgba(8,20,29,0)');shade.addColorStop(1,ink);
            c.fillStyle=shade;c.fillRect(0,170,w,350);
            c.fillStyle=ink;c.fillRect(0,510,w,h-510);
            text(c,`${item.number}   /   ${item.category}`,48,54,28,mint,650,920);
            text(c,item.title.toUpperCase(),48,510,64,paper,800,925);
            text(c,item.role,50,574,39,muted,500,920);
            rule(c,50,619,924,'#35464c');
            text(c,'XEM PHẦN TÔI ĐÓNG GÓP',50,687,35,paper,650,840);
            text(c,'↗',910,694,58,mint,500);
        } else if(index===3) {
            plate(c,w,h,paper);
            text(c,'MỘT CUỘC TRÒ CHUYỆN.',54,86,32,'#6d756e',600);
            text(c,'NHIỀU ĐIỀU',50,222,92,ink,800);
            text(c,'CÓ THỂ.',50,323,110,ink,800);
            text(c,'Sự kiện · Game · Âm nhạc',56,403,40,'#465751',500);
            c.fillStyle=ink;c.fillRect(50,461,924,105);
            text(c,'KẾT NỐI LINKEDIN',82,531,43,paper,650);
            text(c,'↗',890,532,49,paper,500);
            rule(c,50,604,924,'#c1c5b9');
            text(c,'KHÁM PHÁ GITHUB',58,683,38,ink,650);
            text(c,'↗',890,684,49,ink,500);
        } else if(index===5) {
            // The real canopy display: opaque lettering, dark optical backing,
            // no dim green tint or fictitious velocity/heading instruments.
            plate(c,w,h,'rgba(3,12,18,.9)');
            text(c,'ĐẢO ORBITA',38,64,37,mint,750);
            const distance=(journey.distance/1000).toLocaleString('vi-VN',{minimumFractionDigits:1,maximumFractionDigits:1});
            text(c,distance,28,239,178,paper,750);
            text(c,'km',610,233,52,muted,500);
            text(c,`${Math.floor(journey.progress)}%`,824,223,67,mint,650,170);
            text(c,journey.ready?'SẴN SÀNG ĐÓN BẠN':journey.stage.toUpperCase(),38,320,33,paper,600,948);
            c.fillStyle='#2d4148';c.fillRect(38,354,948,12);
            c.fillStyle=mint;c.fillRect(38,354,948*journey.progress/100,12);
            text(c,'KHOẢNG CÁCH HÀNH TRÌNH',38,410,22,muted,500);
        } else if(index===1) {
            plate(c,w,h,paper);text(c,'K',62,182,174,ink,800);
        } else if(index===6) {
            plate(c,w,h,'#151e25');
            text(c,'CREATIVE PRACTICE',32,62,25,amber,650);
            for(const [i,label] of ['SÂN KHẤU','GAME','ÂM NHẠC'].entries()){
                text(c,`0${i+1}`,32,132+i*103,27,amber,600);
                text(c,label,112,135+i*103,41,paper,750,370);
            }
            text(c,'HỒ SƠ & TÁC PHẨM  ↗',32,471,28,muted,600,450);
        }
        display.texture.needsUpdate=true;
        display.revision=imageRevision;
        display.card=card;
    }

    function attach(screen) {
        if(screen.index===4 || displays.has(screen.index))return false;
        const index=screen.index, canvas=document.createElement('canvas');
        const [w,h]=index===0?[1536,768]:index===5?[1024,448]:index===1?[256,256]:index===6?[512,512]:[1024,768];
        canvas.width=w;canvas.height=h;
        const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
        texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
        // Authored display planes retain their original PlaneGeometry UVs.
        // CanvasTexture's flipY=true matches the previous live display maps.
        texture.flipY=true;
        if(index===5){texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;}
        const old=screen.mesh.material.map;if(old)retiredTextures.add(old);
        const display={index,canvas,c:canvas.getContext('2d'),texture,revision:-1,card:0};
        displays.set(index,display);
        screen.mesh.material.map=texture;
        screen.mesh.material.toneMapped=false;
        screen.base.setRGB(1,1,1);
        if(index===5){screen.mesh.material.opacity=1;screen.mesh.material.depthWrite=false;}
        screen.mesh.material.needsUpdate=true;
        paint(display);
        return true;
    }

    let shownProgress=-1,shownStage='';
    function update(now,active,charging,reduced) {
        if(disposed || now-lastUpdate<200)return;
        lastUpdate=now;
        // One upload per update; static panels never redraw every rAF.
        for(const d of displays.values())if(d.revision!==imageRevision){paint(d,d.card);return;}
        const hud=displays.get(5);
        if(hud && (shownProgress!==Math.floor(journey.progress) || shownStage!==journey.stage)){
            paint(hud);shownProgress=Math.floor(journey.progress);shownStage=journey.stage;return;
        }
        if(!active || charging || reduced)return;
        if(!showcaseStarted)showcaseStarted=now;
        const card=Math.floor((now-showcaseStarted)/14000)%portfolio.works.length;
        if(card!==lastCard){lastCard=card;const d=displays.get(2);if(d)paint(d,card);}
    }
    const selectedWork=()=>portfolio.works[displays.get(2)?.card??0].id;
    const dispose=()=>{
        disposed=true;window.removeEventListener('message',receive);
        // Active maps are owned by the scene cleanup; only replaced maps here.
        for(const texture of retiredTextures)texture.dispose();
        retiredTextures.clear();images.stage=null;images.game=null;
    };
    return {prepare,attach,update,selectedWork,dispose};
}
