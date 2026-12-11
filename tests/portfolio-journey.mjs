import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const hero=read('portfolio-lite/src/components/Hero.tsx'), games=read('portfolio-lite/src/components/Games.tsx'), video=read('portfolio-lite/src/components/HeroesVideo.tsx'),surface=read('portfolio-lite/src/lib/portfolioSurface.ts'),ex=read('assets/immersive/src/exhibition.js'),foot=read('portfolio-lite/src/components/Outro.tsx')
assert(hero.includes('THIẾT KẾ GAME') && hero.includes('SẢN XUẤT SỰ KIỆN') && hero.includes('Nhân sự theo dự án') && hero.includes('Xem gameplay ↗'))
assert(games.indexOf('<HeroesVideo />')<games.indexOf('className="g-cards'))
assert(games.includes('AI hỗ trợ tạo sản phẩm') && video.includes('Video gameplay do tác giả cung cấp.') && !video.includes('thao tác tự động'))
assert(video.includes('Video gameplay do tác giả cung cấp.') && surface.includes('VIDEO · GAMEPLAY'))
assert(video.includes('<video controls') && surface.includes('heroes-video'))
assert(!surface.includes('heroes-duel.js'))
assert(surface.includes('function getImage(n:string)') && surface.includes('getImage(item.image)'))
assert(ex.includes("if (kind !== 'dock') handTimer=window.setTimeout(hideHand"))
assert(!foot.includes('Đèn Lồng'))
console.log('PORTFOLIO_JOURNEY_SOURCE_AND_TRUTHFUL_DEMO_PASS')
// Playback must be a recording: checked-in build output must never contain the old engine.
import {existsSync} from 'node:fs'
assert(!existsSync('dist-pages/assets/immersive/games'), 'game bundle must not be deployed')
assert(!existsSync('dist-pages/third_party/heroes-assemble'), 'game source must not be deployed')
assert(existsSync('dist-pages/assets/immersive/portfolio/heroes-gameplay-v2.mp4'))
assert(existsSync('dist-pages/assets/immersive/portfolio/heroes-gameplay-v2-preview.mp4'))
