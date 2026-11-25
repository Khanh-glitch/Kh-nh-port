// Live 2D copy review: all project states, music choices and simulated video clips.
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const chrome = require('@sparticuz/chromium').default;
(async () => {
  for (const [width, height] of [[390, 844], [1280, 800]]) {
    const browser = await chromium.launch({ executablePath: await chrome.executablePath(), headless: true, args: [...chrome.args, '--enable-unsafe-swiftshader', '--no-sandbox'] });
    try {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
      const errors = []; page.on('pageerror', e => errors.push(String(e)));
      await page.goto((process.env.ORBITA_TEST_URL || 'http://127.0.0.1:4177/') + 'assets/immersive/lite/index.html');
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.ld-content').parentElement).display === 'none', null, { timeout: 45000 });
      const hero = await page.locator('.lite-hero').innerText();
      for (const str of ['INTERACTIVE / 01', '04 FADERS', 'Kéo fader', 'On air', 'Studio']) assert(!hero.includes(str), `hero: ${str}`);
      for (const str of ['THIẾT KẾ GAME', 'SẢN XUẤT SỰ KIỆN', 'SEN VIỆT', 'Xem dự án tiêu biểu', 'Xem gameplay', 'Liên hệ']) assert(hero.includes(str), `hero missing ${str}`);
      await page.getByRole('link', { name: 'Xem dự án tiêu biểu ↗' }).click(); await page.waitForTimeout(800);
      const section = page.locator('#selected-work'), rail = section.getByRole('group', { name: 'Chọn dự án' });
      const names = await rail.locator('button').evaluateAll(els => els.map(e => e.getAttribute('aria-label')));
      assert.equal(names.length, 8);
      for (const name of names) {
        await rail.getByRole('button', { name, exact: true }).click();
        const overview = await section.locator('.project-screen-info').innerText();
        assert(overview.includes('VAI TRÒ') && overview.includes('ĐIỂM ĐÁNG CHÚ Ý'), name);
        if (name === 'EventFlow') assert.equal((overview.match(/chưa có link công khai/gi) || []).length, 1, overview);
        await section.getByRole('button', { name: 'Chi tiết +' }).click();
        const detail = await section.locator('.project-screen-info').innerText();
        assert(detail.includes('PHẦN VIỆC'), name);
        if (name === 'Một Chút Yêu Thương 3') assert(detail.includes('không xác nhận phần tham gia cá nhân'));
        if (name === 'Prompt To Play' || name === 'China Town') assert(detail.includes('có thể yêu cầu quyền truy cập'));
        await section.getByRole('button', { name: '← Tổng quan' }).click();
      }
      const roles = ['Giọng hát', 'Sáng tác', 'Biểu diễn trực tiếp'];
      for (let i = 0; i < 3; i++) {
        await page.locator('#music ol button').nth(i).click();
        const story = await page.locator('.m-story').innerText(); assert(story.includes(roles[i]), story);
      }
      const events = await page.locator('#events').innerText();
      assert(events.includes('số liệu không phải sự kiện thực') && events.includes('MÔ PHỎNG · KHÔNG PHẢI DỮ LIỆU THẬT'));
      assert(events.includes('Một Chút Yêu Thương 3: điều phối cánh phải'));
      const game = await page.locator('#games').innerText();
      for (const s of ['Demo cũ: một hiệp 1v1', 'thao tác tự động', 'không âm thanh', 'AI hỗ trợ tạo sản phẩm', 'chia hệ thống thành các phần nhỏ']) assert(game.includes(s), s);
      assert(!game.includes('01 / THIẾT KẾ') && !game.includes('02 / THỬ'));
      const vp = await page.locator('#video .v-mon').evaluate(e => { const s=e.closest('.pin-spacer'); return s.getBoundingClientRect().top+scrollY+10; });
      await page.evaluate(y => scrollTo(0,y), vp); await page.waitForTimeout(400);
      const timeline = page.locator('#video [data-cursor="Tua"]');
      for (const [x, title] of [[.15, 'China Town'], [.48, 'Biểu diễn trực tiếp'], [.85, 'Que Quá Quao']]) {
        const r = await timeline.boundingBox(); await timeline.click({ position: { x: r.width*x, y: 20 }, force: true });
        await page.waitForFunction(name => document.querySelector('#video aside h3')?.textContent === name, title, { timeout: 15000 });
      }
      // At both cuts and the endpoint at least one monitor image must remain visible.
      const pinGeometry = await page.locator('#video .v-mon').evaluate(e => {
        const spacer = e.closest('.pin-spacer');
        return { top: spacer.getBoundingClientRect().top + scrollY, range: spacer.offsetHeight - innerHeight };
      });
      for (const progress of [.36, .66, 1]) {
        await page.evaluate(y => scrollTo(0, y), pinGeometry.top + pinGeometry.range * progress);
        await page.waitForTimeout(200);
        const opacities = await page.locator('#video .v-mon > div:first-child > img').evaluateAll(imgs => imgs.map(img => +getComputedStyle(img).opacity));
        assert(opacities.some(o => o > .9), `blank monitor at ${progress}: ${opacities}`);
      }
      const videoText = await page.locator('#video').innerText();
      assert(videoText.includes('mô phỏng từ ảnh, không phải video gốc'));
      assert(videoText.includes('01:00') && !videoText.includes('00:60'));
      assert(!videoText.includes('LOWER 3rd') && !videoText.includes('EDL · DANH SÁCH CẮT'));
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.deepEqual(errors, []); console.log('PORTFOLIO_LIVE_COPY_REVIEW_PASS', `${width}x${height}`);
    } finally { await browser.close(); }
  }
})().catch(e => { console.error(e); process.exit(1); });
