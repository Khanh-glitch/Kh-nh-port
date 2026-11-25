import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const hero=read('portfolio-lite/src/components/Hero.tsx'), games=read('portfolio-lite/src/components/Games.tsx'), duel=read('portfolio-lite/src/components/HeroesDuel.tsx'),surface=read('portfolio-lite/src/lib/portfolioSurface.ts'),ex=read('assets/immersive/src/exhibition.js'),foot=read('portfolio-lite/src/components/Outro.tsx')
assert(hero.includes('Game Design · Sản xuất sự kiện') && hero.includes('Nhân sự theo dự án') && hero.includes('Chơi game ↗'))
assert(games.indexOf('<HeroesDuel />')<games.indexOf('className="g-cards'))
assert(games.includes('AI hỗ trợ tạo sản phẩm') && games.includes('không phải toàn bộ game'))
assert(duel.includes('BẢN XEM TRƯỚC') && surface.includes('BẢN XEM TRƯỚC'))
assert(surface.includes('function getImage(n:string)') && surface.includes('getImage(item.image)'))
assert(ex.includes("if (kind !== 'dock') handTimer=window.setTimeout(hideHand"))
assert(!foot.includes('Đèn Lồng'))
console.log('PORTFOLIO_JOURNEY_SOURCE_AND_TRUTHFUL_DEMO_PASS')
