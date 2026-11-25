// Recruiter path through the 2D entry, tested at desktop and mobile sizes.
const {chromium}=require('playwright-core'),chrome=require('@sparticuz/chromium').default,assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:await chrome.executablePath(),headless:true,args:[...chrome.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 for(const size of [{width:1280,height:800},{width:390,height:844},{width:320,height:568}].filter(s=>!process.env.PORT_WIDTH||s.width===Number(process.env.PORT_WIDTH))){
  const p=await b.newPage({viewport:size,reducedMotion:'reduce'}),errors=[];p.on('pageerror',e=>errors.push(String(e)));
  const base=process.env.ORBITA_TEST_URL||'http://127.0.0.1:4182/';
  await p.goto(base+'assets/immersive/lite/index.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>getComputedStyle(document.querySelector('.ld-content').parentElement).display==='none',null,{timeout:45000});
  assert(await p.getByRole('heading',{level:1}).textContent().then(t=>t.includes('Game Design')));
  assert(await p.locator('.lite-hero').textContent().then(t=>t.includes('Sen Việt')&&t.includes('Sản xuất sự kiện')));
  const g=p.locator('#games');assert(await g.innerText().then(t=>t.includes('AI hỗ trợ tạo sản phẩm')&&t.includes('trích đoạn 1v1')));
  const cover=await p.locator('.heroes-duel-cover').boundingBox(), title=await p.locator('.heroes-duel-title').boundingBox(), startButton=await p.locator('.heroes-duel-cover button').boundingBox();assert(title.y>=cover.y-1 && startButton.y+startButton.height<=cover.y+cover.height+1,'game cover content must fit');
  const cab=await p.locator('.heroes-duel').boundingBox(),cards=await p.locator('.g-cards').boundingBox();assert(cab.y<cards.y,'game demo should precede secondary cards');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'page must not overflow');
  await p.locator('.lite-hero').screenshot({path:`.cache/recruiter-audit/journey-hero-${size.width}.png`,timeout:30000});
  await p.getByRole('link',{name:'Chơi game ↗'}).click();await p.waitForFunction(()=>{const r=document.querySelector('#heroes-preview').getBoundingClientRect();return r.top<innerHeight&&r.bottom>0},null,{timeout:15000});
  await p.locator('.heroes-process').scrollIntoViewIfNeeded();await p.locator('.heroes-process').screenshot({path:`.cache/recruiter-audit/journey-gamecase-${size.width}.png`,timeout:30000});
  await p.locator('#games .heroes-duel-cover').scrollIntoViewIfNeeded();await p.locator('#games .heroes-duel-cover').screenshot({path:`.cache/recruiter-audit/journey-game-${size.width}.png`,timeout:30000});
  assert.deepEqual(errors,[]);console.log('PORTFOLIO_JOURNEY_PASS',size.width);await p.close();
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
