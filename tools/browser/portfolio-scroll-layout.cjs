// Check pinned scroll layouts at desktop and phone sizes, including every
// project/detail and event cue. Visual auditing remains a separate activity.
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const chrome = require('@sparticuz/chromium').default;

(async () => {
  for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1024, 768], [1280, 600], [1280, 800]]) {
    const browser = await chromium.launch({ executablePath: await chrome.executablePath(), headless: true, args: [...chrome.args, '--enable-unsafe-swiftshader', '--no-sandbox'] });
    try {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
      const errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      await page.goto((process.env.ORBITA_TEST_URL || 'http://127.0.0.1:4177/') + 'assets/immersive/lite/index.html');
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.ld-content').parentElement).display === 'none', null, { timeout: 45000 });
      await page.getByRole('link', { name: 'Xem dự án tiêu biểu ↗' }).click();
      await page.waitForTimeout(1000);
      const section = page.locator('#selected-work');
      const rail = section.getByRole('group', { name: 'Chọn dự án' });
      const names = await rail.locator('button').evaluateAll(els => els.map(el => el.getAttribute('aria-label')));
      for (const name of names) {
        await rail.getByRole('button', { name, exact: true }).click();
        for (const details of [false, true]) {
          if (details) await section.getByRole('button', { name: 'Chi tiết +' }).click();
          const m = await section.evaluate(el => {
            const box = selector => el.querySelector(selector).getBoundingClientRect();
            const info = box('.project-screen-info'), actions = box('.project-screen-actions'), bottom = box('.project-screen-bottom'), picture = box('.project-screen-picture');
            return { infoTop: info.top, actionsBottom: actions.bottom, bottomTop: bottom.top, bottomBottom: bottom.bottom, pictureBottom: picture.bottom };
          });
          assert(m.actionsBottom <= m.bottomTop + 1 && m.bottomBottom <= height - 60 && (width >= 768 || m.pictureBottom <= m.infoTop + 1), `${width} ${name} details=${details}: ${JSON.stringify(m)}`);
          if (details) await section.getByRole('button', { name: '← Tổng quan' }).click();
        }
      }
      const pin = await page.locator('.event-cue-track').evaluate(e => {
        const spacer = e.closest('.pin-spacer');
        return { start: spacer.getBoundingClientRect().top + scrollY, range: spacer.offsetHeight - innerHeight };
      });
      const seen = new Set();
      for (const ratio of [0, .19, .39, .59, .77, .97]) {
        await page.evaluate(y => window.scrollTo(0, y), pin.start + pin.range * ratio + 2);
        await page.waitForTimeout(250);
        const m = await page.locator('.event-cue-track').evaluate(e => {
          const card = [...e.querySelectorAll('article')].find(a => a.textContent.includes('Đang diễn'));
          const c = card.getBoundingClientRect(), r = e.parentElement.getBoundingClientRect(), n = document.querySelector('nav[aria-label="Chuyển mục"]').getBoundingClientRect();
          return { card: [c.left, c.top, c.right, c.bottom], rail: [r.left, r.top, r.right, r.bottom], nav: [n.left, n.top, n.right, n.bottom], cue: card.textContent.match(/Cue\s*\d+/i)?.[0] };
        });
        seen.add(m.cue);
        assert(m.card[0] >= m.rail[0] - 2 && m.card[2] <= m.rail[2] + 2 && m.card[1] >= m.rail[1] - 2 && m.card[3] <= m.rail[3] + 2, `${width}: cue clipped ${JSON.stringify(m)}`);
        if (m.card[2] > m.nav[0] && m.card[0] < m.nav[2]) assert(m.card[3] <= m.nav[1] + 2, `${width}: nav covers cue ${JSON.stringify(m)}`);
      }
      assert.equal(seen.size, 6, `${width}: not all cues seen ${[...seen]}`);
      const videoPin = await page.locator('#video .v-mon').evaluate(e => {
        const spacer = e.closest('.pin-spacer'); return { start: spacer.getBoundingClientRect().top + scrollY, range: spacer.offsetHeight - innerHeight };
      });
      await page.evaluate(y => window.scrollTo(0, y), videoPin.start + videoPin.range * .5);
      await page.waitForTimeout(300);
      const video = await page.locator('#video').evaluate(el => {
        const monitor = el.querySelector('.v-mon').getBoundingClientRect(), timeline = el.querySelector('[data-cursor="Tua"]').getBoundingClientRect(), nav = document.querySelector('nav[aria-label="Chuyển mục"]').getBoundingClientRect();
        return { monitor: [monitor.top, monitor.bottom, monitor.height], timeline: [timeline.top, timeline.bottom], navTop: nav.top };
      });
      assert(video.monitor[2] > 80 && video.timeline[1] <= video.navTop + 2, `${width}: video monitor/timeline obscured ${JSON.stringify(video)}`);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.deepEqual(errors, []);
      console.log('PORTFOLIO_SCROLL_LAYOUT_PASS', `${width}x${height}`);
    } finally { await browser.close(); }
  }
})().catch(e => { console.error(e); process.exit(1); });
