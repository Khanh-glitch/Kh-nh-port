// Real cockpit, no substituted profile or camera. Readiness is controlled for
// deterministic 100%/37% layout checks, not a claim about island readiness.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({executablePath:await ch.executablePath(),args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.addInitScript(()=>{window.__orbitaProbe=true;try{localStorage.setItem('menniverse.orientation.v5','done')}catch{};window.__qaCanopyText=[];const draw=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...args){if(this.canvas.width===1024&&this.canvas.height===448&&['ĐẢO','100%','37%'].includes(text))window.__qaCanopyText.push({text,x,y,width:this.measureText(text).width,align:this.textAlign});return draw.call(this,text,x,y,...args)}});
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4187/')+'assets/immersive/index.html?hx9DiagnosticSpeed=30');
 await page.waitForFunction(()=>window.__orbitaHx9?.complete&&document.querySelector('.ed-creator'),null,{timeout:120000});
 const settled=()=>page.waitForFunction(()=>{const r=window.__orbitaReadingLive;return r&&r.position.reduce((a,x,i)=>a+(x-r.target[i])**2,0)<.000001},{},{timeout:45000});
 const out='docs/verification/creator-focus/';fs.mkdirSync(out,{recursive:true});
 async function ready(pct){await page.evaluate(p=>window.dispatchEvent(new MessageEvent('message',{source:parent,origin:location.origin,data:{type:'ORBITA_SPACE_READY',ready:p===100,progress:p,status:p===100?'ready':'loading'}})),pct);await page.waitForFunction(p=>window.__orbitaProbeCanopyProgress===p,pct);await page.waitForTimeout(250);}
 await ready(100);
 const bounds=await page.evaluate(()=>{const a=window.__qaCanopyText.filter(x=>x.text==='ĐẢО'||x.text==='ĐẢO').at(-1),b=window.__qaCanopyText.filter(x=>x.text==='100%').at(-1);return {label:a,percent:b,gap:b.x-b.width-a.x-a.width}});
 assert(bounds.gap>20,'100% must not collide with ĐẢO');
 await page.screenshot({path:out+'cockpit-100.png',timeout:60000});
 const profile=page.locator('.ed-creator');assert.match(await profile.innerText(),/3\.79/);assert.match(await profile.innerText(),/UEH/);assert.match(await profile.innerText(),/Sen Việt/);assert.equal(await page.locator('.ed-radial,.ed-orbit-item').count(),0);
 const before=await profile.innerText();await page.locator('.sd-select').selectOption('ripple');assert.equal(await profile.innerText(),before,'Creator identity stays complete and stable across project selection');
 await page.locator('.sd-screen-2 [data-editorial-focus]').click();
 await page.waitForFunction(()=>document.querySelector('.hx9-spatial-deck').dataset.view==='2');await settled();
 await page.screenshot({path:out+'creator-close.png',timeout:60000});
 const geometry=await profile.evaluate(e=>({clientHeight:e.clientHeight,scrollHeight:e.scrollHeight,width:e.clientWidth,scrollWidth:e.scrollWidth}));assert(geometry.scrollWidth<=geometry.width+1,'Profile must not overflow horizontally');
 await page.locator('.sd-screen-2 [data-editorial-focus]').click();await page.waitForFunction(()=>document.querySelector('.hx9-spatial-deck').dataset.view==='all');await settled();
 await page.locator('.sd-cockpit-back').click();await page.waitForFunction(()=>document.querySelector('.hx9-spatial-deck').dataset.view==='dock');
 for(const [key,mode] of [['Digit1','2'],['Digit2','0'],['Digit3','3']]){await page.keyboard.press(key);await page.waitForFunction(m=>document.querySelector('.hx9-spatial-deck').dataset.view===m,mode);await page.keyboard.press('Escape');await page.waitForFunction(()=>document.querySelector('.hx9-spatial-deck').dataset.view==='all');await page.keyboard.press('KeyE');await page.waitForFunction(()=>document.querySelector('.hx9-spatial-deck').dataset.view==='dock');}
 await page.keyboard.press('KeyL');await page.keyboard.press('Digit1');await page.waitForFunction(()=>document.querySelector('.ed-creator').textContent.includes('Graduated'));await settled();
 await page.screenshot({path:out+'creator-english.png',timeout:60000});
 await page.keyboard.press('Escape');await page.keyboard.press('KeyE');await ready(37);
 await page.keyboard.press('KeyH');await page.waitForFunction(()=>window.__orbitaKeyTour?.active);assert.match(await page.locator('.co-skip').getAttribute('title'),/Esc/);await page.keyboard.press('Escape');
 assert.deepEqual(errors,[]);
 const result={result:'PASS_REAL_COCKPIT',bounds,geometry,pageErrors:errors,camera:await page.evaluate(()=>window.__orbitaReadingFit),verified:['real projected enter/back controls','three keyboard destinations and Escape/E hierarchy','stable complete bilingual profile','100% glyph separation','optional short controls guide'],remoteAppsVerified:false};fs.writeFileSync(out+'browser.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
