import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
const root=readFileSync('index.html','utf8')
const quick=readFileSync('source/public/quick/index.html','utf8')
assert.match(root,/<a class="quick-entry" href="assets\/immersive\/lite\/index\.html">MỞ NHANH BẢN 2D ↗<\/a>/)
assert.doesNotMatch(root,/body\.orbita-boot-failed \.quick-entry\s*\{\s*display:none/);
assert.doesNotMatch(root,/user-scalable=no|maximum-scale=1(?:\.0)?/i)
assert.match(quick,/<html lang="vi">/)
assert.match(quick,/<h1[^>]*>/)
assert.match(quick,/mailto:mencan308@gmail\.com/)
assert.match(quick,/href="\.\.\/"[^>]*>Khám phá 3D/)
assert.match(quick,/1,1 triệu lượt xem/); assert.match(quick,/4\.000 người theo dõi/); assert.match(quick,/Top 26/); assert.match(quick,/5 đấu trường, 3 chế độ chơi/); assert.match(quick,/7 chặng học/);
assert.doesNotMatch(quick,/<script\b|<iframe\b|<canvas\b/i)
assert.doesNotMatch(quick,/github\.com\/Khanh-glitch\/(?:MathPath|eventflow-pro)/i)
for(const name of ['Một Chút Yêu Thương 3','QUE QUÁ QUAO','APEX CHAOS','NẾU NGÀY MAI'])assert.ok(quick.toUpperCase().includes(name.toUpperCase()),name)
for(const asset of quick.matchAll(/src="\.\.\/(assets\/[^\"]+)"/g))assert.ok(existsSync(asset[1]),asset[1])
if(existsSync('dist-pages/quick/index.html'))assert.equal(readFileSync('dist-pages/quick/index.html','utf8'),quick,'quick portfolio is stale')
assert.ok(existsSync('assets/immersive/lite/index.html'),'full 2D entry must exist')
console.log('FULL_2D_ENTRY_AND_QUICK_PORTFOLIO_PASS')
