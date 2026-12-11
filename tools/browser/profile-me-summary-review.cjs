const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:await ch.executablePath(),args:ch.args.filter(a=>a!=='--disable-web-security')});try{
const p=await b.newPage({viewport:{width:1568,height:890}}),errors=[];
p.on('pageerror',e=>errors.push(String(e)));
await p.addInitScript(()=>{window.__orbitaProbe=true;localStorage.setItem('menniverse.orientation.v7','done')});
await p.goto('http://127.0.0.1:4190/assets/immersive/index.html?hx9DiagnosticSpeed=30');
await p.waitForFunction(()=>window.__orbitaOrientationReady===true,null,{timeout:150000});
await p.locator('.co-launcher').click();
await p.waitForFunction(()=>window.__orbitaReadingLive?.mode==='dock'&&window.__orbitaReadingLive.blend<.001,null,{timeout:90000});
await p.locator('[data-guide="profile"]').click();
await p.waitForFunction(()=>window.__orbitaReadingLive?.mode===2&&window.__orbitaReadingLive.blend>.999,null,{timeout:90000});
const profile=p.locator('.ed-profile-detail');await profile.waitFor();
const facts=await profile.locator('.ed-profile-facts').innerText();assert(facts.includes('3.79'));assert(facts.includes('UEH'));assert(facts.includes('Quản trị dịch vụ sự kiện & giải trí'));
assert.equal(await profile.locator('.ed-step-control').isVisible(),false);
assert.equal(await p.locator('.ed-outer-nodes').isVisible(),false);
assert(!(await profile.innerText()).includes('Sen Việt'));
const size=await profile.evaluate(n=>({height:n.clientHeight,scrollHeight:n.scrollHeight}));assert(size.scrollHeight<=size.height+1,'Personal facts should fit without scrolling');
await p.screenshot({path:'docs/verification/profile-me-summary/profile-focused.png',timeout:60000});
// Other modes retain their original paged rotor behavior.
await p.locator('.ed-orbit-mode').nth(1).evaluate(n=>n.click());assert.equal(await profile.locator('.ed-profile-facts').isVisible(),false);assert.equal(await profile.locator('.ed-step-control').isVisible(),true);
await p.locator('.ed-orbit-mode').nth(0).evaluate(n=>n.click());assert.equal(await profile.locator('.ed-profile-facts').isVisible(),true);
assert.deepEqual(errors,[]);fs.writeFileSync('docs/verification/profile-me-summary/browser.json',JSON.stringify({scope:'Actual cockpit focused Screen 01. ME facts all visible without paging or scroll; role paging preserved. Mode switch invoked on actual DOM button, not raycast certification.',facts,size,errors},null,2));console.log('PROFILE_ME_SUMMARY_BROWSER_PASS',facts,size);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
