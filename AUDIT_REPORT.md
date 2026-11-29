# AUDIT TOÀN DIỆN — MENNIVERSE / ORBITA / HX-9

**Ngày audit:** 29.11.2026
**Phạm vi:** `Khanh-glitch/Kh-nh-port` @ `535b79f` (nhánh `arena/0b6d3431-kh-nh-port`)
**Cách làm:** đọc trực tiếp 870 file tracked; chạy `tsc --noEmit`, `npm audit`, `node scripts/verify-all.mjs` (có build và không build), `node tools/island-load-audit.mjs`, `node scripts/build-pages.mjs`; giải mã module nhúng trong `index.html` để so với source; đo byte offset / gzip / brotli; kiểm tra metadata GitHub qua API. Mọi con số dưới đây là số đo trên máy audit, không phải ước lượng.

---

## 1. Tổng quan & Chấm điểm

| # | Trụ cột | Điểm | Một câu lý do |
|---|---|---|---|
| 1 | Kiến trúc & Chất lượng code | **6.0 / 10** | TypeScript chặt và tư duy hệ thống tốt, nhưng có 4 codebase song song, file 1.600 dòng, không lint, không ErrorBoundary, và "source" không phải thứ được deploy. |
| 2 | Hiệu năng | **6.5 / 10** | Kỹ thuật tối ưu GPU/asset thuộc loại hiếm gặp (perf ladder đo thật, gzip sidecar, DPR throttle) — nhưng first paint bị chặn bởi 2,37 MB HTML và 78 MB ảnh sân khấu không resize. |
| 3 | Bảo mật, Testing & DevOps | **5.0 / 10** | Không lộ secret, postMessage có kiểm origin; nhưng 0 CSP, iframe không sandbox, CI chạy trên nhánh phụ (72/74 workflow không chạm `main`), cổng `--built` đỏ ngay trên HEAD. |
| 4 | UI/UX, A11y & SEO | **6.0 / 10** | Art direction và fallback không-JS rất tốt; đổi lại thiếu `robots.txt`/`sitemap.xml`/404, shell HTML gần như không có ARIA, và trang `/quick/` 16 KB — thứ tốt nhất cho recruiter — không có một inbound link nào. |
| 5 | Góc nhìn người đọc / nhà tuyển dụng | **6.0 / 10** | "Wow" có thật và ở mức senior; nhưng cách đóng gói (README, GitHub metadata, 387 MB deploy) và đường vào (16,5 s không skip, `/quick/` 0 inbound) tạo ra 5 phút đầu tiên bất lợi. Xem §7 để chấm riêng theo mắt người đọc: nội dung 8/10, đường tới nội dung 3/10. |
| | **TỔNG** | **6.0 / 10** | Trình độ kỹ thuật senior, đóng gói sản phẩm junior. |

**Cách hiểu điểm này:** đây không phải portfolio 6/10. Đây là một hệ thống kỹ thuật đáng 8.5/10 bị đóng gói như một repo thí nghiệm. Khoảng cách 2.5 điểm nằm gần như hoàn toàn ở packaging, CI, SEO và việc dọn dẹp — không nằm ở chất lượng code 3D.

**Và nếu chỉ chấm bằng mắt người đọc link** (xem §7, viết riêng cho góc nhìn này): nội dung đạt **8/10**, đường tới nội dung đạt **3/10**. Không có bề mặt nào trong bốn bề mặt đưa một người mới đọc được câu giới thiệu trong 10 giây đầu — trừ khi họ bấm đúng viên pill duy nhất và đọc một trang 0 chữ DOM.

---

## 2. Điểm sáng (The Good)

Những thứ dưới đây thực sự ở mức senior/lead, không phải khen cho có:

1. **High Guard fail-closed có bằng chứng thực nghiệm.** `source/src/highGuard.ts:61` chặn High khi `averageFps < 57 || p95 > 26 || max > 70`; `:82` chặn khi `deviceMemory` thấp hoặc `hardwareConcurrency < 6`. Trước khi bật High, code tạo **một WebGL2 context riêng 64×64**, render MSAA 4× resolve và framebuffer HDR HalfFloat, rồi đọc lại pixel để chắc không ra đen. Đây là mức kỹ thuật mà đa số dev WebGL không chạm tới: từ chối thay vì hy vọng.
2. **Perf ladder đo thật, có "futile" state.** `source/src/perfLadder.ts` không hạ chất lượng theo cảm tính: nó lấy baseline ~1.2 s, thử từng rung (bỏ film pass → giảm shadow map → giảm render scale → giảm bloom), và nếu một rung **không cải thiện có ý nghĩa** thì đánh dấu `futile` và không bao giờ đề xuất lại. Có cả bước lùi rung khi FPS hồi. Đây là vòng điều khiển thật, không phải "if (fps<30) lowQuality()".
3. **Không re-render mỗi frame.** `source/src/reality/state.ts:28-41` giữ dữ liệu thay đổi theo frame trong một object `rt` thường (không qua React), còn Zustand chỉ giữ pha/track. Đây là pattern đúng cho R3F và tránh được lỗi kinh điển "setState 60 lần/giây".
4. **Vendor hoá toàn bộ runtime, không phụ thuộc CDN.** `vendor/` 3,6 MB / 108 module, importmap local; `index.html` chỉ còn esm.sh/esm.run như **fallback có watchdog 12 s/30 s**. Điều này xoá hẳn lớp lỗi "CDN bị chặn → trắng trang" — và nó có test riêng (`tests/standalone-vendor.mjs`, `tests/vendor-exports.mjs`).
5. **Fallback tĩnh là nội dung thật, không phải trang lỗi.** `scripts/build-fallback.mjs` (190 dòng) sinh fallback **từ chính `source/src/content.ts`** — cùng nguồn với các panel 3D, nên hai bản không thể lệch nội dung. Fallback có 324 từ, 18 anchor, `aria-label="Hồ sơ"`, chạy khi JavaScript tắt. Kèm `tests/fallback-content.mjs` so hai nguồn.
6. **Boot được test bằng VM thật.** `tests/standalone-boot.mjs` chạy đoạn loader inline trong `vm` với DOM giả và hỏi đúng ba câu: importmap có được inject không, fallback có tồn tại không, và khi lỗi thì người đọc còn nội dung hay bị màn hình lỗi chiếm. Đây là test viết bởi người đã từng bị production đánh.
7. **Truyền tải model không mất dữ liệu.** Build sinh sidecar `.glb.gz` chỉ khi tiết kiệm ≥8% (`scripts/build-pages.mjs`), phía client giải nén bằng `DecompressionStream`: **51,49 MiB → 11,24 MiB** trên dây. Không decimate, không quantize. Đúng cách.
8. **Guard tab-ẩn được chứng minh ở artefact đã ship, không chỉ ở source.** `tests/tab-visibility.mjs:12-25` đọc module `orbita/scene/Sky` từ base64 trong `index.html` và assert `document.hidden` guard + cleanup listener. Tôi đã giải mã lại để xác nhận: bản deploy hiện tại có guard (`visibilitychange` ×2). Bài học về "test source ≠ test sản phẩm" đã được hấp thụ.
9. **SEO/social cơ bản đã đúng.** `index.html:41-57`: `theme-color`, `description`, `og:type/locale/title/description/url/site_name/image(+width/height/alt)`, `twitter:card`, `canonical` tuyệt đối, và `og-card.png` thật 1200×630 (kiểm bằng header PNG). `lang="vi"` nhất quán trên cả 4 bề mặt.
10. **A11y có chiều sâu ở nơi khó nhất.** `source/src/ui/Overlay.tsx:632` và `RealityHud.tsx:18` có `role="status" aria-live="polite"` (sr-only); PanelView đọc được bằng bàn phím (`:305`, `:578`); `source/src/stage/ShowSystem.tsx` giữ mirror văn bản trong DOM cho screen reader vì canvas không đọc được — một quyết định thiết kế đúng, không phải vá.
11. **Tài liệu tự phê bình trung thực.** `docs/RECRUITER_STRESS_REPORT_2026-11-19.md` ghi rõ "**Chưa nên gọi là bản final tuyển dụng**", kèm giới hạn đo (SwiftShader, không phải người thật). Rất ít portfolio có tài liệu tự bác bỏ mình; đây là tín hiệu senior mạnh.
12. **Không có secret, audit sạch.** `npm audit --package-lock-only --omit=dev` → **0 vulnerabilities**; grep token patterns (sk-, AIza, ghp_, xox) → 0 kết quả; không có `.env` tracked. `tsc --noEmit` **sạch trên 101 file** với `strict`, `noUnusedLocals`, `noUnusedParameters`.

---

## 3. Cờ đỏ (Red Flags — sửa trước khi gửi link cho ai)

Xếp theo mức "một Tech Lead sẽ bắt được trong 5 phút".

### R1 — `verify-all` đỏ ngay trên HEAD: cổng kiểm định tự phá huỷ (P0)

`node scripts/verify-all.mjs --skip-build` → **48/48 PASS**.
`node scripts/verify-all.mjs` (đúng như README dòng 11 hướng dẫn) → **exit 1**, dừng ở bước `cổng ba chân --built`:

```
HX9_COPY_EDITOR_STALE: run node scripts/export-cockpit-copy.mjs
```

Nguyên nhân nằm ở `scripts/export-cockpit-copy.mjs:14`:

```js
generatedAt: new Date().toISOString().slice(0, 10),
```

Script ghi **ngày hôm nay** vào một file được commit (`tools/cockpit-copy/index.html`), rồi `--check` (`:28-29`) so **từng byte**. Tôi đã chứng minh phần nội dung không đổi: `fields equal: true`, `static equal: true` — chỉ `generatedAt` lệch (`2026-11-25` trong repo vs `2026-11-29` hôm nay). Nghĩa là: **cổng kiểm định cao nhất của repo sẽ đỏ vào mọi ngày khác ngày export, dù không ai sửa gì.** Đây là loại lỗi khiến người review kết luận "CI của anh không đáng tin".

Sửa (≤20 phút): bỏ `generatedAt` khỏi payload so sánh (hoặc đọc từ `SOURCE_DATE_EPOCH`, hoặc chỉ so `fields`/`static` trong `--check`).

### R2 — First paint bị chặn bởi 2,37 MB HTML, không phải bởi asset (P0)

`index.html` = 2.392.359 byte. Đo byte offset thực tế trong file:

| Nội dung | Bắt đầu tại byte |
|---|---|
| `<script id="orbita-vendor-map">` | 461.577 |
| `<script id="orbita-embedded-map">` (**1,91 MB base64, 87 module**) | 462.690 |
| `</script>` của map đó | 2.373.201 |
| `<a class="quick-entry">MỞ NHANH BẢN 2D` | 2.373.843 |
| `<section id="orbita-fallback">` (324 từ nội dung thật) | 2.373.987 |
| `<div id="orbita-loading">` | 2.380.039 |
| `<script>` boot | 2.380.536 |

Hệ quả: **trình duyệt không thể vẽ nội dung nào trước khi nhận tới byte 2.373.843** — kể cả fallback tĩnh vốn được thiết kế để hiện ngay. Truyền đi có gzip **0,86 MiB** (đo bằng `zlib` level 9; brotli 0,68 MiB), nên trên 4G tốt (~8-12 Mbps thực) đó là **0,6–0,9 s cộng thời gian parse 2,37 MB**; trên đường truyền 3 Mbps là ~2,4 s; trên 3G ~1,6 Mbps là ~4,5 s. Con số quan trọng không phải giây, mà là **không có gì để hiển thị trong suốt khoảng đó**. Cùng dung lượng ấy, nếu nằm sau nội dung, sẽ cho first paint ở mốc ~0,5 MB thay vì ~2,37 MB.

Đáng chú ý: bản thân roadmap của bạn đã chỉ ra đúng giải pháp (`docs/ROADMAP_20261118.md`, mục "tách bản đồ nhúng khỏi `index.html`"). Nó chưa được làm.

Sửa rẻ nhất (30-60 phút, không đổi kiến trúc): **di chuyển block `orbita-embedded-map` xuống cuối `<body>`, sau fallback + loading UI**. Trình duyệt sẽ parse và vẽ được nội dung ở mốc ~0,5 MB thay vì 2,37 MB, trong khi boot script vẫn đọc được map (nó chạy sau đó). Sửa ở builder, không sửa tay file.

### R3 — CI thực chất không canh đường deploy nào (P0 về mặt tuyển dụng)

Đo trên `.github/workflows/`:

| Chỉ số | Giá trị |
|---|---|
| Tổng workflow | **74** |
| Workflow **không** có `main` trong block `on:` | **72** |
| Workflow ghim vào một nhánh phụ duy nhất `fix/hex-hitch-no-visual-loss` | **43** |
| Workflow chạy trên `macos-15` (runner ~10× giá Ubuntu) | **58** |
| Workflow tự `git push` trở lại nhánh của chính nó | ít nhất 1 (`hx9-recruiter-triad.yml`) |

Ví dụ điển hình — `.github/workflows/hx9-recruiter-triad.yml`, dòng 3-6:

```yaml
on:
  push:
    branches: [feat/hx9-recruiter-triad-20261117]
```

Nhánh đó **vẫn còn** trên remote (`git ls-remote --heads origin` → 63 nhánh, có `fix/hex-hitch-no-visual-loss` và `feat/hx9-recruiter-triad-20261117`). Vấn đề không phải nhánh ma, mà là **nhánh phụ làm trung tâm**: 43 workflow chỉ chạy khi có ai đó push vào một nhánh thử nghiệm song song với `main`, nên với một người đọc mở tab Actions từ `main`, chúng **không thể xanh và không thể đỏ** — chỉ nằm im. 74 file YAML này không bảo vệ được gì trên đường deploy thật, trong khi `scripts/verify-all.mjs` — thứ thực sự đúng — lại nằm ngoài CI.

Đây là cờ đỏ nặng nhất về góc nhìn tuyển dụng, vì nó là bằng chứng **ngược**: một kỹ sư hiểu CI sẽ không để 43 workflow chỉ canh một nhánh thử nghiệm.

### R4 — Shell HTML gần như không có ARIA; toàn bộ a11y nằm sau hydration (P1)

Grep trên **file được ship** (`index.html`, 2.392.359 byte): `aria-*` = **2**, `role=` = **0**, `tabindex` = **1**. Hai aria duy nhất là `aria-label="Hồ sơ"` + `aria-live="polite"` của loading.

So sánh: `source/src` có 15 aria / 7 role; `portfolio-lite/src` có 33 aria. Vậy là a11y **có** được làm — nhưng chỉ ở các component React sẽ mount sau khi tải 2,37 MB + khởi tạo WebGL. Người dùng screen reader trên máy yếu, hoặc trong 10 giây đầu, gặp một trang gần như câm.

Ngoài ra: `index.html` không có skip-link, không có landmark (`<main>`), và `#orbita-fallback` là `<section>` chứ không phải `<main>`.

### R5 — Không có CSP, không có Permissions-Policy, iframe không sandbox (P1)

`scripts/build-pages.mjs:122` sinh `_headers` chỉ với:

```
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
```

Grep `Content-Security-Policy|Permissions-Policy|Strict-Transport-Security` trên `scripts/*.mjs` và toàn bộ workflows → **0 kết quả**. Trong khi đó trang:

- nhúng iframe HX-9 không có `sandbox` (`source/src/ui/Overlay.tsx:359-372`, chỉ có `allow="autoplay"`);
- tự inject script từ `https://www.youtube.com/iframe_api` lúc runtime (`source/src/stage/showState.ts:151`) — không thể gắn `integrity`;
- nhúng iframe `drive.google.com/file/d/.../preview` (`source/src/scene/Cinema.tsx:274`);
- nạp font Google ở `source/index.html` (chỉ dev, nhưng vẫn là nguồn ngoài).

Rủi ro thực tế ở đây **thấp** (không có input người dùng, không có backend, không có cookie), nên đây không phải lỗ hổng — nhưng là **tín hiệu**: một người viết `HighGuard` fail-closed mà bỏ qua CSP thì đang thiếu nhất quán giữa "phòng thủ phần cứng" và "phòng thủ tài liệu".

### R6 — Test chủ yếu là regex trên source string, nên có thể "xanh giả" (P1)

Thống kê `tests/` (48 file `.mjs`, 3.529 dòng):

- **48/48** chạy bằng `node` trực tiếp; chỉ **1** file (`space-first-entry-contract.mjs`) dùng `node:test`, 47 file còn lại là script `assert` tự chạy. Không có test runner, không có watcher, không có báo cáo JUnit.
- **31/48** đọc `source/src/*` và assert bằng `assert.match(...)` trên chính chuỗi source.
- **24/48** có đọc artefact (`index.html` / `dist-pages`) — điểm cộng, nhưng thường vẫn là `assert.match`.
- **0** test cho logic thuần (highGuard thresholds, perfLadder state machine, homography `Experience.tsx:1481`, `cinemaHomography` `Cinema.tsx:36`).
- **0** coverage tool (không c8/nyc/istanbul ở bất kỳ `package.json` nào).
- **0** e2e trong CI (Playwright chỉ tồn tại trong các workflow ghim nhánh phụ, không chạy trên `main`).

Đây chính xác là lớp lỗi đã xảy ra một lần và được ghi lại trong `docs/RECRUITER_STRESS_REPORT_2026-11-19.md`: Sky có guard ở source, thiếu guard ở artefact, test vẫn xanh. Bạn đã sửa **triệu chứng** (thêm assert trên artefact) nhưng chưa sửa **nguyên nhân** (test đọc code chứ không chạy code).

### R7 — Định vị và số liệu không nhất quán giữa các bề mặt (P1)

| Chỗ | Nội dung |
|---|---|
| `index.html:42` (meta description) | "**Sản xuất nội dung và trải nghiệm số**: TikTok 1,1 triệu lượt xem, sân khấu, phim, nhạc…" |
| `index.html:1761` (fallback h1 role) | "**Game Design · Sản xuất sự kiện**" |
| `source/src/content.ts:37` | `role: 'Game Design · Sản xuất sự kiện'` |
| `assets/immersive/portfolio/cockpit_content.json` | `person.role.vi = "Game Design · Sản xuất sự kiện"` |
| `portfolio-lite/src/data.ts:3-8` | Bốn kênh: Âm nhạc / Sự kiện / Trò chơi / Video ("bốn tần số") |
| `source/src/content.ts:46` | `station: '19 dự án · bản đồ đảo'` |
| `assets/immersive/portfolio/cockpit_content.json` | `works.length === 20` (và `tests/hx9-recruiter-screens.mjs:18` assert **equal 20**) |

Hai lỗi riêng biệt: (a) ba cách mô tả cùng một người trong cùng một lần tải; (b) cây đảo nói 19, dữ liệu cockpit nói 20 — test canh số 20, nên con số 19 trên màn station đang sai và không ai bắt.

Với recruiter, đây là loại lỗi làm giảm niềm tin nhanh nhất: nếu một con số đếm được trên màn hình sai, người ta sẽ nghi ngờ cả "1,1 triệu lượt xem".

### R8 — Trang `/quick/` 16 KB mồ côi hoàn toàn (P1, thấm)

`source/public/quick/index.html` là **trang hồ sơ tốt nhất trong repo** cho mục đích tuyển dụng: 16 KB, HTML thuần, không JS, có `h1` + portrait + mô tả vai trò + CTA email + link dự án.

Đo inbound link trên cả 3 bề mặt được ship:

```
index.html:0   assets/immersive/lite/index.html:0   quick/index.html:0
```

Không có đường nào vào. Nút "MỞ NHANH BẢN 2D" ở `index.html:1752` trỏ vào **lite 1,29 MB**, không trỏ vào quick 16 KB. Nghĩa là bạn đã xây đúng thứ mà báo cáo recruiter của chính bạn yêu cầu ở P0 ("đường đọc nhanh luôn hiện") — rồi để nó ngoài đường.

### R9 — 78 MB ảnh sân khấu, và bản thu nhỏ đã có sẵn nhưng không được dùng (P1)

`source/public/portfolio/performance/` = **28 ảnh gốc / 70,1 MB**, cộng 27 ảnh `-panel.jpg` / **6,9 MB** (đã sinh bởi `scripts/build-photo-panels.mjs`). Ảnh lớn nhất: `stage-11.jpg` = **5616 × 3744, 10,43 MB**.

Điều đáng chú ý: **cơ chế tối ưu đã được thiết kế đúng** — `source/src/stage/shows.ts:44` khai báo trường `texture?: string`, comment ghi rõ *"Bản thu nhỏ dùng làm texture trên tấm 3D"*, và 27 entry có cả `url` (bản gốc để mở) lẫn `texture` (bản 1600 px). Nhưng khi đọc code tiêu thụ:

```
source/src/stage/showState.ts:105   SHOWS.forEach(... mediaFor(p.url))     ← prefetch dùng url
source/src/stage/ShowSystem.tsx:640 mediaFor(slot.photo.url)               ← texture tấm 3D dùng url
source/src/stage/ShowSystem.tsx:909 mediaFor(photo.url)                    ← khung ngắm gần dùng url
source/src/scene/Stage.tsx:450      mediaFor(p.url)                        ← màn LED dùng url
source/src/scene/orbSpace.tsx:689   photo.texture ?? photo.url             ← CHỖ DUY NHẤT có dùng texture
```

`prefetchShowMedia()` được gọi khi người chơi vào bán kính 55 (`ShowSystem.tsx:1467`), và tải **toàn bộ ảnh của 3 show ở bản gốc** — tức là có thời điểm ~70 MB ảnh được yêu cầu, dù màn hình chỉ cần 1600 px. Đây là **sửa một dòng** (`p.url` → `p.texture ?? p.url` ở 4 chỗ) để lấy về 6,9 MB thay vì 70 MB.

Ngoài ra: không có `srcset`, không `<img loading="lazy">` (0 trong `index.html`), `dist-pages` = **387 MB / 397 file**. Cloudflare Pages chịu được, nhưng đây là portfolio, không phải CDN phim.

### R10 — GitHub repo metadata trống (P0, sửa trong 3 phút)

```
description : ""
homepageUrl : ""
license     : null
topics      : null
stars       : 1
size        : 664795 KB (~650 MB)
```

Tech Lead mở repo thấy tên `Kh-nh-port`, không mô tả, không link live, không license, không topic. Trước khi đọc một dòng code nào, họ đã có ấn tượng "dự án cá nhân chưa hoàn thiện". Đây là điểm mất rẻ nhất và dễ sửa nhất trong báo cáo.

---

## 4. Phân tích chi tiết 5 trụ cột

### 4.1 Kiến trúc & Chất lượng code — 6.0/10

**Cấu trúc thư mục.** Có **bốn** codebase song song:

| Bề mặt | Kích thước | Vai trò |
|---|---|---|
| `index.html` (root, 2.025 dòng, 2,39 MB) | artefact **được deploy** | ORBITA island, module nhúng base64 |
| `source/` (103 file, 38.349 LOC TS/TSX) | nguồn lý thuyết | nhưng `npm run build` ở đây **ra artefact khác** (README:3 cấm deploy) |
| `assets/immersive/` (85 file, 6.634 LOC JS) | HX-9 cockpit, bản build 600 KB có importmap riêng 326 KB | iframe |
| `portfolio-lite/` (27 file, 2.763 LOC) | 2D, build ra `assets/immersive/lite/index.html` 1,29 MB | bản nhẹ |

Cộng thêm `source/public/quick/` (16 KB) là bề mặt thứ năm. Vấn đề không phải số lượng — vấn đề là **không ai có thể nói, từ tên file, cái gì đang chạy thật**. README dòng 1 mở đầu bằng "ORBITA — Final / Low First + Protected High", dòng 3 phải cảnh báo "Do **not** deploy an old Vite rebuild from `source/`", dòng 40 lại hướng dẫn `cd source && npm ci && npm run build`. Ba câu này mâu thuẫn nhau về mặt vận hành.

**Modularity.** Chia thư mục theo domain (`scene/`, `reality/`, `stage/`, `intro-hx9/`, `ui/`, `vng/`) là hợp lý và dễ mở rộng. Nhưng 4 file chiếm **5.979 dòng — 15,6% toàn bộ `source/src`**:

```
source/src/scene/Experience.tsx        1.631
source/src/stage/ShowSystem.tsx        1.471
source/src/scene/orbSpace.tsx          1.446
source/src/reality/RealityHost.tsx     1.431
```

`Experience.tsx` chứa **26 function** trong một file, gồm 6 gate khác nhau (`TabVisibilityRender`, `HiddenIslandScheduler`, `IslandShaderPreparation`, `IslandFirstPaintGate`, `IslandVisibleQualityGate`, `LandingGpuPreflight`) + toàn bộ HUD/panel button/spatial hint + một bộ **homography solver** (`:1481`). Đó là 5 trách nhiệm trong một module — vi phạm SRP ở mức không thể review.

**Clean code.** Điểm cộng lớn: comment giải thích **why**, không phải what. Ví dụ `Experience.tsx:1576-1582`:

```tsx
// Prepare at DPR 0.5 first, then render at the original visible DPR
// before READY. Once confirmed, demand mode releases hidden GPU time
// to HX-9, with no visible-resolution framebuffer jump on reveal.
```

Đây là comment của người đã debug thật. Ngược lại: 88 lần `as unknown as` trong `source/src` — con số cao, dù phần lớn là hợp lý (three.js + window globals). 14 lần `// eslint-disable-next-line react-hooks/exhaustive-deps` (`RealityHost:950`, `ApexShowcase:374`, `Cinema:579,772`, `Piano:266`, `Player:331`, `Products:84`, `RagnarokShowcase:243`, `RagnarokWeather:99`, `Robot:269`, `SocialDrops:116`, `Stage:287`, `common:25`, `LiveApp:41`) — mỗi lần là một deps array sai **có chủ ý**, và không có lint rule nào bắt được nếu có người thêm lần thứ 15.

**Type safety.** Tốt thật: `strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `tsc --noEmit` sạch. Chỉ **1** `any` thật (`portfolio-lite/src/lib/audio.ts:36`, `webkitAudioContext`, chấp nhận được) và 1 biến **tên** là `any` (`RealityHost.tsx:731`, gây nhiễu grep nhưng không phải type). Không có `@ts-ignore`/`@ts-expect-error`. Đây là điểm mạnh rõ rệt so với mặt bằng portfolio.

**Error handling.** Đây là lỗ hổng lớn nhất của trụ cột này:

```
grep -r "ErrorBoundary|componentDidCatch|getDerivedStateFromError" source/src portfolio-lite/src
→ 0 kết quả
```

Không có Error Boundary nào. Một exception trong bất kỳ component 3D nào (`RagnarokWeather`, `Robot`, `VNG` gallery) sẽ unmount **toàn bộ** React tree, và người dùng thấy màn hình trống — trong khi fallback tĩnh chỉ hiện khi boot script thêm class `orbita-boot-failed`, tức chỉ khi **module loading** lỗi, không phải khi **render** lỗi. Đây là lỗi kiến trúc: hệ thống có "fail-closed" cho GPU nhưng "fail-open to blank" cho React.

**State management.** Rất tốt: Zustand 5 store nhỏ, không có context lồng nhau, `rt` object cho per-frame data, `store.ts` 80 dòng là một trong những file gọn nhất repo. Không có data fetching layer (đúng — không cần).

**Không có gì trong số này là "bad code".** Vấn đề là **kiến trúc đóng gói**: 4 artefact + không lint + không boundary.

### 4.2 Hiệu năng — 6.5/10

**Những gì đã làm đúng (và hiếm):**

- Low là mặc định thật, không phụ thuộc localStorage: `source/src/store.ts:54-56`, chỉ `?hexForceHigh=1` mới vào High.
- DPR throttle cho hòn đảo **không nhìn thấy** trong lúc tàu còn che: `Experience.tsx:1584` `dpr={phase === 'intro' && !islandPrepared ? 0.5 : ...}`.
- `frameloop` chuyển `demand` → `always` đúng thời điểm (`:1583`), có `TabVisibilityRender` riêng.
- `antialias: false`, `stencil: false`, `powerPreference: 'high-performance'`, `shadows="percentage"` — cấu hình có ý thức.
- Shadow map hạ 2048 → 1024 chỉ ở rung cao của perf ladder.
- Model GLB nén trên dây 51,49 → **11,24 MiB**; audit tool đo được **entry 13,49 MiB**, deferred 242 MiB (`tools/island-load-audit.mjs`).
- Media nặng (166 MB phim) hoãn tới khi tới gần rạp.
- Font inline base64 → không FOUT, không request ngoài.

**Những gì kéo điểm xuống:**

| Vấn đề | Số đo | Ảnh hưởng |
|---|---|---|
| Payload nội dung sau 1,91 MB base64 | byte offset 462.690 → 2.373.201 | FCP/LCP bị đẩy về sau ~2,37 MB |
| CSS inline 460 KB (trong đó 407 KB font base64, 20 `@font-face`) | `head bytes: 2.373.826` | chặn render, không cache riêng |
| Không thể code-split | `vite-plugin-singlefile` (`vite.config.ts:10`) | toàn bộ island = 1 request, không lazy được |
| 78 MB ảnh sân khấu, max 5616×3744 | `stage-11.jpg` 10,43 MB | `prefetchShowMedia()` (`showState.ts:102-106`) tải **toàn bộ ảnh của 3 show** khi người chơi vào trong bán kính 55 (`ShowSystem.tsx:1467`) — và nó dùng `p.url` (tệp gốc), không dùng `p.texture` (bản `-panel.jpg` 1600 px). Đã có sẵn **27 bản thu nhỏ / 6,9 MB** nhưng code không đọc. Xem R9 |
| `dist-pages` 387 MB / 397 file | `du -sb` = 404.644.124 | cold storage nhiều, deploy chậm |
| 76 điểm `useFrame` trong `source/src` | grep | mỗi frame có 76 callback; chấp nhận được nhưng khó profile |
| 3 WebGL context đồng thời | island Canvas + HX9 iframe + probe 64×64 | đúng giới hạn nhưng bộ nhớ lớn (tài liệu ghi 937 MiB RSS headless) |
| Không có Service Worker / cache shell | 0 `sw.js` | mỗi lần vào lại tải lại 0,86 MiB HTML |

**Memory leaks.** Đây là phần được làm cẩn thận hơn mức trung bình: 100 `addEventListener` / 78 `removeEventListener`; 37 `setTimeout` / 25 `clearTimeout`; 25 `requestAnimationFrame` / 18 `cancelAnimationFrame`; 64 lần `.dispose()`. Tỉ lệ gần 1:1 là tín hiệu tốt, và tôi đã đọc 3 chỗ then chốt: `Sky.tsx:203-207` (visibility listener cleanup), `orbSpace.tsx:684-700` (texture `dispose()` khi `alive=false`), `Cinema.tsx:74-130` (AbortController cho media stream, cleanup cả `updateend`/`error`/`abort`). **Không tìm thấy leak rõ ràng.** Tài liệu cũng tự nói "một mẫu RSS không chứng minh leak" — đúng.

**Kết luận trụ cột:** kỹ thuật tối ưu runtime ở mức 8/10; kỹ thuật tối ưu **đường tới first paint** ở mức 4/10. Điểm 6.5 là trung bình có trọng số đó.

### 4.3 Bảo mật, Testing & DevOps — 5.0/10

**Bảo mật (7/10 cho bề mặt tấn công thực tế).**
Không có secret, không có backend, không có auth → bề mặt tấn công chỉ là XSS qua dữ liệu tĩnh và third-party. Kiểm tra cụ thể:

- `postMessage` **có** kiểm cả `event.origin` và `event.source`: `Overlay.tsx:114`. Target origin luôn là `location.origin` (`:86, :248, :287, :303`). Đúng.
- `innerHTML` duy nhất ở phía React là **xoá rỗng** (`ShowSystem.tsx:1047, 1117`) — an toàn.
- `innerHTML` có nội dung ở `assets/immersive/src/exhibition.js:1887, 1903, 1927` — nhưng **tất cả đều qua `esc()`** định nghĩa tại `:1725` (escape `& < > "`). Đây là dữ liệu của chính chủ, không phải input người dùng. Rủi ro: thấp. Vẫn nên thay bằng `textContent`/DOM API khi refactor.
- `dangerouslySetInnerHTML` = **0**. `eval`/`new Function` = **0**.
- Link ngoài: hầu hết `rel="noopener noreferrer"`; 3 chỗ trong `portfolio-lite` chỉ `rel="noreferrer"` (`Games.tsx:42`, `Outro.tsx:77`, `Video.tsx:145`) — hiện đại thì `noreferrer` ngụ ý `noopener`, nên **không phải lỗ hổng**, chỉ là không nhất quán.
- Thiếu: CSP, `Permissions-Policy`, `frame-ancestors`, `sandbox` trên iframe HX-9. Xem R5.

**Testing (6/10 về số lượng, 4/10 về độ tin cậy).** Đây là chỗ đáng nể và đáng lo cùng lúc. 48 test, tất cả chạy trong ~7 giây, không cần Chrome — cực kỳ thực dụng cho một dự án WebGL. Nhưng phương pháp là **static assertion trên chuỗi source**, nên test xanh không chứng minh hành vi. Ví dụ trong `tests/tab-visibility.mjs`:

```js
assert.match(sky, /if \(disposed \|\| document\.hidden\) return/)   // ← chỉ chứng minh chuỗi tồn tại
```

Nó bắt được lỗi thật (Sky thiếu guard trong artefact) **chỉ vì** ai đó đã viết thêm 4 dòng giải mã base64 ở `:12-25`. Nếu không có 4 dòng đó, repo đã ship một guard sai. Đó là bằng chứng rằng cơ chế hiện tại là "đúng nhờ kỷ luật", không phải "đúng nhờ kiến trúc test".

Không có test nào chạy được: `highGuard` threshold logic, `perfLadder` chuyển rung, `cinemaHomography` (giải hệ 8×8), `homography` của `Experience.tsx:1481`, hay `attachSplitFilm` (MediaSource fallback). Đó là những chỗ **có thể sai một cách âm thầm** và không test nào bắt được.

**DevOps (3/10).** 74 workflow, 72 không chạm `main`, 43 ghim vào một nhánh phụ, 58 dùng macOS runner. `verify-all.mjs` — công cụ đúng — không nằm trong CI. Thêm nữa: `scripts/build-pages.mjs` **không** kiểm tra module nhúng có mới hơn source hay không; nó chỉ kiểm `liteSourceHash` và hash texture. Người mới sửa `source/src/scene/Stage.tsx` rồi chạy `build-pages` sẽ deploy code cũ, và không có gì báo. (Bù lại, `verify-all` có chạy 3 bước sync trước — nhưng chỉ nếu người đó dùng `verify-all`.)

**Dependencies (8/10).** Tất cả đều hiện đại và không có CVE: React 19.2.6, three 0.187, R3F 9.8.2, drei 10.7.9, zustand 5.1, Vite 7.3.2, TS 5.9.3, Tailwind 4.1.17. Không pin lỏng nguy hiểm (dùng `^` cho lib ổn định, pin chính xác cho react/vite). `npm audit` = 0. Nhưng: `source/package.json` vẫn tên `"react-vite-tailwind"`, version `"0.0.0"` — và `source/immersive/package.json` cũng vậy. Đây là template chưa được đổi tên, một chi tiết nhỏ nhưng lộ.

### 4.4 UI/UX, Accessibility & SEO — 6.0 / 10

**Usability.** Art direction thực sự tốt: buồng lái HX-9 → warp → hòn đảo, có ngôn ngữ shader riêng, typography Việt có dấu được xử lý (Chakra Petch + Be Vietnam Pro + JetBrains Mono). Đây là thứ tạo "wow" ngay giây đầu, khi nó tải xong.

Vấn đề usability lớn nhất **không phải** giao diện, mà là **thời gian tới giao diện**: người xem nhìn 0,86–2,37 MB tải trước khi thấy bất kỳ UI nào. Sau đó là: điều khiển pointer-lock FPS-style (khó discover với người không chơi game), chữ HX-9 nhỏ ở góc nhìn tổng thể (chính báo cáo của bạn đã ghi: *"chữ mô tả trên các màn chiếm một phần rất nhỏ của viewport"*), và ẩn dụ "buồng lái" phải học trước khi đọc được thành tựu. Với recruiter 30 giây, đây là rào cản thật.

**Edge cases.** Đây là phần mạnh bất ngờ:

- JS tắt → fallback 324 từ hiện (`noscript` ở `index.html:2015`).
- WebGL lỗi → `orbita-boot-failed` → fallback + note kỹ thuật thu gọn.
- CDN bị chặn → `vendor/` local trước, CDN chỉ là fallback có watchdog (`12 s` mỗi host, `30 s` host cuối).
- Tab ẩn → `TabVisibilityRender` + guard Sky + guard trong `SpaceScene.js`.
- Màn hình nhỏ → `@media (width >= 40rem)` ×10, `@media(max-width:600px)` cho quick-entry; lite có breakpoint riêng, không tràn ngang ở 390 px (theo tài liệu audit).
- Reduced motion → `portfolio-lite/src/index.css:83,96,105,139,201` và `lib/scroll.ts:8` — đầy đủ. Ở bản 3D chỉ có một rule cho handoff flash (`Overlay.tsx:853`) — nhưng 3D vốn là "always motion", có thể chấp nhận.
- Mạng chậm → **không có skeleton**, chỉ có loading overlay; và overlay đó nằm sau 2,37 MB.

**Accessibility.** Có chiều sâu ở component, yếu ở shell:

- Shell: 2 aria / 0 role / 1 tabindex (xem R4).
- Island: 15 aria, có `role="status"` + `aria-live` cho toast và now-playing; PanelView đóng được bằng Esc/E và có `aria-label` cho từng nút; TouchControls có label ("Nhảy", "Mở hồ sơ…").
- 2D lite: 33 aria. 64 nút sequencer **đã được đặt tên** (`portfolio-lite/src/components/Music.tsx:149`: `` aria-label={`Phát từ đoạn ${index + 1} trên 64 …`} ``, kèm `tabIndex` roving và `onKeyDown` seek). Đây là fix đúng cho P0 axe `button-name: 64 nút critical` trong báo cáo cũ.
- Không có test axe tự động trong pipeline → regression a11y không bị chặn.
- Contrast: `docs/PRE_FINAL_CHECKLIST.md` ghi lại việc nâng 0,42 → 0,60 cho link, 0,45 → 0,58 cho nhãn — có đo, tốt.

**SEO & Social.** Meta/OG/Twitter/canonical đầy đủ và trỏ domain thật (`https://menniverse.pages.dev/`), `og-card.png` 1200×630 thật. Nhưng:

- **Không có `robots.txt`**, **không có `sitemap.xml`**, **không có `404.html`** (kiểm trực tiếp `dist-pages/`) → Cloudflare Pages trả về trang mặc định, và Google phải đoán.
- `favicon.svg` và `og-card.png` **không tồn tại ở repo root** — chúng chỉ có ở `source/public/`, được `build-pages` copy sang `dist-pages/`. Nhưng `index.html:47` dùng đường dẫn tương đối `favicon.svg`. README dòng 10 hướng dẫn "chạy qua HTTP server tĩnh (ví dụ `npx serve .`)" — làm đúng như vậy sẽ thấy **404 favicon và 404 og:image**. Người chấm mở repo, serve root, thấy icon vỡ.
- Không có JSON-LD `Person` — với portfolio cá nhân đây là structured data rẻ nhất và hiệu quả nhất (Google hiểu tên/nghề/liên hệ).
- `assets/immersive/lite/index.html` (1,29 MB) **không có một thẻ `og:` nào** → share link 2D lên chat không có preview.
- `source/index.html` để `lang="en"` nhưng nội dung `<title>`/description tiếng Việt (chỉ dev, nhưng vẫn lệch).
- Không có `<link rel="preload">` nào trong 2,39 MB HTML.

### 4.5 Góc nhìn nhà tuyển dụng — 6.0/10

**Tỷ lệ Wow / Over-engineering.** Wow là thật: shader bầu trời FBM bake vào cubemap một lần, vành hành tinh có mutual shadow, buồng lái GLB 51 MiB được nén lossless xuống 11 MiB rồi giải nén bằng `DecompressionStream`, high-guard tạo framebuffer MSAA 64×64 để **chứng minh** GPU đủ khả năng. Chưa tới 1% portfolio frontend có mức này. Đây là bằng chứng của **graphics/systems engineer**, không phải "làm web đẹp".

Over-engineering cũng là thật, nhưng ở chỗ khác: **74 workflow YAML** để đo hitch trên macOS cho một trang tĩnh; **66 script `.mjs`** (6.759 dòng) để sync 87 module vào một file HTML bằng base64; **hash baseline đóng băng** 70 module (`tests/integration-original-modules.json`) khiến mọi thay đổi có chủ ý phải chạy `refresh-original-module-baseline.mjs`; **5 bề mặt** cho cùng một CV. Đây là dấu hiệu của một người rất giỏi **kiểm soát**, nhưng chưa quyết định **cắt**.

Một cách nhìn khác: nếu đây là repo của một team 5 người trong 8 tháng, kiến trúc này hợp lý. Với một portfolio cá nhân, nó nói "tôi thích kiểm soát hơn thích giao hàng".

**Storytelling.** Code nói: **senior**. Không phải vì dùng three.js (ai cũng dùng), mà vì: guard fail-closed có thử nghiệm phần cứng; perf ladder đo và tự rollback; audit tool tính byte trên dây; test VM cho boot; tài liệu tự bác bỏ chính mình. Đó là tư duy của người từng chịu trách nhiệm production.

Nhưng sản phẩm nói: **"portfolio của một người làm sự kiện có biết code"**. Vì trang mở đầu bằng "Game Design · Sản xuất sự kiện", meta description nói về TikTok 1,1M view, và kỹ năng kỹ thuật chỉ hiện ra nếu người xem kiên nhẫn 30+ giây và biết bấm chuột. Nếu bạn đang ứng tuyển **Creative Technologist / Frontend 3D / Game Tools**, portfolio này đang bán sai nghề cho chính nó.

**Điểm mù — Tech Lead 5 phút sẽ thấy gì:**

| Phút | Họ làm gì | Họ thấy gì |
|---|---|---|
| 0:00 | Mở repo GitHub | Description trống, không homepage, không license, 650 MB, 74 workflow. **Ấn tượng đầu: bừa.** |
| 0:30 | Đọc README | Tiêu đề "ORBITA — Final / Low First + Protected High". Không có screenshot, không có link live, không có "đây là gì". **Không trả lời được "portfolio của ai, làm gì".** |
| 1:30 | Mở link | 2,37 MB trước first paint; nếu mạng tốt 2-3 s, thấy tàu HX-9 → wow. Nếu mạng chậm, họ rời đi. |
| 2:30 | Bấm "MỞ NHANH BẢN 2D" | Lite 1,29 MB → 2D đẹp nhưng vai trò mờ (`hero-role`: "Sen Việt · Nhân sự theo dự án"). |
| 3:30 | Quay lại tab Actions | 74 workflow, 43 ghim vào `fix/hex-hitch-no-visual-loss` (không tồn tại). **Kết luận: CI giả.** |
| 4:30 | Grep `verify-all` | Có script tốt — và nó **đỏ** vì lỗi ngày tháng. **Kết luận: gate không dùng được.** |
| 5:00 | Đóng tab | Ký ức: "có một người làm WebGL rất khá, nhưng repo này là bãi thử, không phải sản phẩm." |

**Bắt bẻ đầu tiên (theo xác suất):** (1) "Tại sao `index.html` 2,4 MB nằm trong git?" (2) "Tại sao CI của bạn không chạy trên `main`?" (3) "Số dự án là 19 hay 20?" — cả ba đều đúng và đều sửa được trong một ngày.

---

## 5. Kế hoạch hành động

### 5.1 Quick Wins — mỗi việc ≤ 2 giờ, tổng ~1 ngày, ước tính +1.5 đến +2.0 điểm

| # | Việc | File / lệnh | Thời gian | Điểm tăng |
|---|---|---|---|---|
| Q1 | **Sửa cổng đỏ:** bỏ `generatedAt` khỏi so sánh `--check` (hoặc đọc `SOURCE_DATE_EPOCH`) | `scripts/export-cockpit-copy.mjs:14,28` | 20' | DevOps +0.5 |
| Q2 | **Điền GitHub metadata:** description ("Portfolio tương tác 3D — WebGL, React, Three.js"), homepage = link live, topics (`threejs`,`webgl`,`react`,`portfolio`), license | Settings / `gh repo edit` | 5' | Recruiter +0.5 |
| Q3 | **Đưa `robots.txt`, `sitemap.xml`, `404.html` vào build** | `scripts/build-pages.mjs` (thêm 15 dòng) | 45' | SEO +0.5 |
| Q4 | **Copy `favicon.svg` + `og-card.png` ra repo root** (hoặc đổi link sang đường dẫn có thật) để `npx serve .` không 404 | root / `index.html:47,54` | 10' | SEO +0.2 |
| Q5 | **Nối `/quick/` vào đường chính:** thêm link "Hồ sơ dạng văn bản" vào fallback, quick-entry, và README | `index.html:1752`, `portfolio-lite/src/components/Outro.tsx` | 30' | Recruiter +0.5 |
| Q6 | **Sửa 19 → 20 dự án** ở **hai** chỗ (derive từ `cockpit_content.json` thay vì hard-code, để không lệch lần nữa) | `source/src/content.ts:46` và `:69` | 15' | Trust +0.3 |
| Q7 | **Thống nhất 1 câu định vị** dùng cho meta description + fallback + cockpit + quick | `index.html:42`, `content.ts:37`, `cockpit_content.json` | 45' | Recruiter +0.3 |
| Q8 | **Dời block `orbita-embedded-map` xuống cuối `<body>`** trong builder | `scripts/sync-space-first-standalone.mjs` / builder | 60' | Perf +0.8 |
| Q9 | **Thêm ESLint flat config + Prettier** (react-hooks, jsx-a11y), chạy trên `source/src`, `portfolio-lite/src` | `eslint.config.js` mới | 60' | Code +0.5 |
| Q10 | **Thêm Error Boundary** bọc `<Experience/>` + `<RealityHud/>`, fallback = mở hồ sơ tĩnh | `source/src/App.tsx` | 45' | Code +0.5, UX +0.5 |
| Q11 | **Đổi 3 chỗ `rel="noreferrer"` thành `noopener noreferrer`**; thêm `Permissions-Policy` + CSP report-only vào `_headers` | `Games.tsx:42`, `Outro.tsx:77`, `Video.tsx:145`, `build-pages.mjs:122` | 40' | Sec +0.4 |
| Q12 | **Đổi `name`/`version` trong 3 `package.json`** khỏi template | `source/`, `source/immersive/`, `portfolio-lite/` | 10' | Polish |
| Q13 | **README mới 40 dòng:** 3 câu "đây là gì", link live, 2 screenshot, 3 lệnh chạy, 1 lệnh verify, sơ đồ 5 bề mặt | `README.md` | 60' | Recruiter +1.0 |
| Q14 | **Gộp 74 workflow → 1 `ci.yml`** chạy `verify-all` trên `push`+`pull_request` vào `main`; chuyển phần còn lại vào `lab/workflows/` (không nối Actions) | `.github/workflows/` | 60' | DevOps +1.0 |
| Q15 | **Dùng `p.texture ?? p.url`** ở 4 chỗ đang tải ảnh gốc (70 MB → 6,9 MB trên đường tới sân khấu) | `showState.ts:105`, `ShowSystem.tsx:640,909`, `Stage.tsx:450` | 10' | Perf +0.5 |

**Thứ tự thực hiện nếu chỉ có 4 giờ:** Q2 → Q1 → Q14 → Q13. Bốn việc này đổi ấn tượng 5-phút nhiều nhất.

### 5.2 Deep Refactoring — để đạt chuẩn "production-grade", 1-2 tuần

**D1. Một nguồn sự thật duy nhất cho artefact (2-3 ngày).**
Hiện `index.html` là artefact sinh ra nhưng được commit tay. Đề xuất: đổi sang build sinh **`index.html` + `modules.<hash>.js`** (base64 tách khỏi HTML, cache immutable 1 năm). Lợi ích kép:
- first paint còn ~0,5 MB (giải luôn Q8);
- lần quay lại chỉ tải lại `index.html` ~50 KB (`no-cache`) thay vì 0,86 MiB;
- hết lớp lỗi "source mới, artefact cũ" vì builder tính hash từ source và từ chối deploy nếu lệch.
Đánh dấu file sinh bằng banner `/* GENERATED — do not edit */` và thêm check `git diff --exit-code` trong CI.

**D2. Pipeline media (1-2 ngày).**
- 28 ảnh sân khấu: sinh 3 kích thước (640/1600/2400) WebP + AVIF, dùng `srcset`; mục tiêu 78 MB → ~6 MB.
- 166 MB phim: mã hoá lại H.264 baseline 1080p CRF 26 + HLS hoặc ít nhất `preload="none"` + poster; mục tiêu deferred ≤ 40 MB.
- `dist-pages` mục tiêu < 80 MB.

**D3. Chia nhỏ 4 file lớn (3-4 ngày).**
`Experience.tsx` → `gates/`, `hud/`, `hex/`, `lib/homography.ts`. `ShowSystem.tsx` → `show/player.ts`, `show/media.ts`, `show/panels.ts`. `orbSpace.tsx` → `orbSpace/scene.tsx` + `orbSpace/uniforms.ts`. `RealityHost.tsx` → `reality/host/camera.ts`, `lighting.ts`, `progress.ts`. Mục tiêu: không file nào > 500 dòng, và `Exhibits` dùng scene registry thay vì import cứng 12 component.

**D4. Test thật (3-4 ngày).**
- Thêm Vitest cho logic thuần: `highGuard` (mock fps samples), `perfLadder` (state machine, futile, rollback), `cinemaHomography` (giải 8×8 so với ma trận kỳ vọng), `homography`, `attachSplitFilm` (mock MediaSource).
- Thêm Playwright e2e **chạy trong CI** trên `dist-pages`: boot → fallback → click quick → island xuất hiện trong ≤ 15 s ở 10 Mbps throttle → axe-core pass trên fallback + lite.
- Coverage threshold 60% cho phần logic (không tính shader/scene).
- Chuyển dần 31 test regex-on-source sang test hành vi; giữ lại dạng "contract" chỉ cho artefact hash.

**D5. Accessibility ở shell (1 ngày).**
`<main>` cho fallback, skip-link, `aria-label` cho loading region, focus trap trong PanelView, `role="application"` có kiểm soát cho canvas + hướng dẫn bàn phím hiển thị được. Mục tiêu: axe 0 critical trên `dist-pages` cả 3 trạng thái (fallback, loading, island).

**D6. Bảo mật tài liệu hoá (1 ngày).**
CSP với `'unsafe-inline'` là bắt buộc vì boot script inline + importmap inline → hoặc chấp nhận `'unsafe-inline'` + `script-src-elem` hẹp, hoặc băm (hash) các inline script trong build (khả thi: builder đã biết chính xác nội dung). Thêm `sandbox="allow-scripts allow-same-origin"` cho iframe HX-9 (kiểm lại postMessage), `Permissions-Policy: geolocation=(), microphone=(), camera=()`.

**D7. Định vị lại sản phẩm (0.5 ngày, nhưng là quyết định).**
Chọn **một** nghề mục tiêu và để 3 case chứng minh nó ngay trên màn đầu. Nếu mục tiêu là Creative Technologist: mở bằng "Tôi dựng trải nghiệm 3D trên web" thay vì "Game Design · Sản xuất sự kiện"; đưa HX-9 + perf ladder + high guard thành case study kỹ thuật có số đo, và thu 2D lite thành "bản đọc nhanh" phụ. Nếu mục tiêu là Event/Content: 3D phải xuống làm phần khám phá, `/quick/` phải lên làm trang chính. Hiện tại bạn đang **bán cả hai cùng lúc, và cả hai đều bị chậm**.

---

## 6. Kết luận thẳng

**Điểm mạnh không phải là giao diện đẹp.** Điểm mạnh là bạn đã viết những thứ mà người viết portfolio thường bỏ qua: từ chối GPU bằng thử nghiệm thật, đo perf rồi rollback, tính byte trên dây, test boot bằng VM, và tự viết báo cáo bác bỏ chính sản phẩm của mình. Đó là dấu hiệu của một kỹ sư **có thể tin được trong production**, và nó đáng giá hơn 10 hiệu ứng đẹp.

**Điểm yếu không phải là code.** Là **đóng gói**: 4 codebase không rõ cái nào là thật, 74 workflow chết, cổng kiểm định đỏ vì lỗi ngày tháng, repo không mô tả không link không license, và trang hồ sơ tốt nhất nằm ngoài đường vào.

Nếu bạn chỉ làm **4 việc trong 4 giờ** — điền metadata GitHub, sửa `generatedAt`, gộp CI về 1 workflow chạy `verify-all`, viết lại README 40 dòng — thì điểm "nhà tuyển dụng" từ 6.0 lên khoảng **7.5**, và 5 phút đầu tiên đổi từ "repo bãi thử" thành "kỹ sư senior có kỷ luật". Không dòng shader nào cần sửa để đạt điều đó.

Còn lại: tách module khỏi HTML để first paint thật sự nhanh (D1), pipeline ảnh/phim (D2), và test hành vi thay vì test chuỗi (D4). Ba việc đó đưa hệ thống lên **8.5** — mức "production-grade có thể trình bày trong phỏng vấn senior".

---

## 7. Người đọc thấy gì (góc nhìn người mở link, không phải người đọc code)

Phần trên là báo cáo kỹ thuật. Phần này là thứ quyết định: một người tuyển dụng, một founder, hay một người bạn gửi link cho — họ mở link và trong 5 phút họ **hiểu gì, tin gì, và bị chặn ở đâu**. Mọi con số dưới đây đo trên 4 bề mặt thật: root ORBITA (`content.ts`), buồng lái HX-9 (`cockpit_content.json`), bản 2D (`portfolio-lite` → `assets/immersive/lite/`), và `/quick/`.

### 7.1 Nội dung thì tốt. Đường tới nội dung thì không.

Câu này là toàn bộ kết luận. Đọc nội dung thật trong `cockpit_content.json`:

- **20/20 dự án có tóm tắt riêng** (12–45 từ, trung vị 26), viết cụ thể, không sáo rỗng. Ví dụ Que Quá Quao: *"Kênh TikTok 2026, một người giữ trọn vòng: chọn đề, viết kịch bản, dựng, lồng tiếng, đăng bài, giữ nhịp ra video. Không có ê-kíp phía sau."* Đây là câu mà recruiter đọc xong biết ngay người này làm được gì.
- **Mỗi dự án có `role` + 1,9 `contributions` trung bình** — tách bạch "tôi làm gì" khỏi "dự án làm gì". Đây là thứ 90% portfolio thiếu.
- **`/quick/` có caveat nguồn trung thực**: *"Bài báo cung cấp bối cảnh chương trình; phần tham gia do chủ portfolio cung cấp."* Không nhận vơ.
- **10/20 dự án có `outcome` đo được**: 1,1 triệu view / 4.000 follower; Top 26 cuộc thi; 7 chặng học hoàn thiện; 500 suất × 2 triệu trao trong chương trình thiện nguyện.

Nhưng để **đọc được** 20 tóm tắt đó, người đọc phải đi qua một trong bốn cửa — và cả bốn đều có vấn đề về đường vào:

| Cửa | Nội dung đọc được | Cái giá để tới đó |
|---|---|---|
| **Root ORBITA** (link chính) | 544 từ trong 13 panel đảo | 16,5 s cinematic **không có nút skip** + 13,49 MB đảo + 11,3 s @10 Mbps ⇒ **≈27,8 s** trước nội dung đầu tiên |
| **Buồng lái HX-9** | 3.512 từ, 20 dự án đầy đủ | nằm **sau** 16,5 s đó, chữ vẽ trên canvas 1024×758 với cỡ 10,5–23,5 px, không phải DOM |
| **Bản 2D** (`MỞ NHANH BẢN 2D` — pill duy nhất trên root) | trải nghiệm canvas, **0 chữ DOM** | 1,29 MB HTML, JS tắt là trắng |
| **`/quick/`** (tốt nhất cho người đọc) | 465 từ, 7 dự án, role + caveat + email | **0 inbound link.** Không có đường nào từ trang chủ tới đây |

**Đây là nghịch lý trung tâm của portfolio này:** nội dung đạt mức 8/10, còn đường tới nội dung đạt 3/10 — và vì người đọc không bao giờ tách được hai thứ đó, họ sẽ chấm cả hai bằng con số thấp hơn.

### 7.2 16,5 giây đầu: người đọc thấy gì?

Đoạn này quan trọng vì nó là **toàn bộ** ấn tượng đầu tiên, và nó không có một chữ nào về Khánh.

| Thời điểm | Chuyện gì xảy ra | Người đọc thấy |
|---|---|---|
| 0,0 s | Bắt đầu tải 2,37 MB HTML | Loader **không hiện** (`#orbita-loading:not(.is-error){display:none!important}`, `index.html:38`). Màn hình đen + **một viên pill** góc trái: *"MỞ NHANH BẢN 2D ↗"* (`index.html:1752`). Ngoài ra chỉ có một dòng `#orbita-status` *"Đang tải không gian 3D…"* nằm trong khối đã bị ẩn đó — và nội dung của nó vẫn nói *"Trang cần tải thư viện 3D từ CDN."*, trong khi từ lâu mọi thứ đã vendor-local |
| 0,7 s | Seat bắt đầu lắp (`ASSEMBLY_CUES[0].start = .7`) | buồng lái đang dựng, không chữ |
| 8,6–14,5 s | Camera dock | vẫn không chữ về Khánh |
| 12,0 s | Màn hình bật sáng (`POWER_START = 12`, +0,65 s/màn) | chữ hệ thống, chưa phải hồ sơ |
| 16,5 s | `CINEMATIC_END` | hết intro. **Không có nút skip. Không rút ngắn theo `prefers-reduced-motion`. Không nhớ lần xem trước** (repo không dùng `localStorage`/`sessionStorage`) |
| → bấm / `J` | Tải đảo: **13,49 MB**, 11,3 s @10 Mbps | mới thấy nội dung |

Chữ DOM duy nhất tồn tại trong 16,5 s đó là viên pill 2D và một dòng `#orbita-status` **đã bị CSS ẩn**. Toàn bộ phần "LÊ QUỐC KHÁNH" nằm trong `#orbita-fallback` — `display:none` cho tới khi 3D lỗi.

Nói cách khác: **một người mở link trên 4G, trong 27,8 giây đầu, không đọc được một câu nào về người này.** Nếu họ đóng tab ở giây thứ 10 — và phần lớn sẽ đóng — thì portfolio này, về mặt thông tin, chưa từng tồn tại với họ.

### 7.3 Sau khi vào được, người đọc gặp bốn mâu thuẫn (và một chỗ làm đúng)

**a) Đảo 3D: 544 từ, và 30/35 mục không có mô tả.**
Panel đảo in `{item.name} · {item.meta} · {item.desc}` (`Overlay.tsx:669`), nhưng **85% item có `desc:''`**. Người đọc bấm vào một điểm dừng và nhận được:

> `APEX CHAOS · BẢN CHƠI CÔNG KHAI`
> `EventFlow · ĐANG PHÁT TRIỂN LẠI`
> `Mùa Hạ Thứ 18 · BẢN THU · UEH`

Tên và nhãn, không có câu nào giải thích. Đây là **đúng loại thông tin mà một dòng `desc` 12 từ sẽ cứu được** — và 30 dòng đó đã có sẵn trong `cockpit_content.json`, chỉ là không được nối vào.

Thư viện biểu diễn còn trống hơn: **28/28 ảnh có `caption: ''`**, trong khi `captionCanvas()` vẫn vẽ khung caption + credit. Người đọc thấy 28 khung ảnh sân khấu có gạch màu và chữ *"Tư liệu biểu diễn"*, không có tên chương trình, năm, hay vai trò.

**b) Bốn bề mặt, năm con số khác nhau cho cùng một câu hỏi.**

| Nơi người đọc thấy | Câu |
|---|---|
| Bản đồ đảo (`content.ts:46`) | *"19 dự án · bản đồ đảo"* |
| Panel hồ sơ (`content.ts:69`) | *"Dự án tiêu biểu: 19"* |
| Fallback no-JS (`index.html`) | *"19 — Dự án tiêu biểu"* |
| Màn hình home của cockpit | 6 dự án (`home_order.length = 6`) |
| Thư viện cockpit | 20 works |
| `docs/HX9_RECRUITER_SCREENS.md` | *"All 19 works"* |
| Bản 2D | `01 / 08` … `08 / 08` |
| `/quick/` | 7 dự án nêu tên (4 case + 3 more) |

Không con số nào *sai* theo nghĩa dữ liệu — 6 là "6 tiêu biểu", 8 là "8 trong bản 2D", 19 là số cũ chưa cập nhật khi lên 20, 7 là số `/quick/` chọn kể. Nhưng người đọc không biết những quy ước đó. Họ chỉ thấy người này không nhất quán về chính công việc của mình — và đó là một tín hiệu tin cậy bị mất, rẻ hơn nhiều để sửa so với bất kỳ dòng shader nào.

**c) Hướng dẫn chỉ đường nằm sau cánh cửa nó chỉ.**
Màn hình đảo in dòng trạng thái *"Nhấn J để chuẩn bị hòn đảo"* (`Overlay.tsx:235`). Nhưng `J` chỉ có tác dụng khi focus đang ở tài liệu cha và **`spacePainted.current` đã true** (`Overlay.tsx:297-304`). Mục lục đảo (`IslandIndex`, `Overlay.tsx:514`) mặc định `indexOpen = false` và chỉ mở bằng phím `M` hoặc nút **MỤC LỤC** — mà nút đó chỉ render khi `active` (`Overlay.tsx:569`: `!panel && !paused && !focus && visit === 'out'`), tức là đã vào đảo và đang ở chế độ bay. Trên mobile có nút MỤC LỤC (vì `active` chỉ phụ thuộc `visit`), nhưng phím `M` thì không có.

Comment trong chính code thừa nhận điều này (`Overlay.tsx:508`): *"The keys were only ever printed inside the pause screen, which a first-time visitor reaches by pressing a key he does not know about yet."* Tác giả đã thấy vấn đề và sửa một nửa — dòng gợi ý tự mở 14 s — nhưng mục lục vẫn khoá sau một phím mà người mới không có lý do gì để đoán.

**d) Bản 2D là một cái bẫy im lặng.**
Viên pill duy nhất trên root — thứ duy nhất bấm được trong 16,5 s — dẫn tới `assets/immersive/lite/index.html`. Đo bản deploy thật:

- **1.287.215 B** (771.541 B gzip) — gần bằng nửa root
- **0 thẻ `<h1>`, 0 `<section>`, 0 text DOM** trong HTML tĩnh. Toàn bộ nội dung được tạo bằng JS: 4 lần `createElement('canvas')`, 8 lần `getContext('2d')`, **0 WebGL**. JS tắt ⇒ **trang trắng**.
- **0 link quay lại root** (`href="../"` = 0). Người đọc vào đây là ngõ cụt một chiều.

Trong khi đó `portfolio-lite/src/` — nguồn React có 2.763 LOC, có `<h1>`, có `SelectedWork.tsx` với toggle `VAI TRÒ`/`ĐIỂM ĐÁNG CHÚ Ý` — **không phải thứ được deploy**. `source-hash.json` khớp (đã kiểm: `60cda430…` = `60cda430…`), nên đây không phải build cũ; đây là **hai sản phẩm khác nhau đội cùng một cái tên "bản 2D"**. Người đọc không phân biệt được, và bản họ nhận được là bản không đọc được bằng screen reader, không index được, không copy chữ được.

**e) Một chỗ duy nhất làm đúng, và nó ở đúng chỗ khó nhất.**
Khi 3D **lỗi** (không phải chậm), `fail()` thêm `orbita-boot-failed` và người đọc nhận được `#orbita-fallback`: 324 từ, `<h1>LÊ QUỐC KHÁNH</h1>`, vai trò, email + điện thoại dạng link `mailto:`/`tel:`, 3 chỉ số, lưới card dự án, kèm dòng *"Không dựng được không gian 3D. Nội dung ở trên vẫn đầy đủ."* và 2 nút **Thử lại** / **Sao chép lỗi** hoạt động thật (`index.html:2021-2022`, `:1939-1945`).

Đây là toàn bộ nội dung hồ sơ — và nó chỉ hiện khi 3D **hỏng**. Một người có GPU yếu, mạng chậm, hoặc chỉ là không kiên nhẫn **không** nhận được nó; họ nhận 16,5 s cinematic rỗng.

(Cùng chỗ này có một UI chết: `#orbita-errbox` với 2 nút *"Thử nguồn thư viện khác"* / *"Sao chép lỗi"* (`index.html:1820`, `:1934`) nằm trong `#orbita-loading`, mà `#orbita-loading` **luôn** `display:none` vì không đoạn code nào thêm class `.is-error` — `grep "add('is-error')"` trên toàn repo = 0. `tests/standalone-boot.mjs:188` thậm chí còn *assert* rằng `.is-error` là `false`, tức test đang khoá hành vi này lại. Hai nút đó không bao giờ hiện với bất kỳ ai.)

**Kết luận của §7.3:** mọi mảnh đều tốt — nội dung, fallback, `/quick/`, 3D. Chỉ là chúng chưa được nối theo thứ tự mà một người đọc cần.

### 7.4 Bề mặt tốt nhất cho người đọc lại là bề mặt bị bỏ quên

`/quick/` là thứ gần nhất với một portfolio tuyển dụng đúng nghĩa:

- **13.774 B** (5.025 B gzip) — bằng **0,56%** root
- **0 byte JavaScript.** Chạy khi JS tắt, khi mạng 2G, khi trình duyệt cũ
- H1 thật: *"Ý TƯỞNG THÀNH TRẢI NGHIỆM."*; eyebrow: *"Game Design · Sản xuất sự kiện"*
- Portrait + *"Đã tốt nghiệp UEH · Nhân sự theo dự án tại Sen Việt"* + TP.HCM
- 4 case đầy đủ theo cấu trúc **"Phần tham gia:"** (role tách khỏi project) + 3 dự án bổ sung
- Mỗi case có link nguồn ngoài (bài báo, itch.io, kênh) + caveat nguồn trung thực
- Email + số điện thoại **dạng text**, không phải nút canvas

Một recruiter đọc `/quick/` mất **~140 giây** và biết: người này làm gì, ở đâu, đã làm dự án gì, phần nào là của họ, và liên hệ thế nào. Đó là toàn bộ mục tiêu của một portfolio.

Và nó **không có một inbound link nào** — không từ root, không từ lite, không từ README, không từ `sitemap.xml` (không tồn tại). Chỉ `docs/PORTFOLIO_UPGRADE_VERIFICATION.md:7` nhắc tới nó, bằng tiếng Anh, cho người đọc code.

### 7.5 Điều người đọc *không* tìm thấy, dù nó có tồn tại

| Họ muốn | Nó ở đâu | Vì sao họ không thấy |
|---|---|---|
| Câu giới thiệu 1 dòng | `person.lead`: *"Mang ý tưởng từ nháp đến với trải nghiệm thực tế."* | chỉ vẽ trên canvas màn 2 của cockpit, sau 16,5 s |
| Email | 3 nơi: fallback (chỉ khi 3D lỗi), `/quick/` (0 inbound link), lite Outro (canvas) | `cockpit_content.json` có `phone` nhưng **không có `email`**; trên root chỉ có trong panel `beacon` của đảo, sau 27,8 s |
| CV / PDF | — | **không tồn tại trong repo** (đã `find` toàn bộ) |
| Dự án thật để bấm | 20 link trong `cockpit_content.json` | nằm trên canvas + trong `innerHTML` mirror, phải rê chuột đúng màn |
| Câu "tôi đã làm gì" | 1,9 contributions/dự án | chỉ trong cockpit panel chi tiết, không ở đảo |
| Bản tiếng Anh | `en` cho từng field | chỉ có nút `lang` **vẽ trên canvas** cockpit; không có URL `/en`, không có `hreflang` |

### 7.6 Nếu chỉ được sửa 4 thứ — theo thứ tự người đọc cảm nhận

1. **Cho `/quick/` một inbound link, và cho nó thành đường mặc định thứ hai.** Đặt ngay cạnh pill 2D: *"Đọc bản chữ (140 giây)"* → `/quick/`. Không cần code gì mới; trang đã có, đã deploy (`dist-pages/quick/index.html`, 13.774 B), chỉ thiếu cửa. Đây là thay đổi **1 dòng HTML**, và nó biến "27,8 giây rồi có thể không có gì" thành "140 giây và chắc chắn có tất cả".

2. **Cho cinematic một đường thoát.** Một nút `BỎ QUA` hiện từ giây 1, và tôn trọng `prefers-reduced-motion` bằng cách nhảy thẳng tới `CINEMATIC_END`. Tác động: giây thứ 1 thay vì giây 16,5 — và không phá gì vì `introCompleted` vốn đã được gate bằng `parts.size === 6` (`SpaceScene.js:1025`).

3. **Đồng bộ con số về một nguồn.** `19` ở `content.ts:46` và `:69` → lấy từ `cockpit_content.json` (20) hoặc bỏ hẳn con số. Cùng lúc: thêm `caption` cho 28 ảnh sân khấu và `desc` cho 30 item — dữ liệu đã có, chỉ là chưa nối.

4. **Nói rõ bản 2D nào là bản 2D.** Đổi nhãn pill thành *"Bản chữ nhanh ↗"* → `/quick/`, và đổi nhãn bản canvas thành *"Bản tương tác 2D"*. Hoặc tốt hơn: deploy `portfolio-lite` (React, có DOM) thay cho bản canvas — nhưng đó là việc lớn hơn, và `/quick/` đã làm tốt hơn việc đó rồi.

Ba việc đầu là **dưới 1 giờ**. Việc thứ tư là một quyết định sản phẩm, không phải một bản vá.

### 7.6b Đã sửa (2026-11-29)

Bốn việc dưới đây đã vào nhánh `arena/0b6d3431-kh-nh-port` và qua `verify-all` (49 test, `built:true`). Ghi lại đây để báo cáo không mô tả một trạng thái đã cũ.

| Việc | Trước | Sau |
|---|---|---|
| `/quick/` có cửa vào | 0 inbound link | Nút **ĐỌC BẢN CHỮ · ~2 phút · không cần 3D** cạnh pill 2D (`index.html`) |
| Cinematic có lối thoát | 16,5 s, không skip | Nút **BỎ QUA ĐOẠN MỞ ĐẦU** + `ORBITA_SPACE_SKIP`; reduced-motion khởi động 6× |
| Con số dự án | `19` ở 2 chỗ trên đảo + fallback | Bỏ hẳn số dự án; panel hồ sơ đổi sang **6 lĩnh vực** (có test canh theo `sections.length`) |
| "Mạng nhện" | Radar vẽ theo **số dự án mỗi mảng**, tâm in số dự án | Vẽ theo **8 kỹ năng** trong `content.skills`, mỗi đỉnh nêu số dự án chứng minh nó; click lọc ra đúng những dự án đó |

Hai điểm kỹ thuật đáng ghi lại:

- **Skip là fast-forward, không phải teleport.** `SpaceScene.js` vẫn giữ gate `!parts.has(cue.name) → next = min(next, cue.start)`, nên không thể tua qua một bộ phận chưa nạp. Nhờ vậy không có cửa sổ nào để buồng lái hiện ra nửa vời.
- **Một rò rỉ đã bắt được khi tự kiểm.** Bản đầu thêm listener `message` mà không gỡ trong `release()`; đã dời vào cùng scope với `retireMessage` và gỡ cùng nó. `tests/intro-skip.mjs` khoá lại cả 7 điều kiện, gồm cả rò rỉ này.

Còn lại chưa làm, đúng như bạn quyết: caption 28 ảnh (bỏ qua), và 10 dự án thiếu `outcome` (cần bạn cung cấp).

### 7.7 Câu chấm cuối, bằng góc nhìn người đọc

Nếu tôi là người tuyển dụng và mở link này mà không biết gì:

- **0–16,5 s:** "Trang này lag hay đang tải?" — không có nội dung, không có nút bỏ qua, không biết đang chờ gì. **Đóng tab ở đây là hợp lý.**
- **Nếu tôi kiên nhẫn:** một buồng lái 3D đẹp thật, ở mức mà ít portfolio tự làm được. Ấn tượng kỹ thuật mạnh.
- **Nhưng:** tôi vẫn chưa biết người này làm gì. Tôi rê chuột, bấm `E`, đọc chữ 12 px trên canvas, và thấy *"APEX CHAOS · BẢN CHƠI CÔNG KHAI"* — thông tin tôi đã đoán được từ tên game.
- **Nếu tôi tìm được `/quick/`** (không có đường nào dẫn tới): 140 giây sau tôi có đủ để gọi điện. Đây là khoảnh khắc portfolio **thắng**.

Vậy nên: **điểm cho nội dung là 8, điểm cho đường tới nội dung là 3.** Người đọc luôn nhận được trung bình của hai số đó — và họ không biết rằng mình vừa chấm một portfolio tốt bằng điểm của một trang load chậm.

Đây là tin tốt. Không có gì trong bốn việc ở §7.6 đòi hỏi sửa lại một dòng 3D nào. Toàn bộ khoảng cách giữa "ấn tượng" và "thuyết phục" nằm ở **ba liên kết, một nút, và hai con số.**
