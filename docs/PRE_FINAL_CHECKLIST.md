# Danh sách việc cần xong trước khi chốt hồ sơ

Cập nhật theo commit `813945b` (nhánh `arena/26857eb8-kh-nh-port`, PR #29 đang mở).
Mọi con số dưới đây lấy từ chính bản dựng trong `dist-pages/`, không phải ước lượng.

---

## 0. Đang ở đâu

| Hạng mục | Trạng thái |
|---|---|
| 12 điểm góp ý về nội dung | Xong phần đã nêu; **nội dung chưa chốt** — xem mục F |
| Màn hình khởi động 3D báo lỗi | Xong — tự chuyển nguồn thư viện, chỉ báo lỗi khi cả 3 nguồn trượt |
| Ảnh biểu diễn quanh quả cầu + ảnh sự kiện main stage sót lại khi vào cảnh trường | Xong — ẩn theo trạng thái, hiện lại khi rút về đảo |
| Khung video lơ lửng trong cảnh trường | Xong — video đầy khung, bỏ cắt/vignette/trong suốt |
| Cổng kiểm tra tự động | 15/20 xanh; 5 đỏ có từ trước (mục B3) |
| Bản dựng phát hành | `dist-pages` 247 MB, 88 tệp, tệp lớn nhất dưới 25 MiB |

---

## A. Phải xong trước khi chốt

- [x] **A1. (Đã gộp vào `main`.)** Cloudflare Pages chỉ phát hành từ `main`; gộp xong là bản công khai cập nhật theo đúng bản dựng cuối cùng của nhánh này.
- [ ] **A2. Chạy lại đúng hai lệnh đóng gói ngay trước khi gộp**, theo thứ tự, nếu có bất kỳ thay đổi nào sau commit `813945b`:
  ```
  node scripts/sync-space-first-standalone.mjs
  node scripts/build-pages.mjs
  ```
  Chỉ chạy `build-pages.mjs` là không đủ: nó không nhúng lại phần chữ của đảo.
- [x] **A3. (Đã bỏ chức năng.) Trang "XEM HỒ SƠ DẠNG DANH SÁCH" vẫn chỉ có một nguồn thư viện.** Trang chính đã tự chuyển nguồn, trang này thì chưa: mạng chặn `esm.sh` là nó trắng. Hai lựa chọn, phải chọn một trước khi chốt:
  - sửa cách nạp thư viện của trang đó (chạm 8 script dựng, rủi ro cao, không có trình duyệt để kiểm ở đây), hoặc
  - nhúng thư viện vào chính trang đó (nặng hơn ~1 MB nhưng không phụ thuộc mạng), hoặc
  - chấp nhận rủi ro và ghi rõ trong hồ sơ là đường dẫn dự phòng chỉ dùng khi máy có mạng ra ngoài.
- [x] **A4. Chữ đã nằm trong tệp, và đúng font.** Trước đây trang gọi Google để lấy Be Vietnam Pro + Space Grotesk, mà CSS lại xin một font thứ ba ("Inter") chưa bao giờ được tải — nên chữ thật ra rơi về font của máy. Nay bốn font được nhúng thẳng vào hai trang dưới dạng base64 woff2, có `unicode-range` tiếng Việt riêng: trang chủ dùng Be Vietnam Pro (300–800) + Space Grotesk + JetBrains Mono (chữ nhỏ vẽ trên canvas trong đảo xin đúng font này, trước đó rơi về monospace của máy); trang buồng lái dùng Be Vietnam Pro + Chakra Petch + JetBrains Mono. Đổi lại trang chủ nặng 1,7 MB → 2,1 MB, trang buồng lái 318 KB → 552 KB; bỏ mạng vẫn đúng font. Nguồn: `@fontsource` 5.3.0, chép nguyên byte vào `scripts/fonts/`, sinh bằng `scripts/inline-fonts.mjs` (có `--check`, và một bài kiểm chặn việc gọi lại máy chủ font). Ảnh chia sẻ cũng được vẽ lại bằng chính Be Vietnam Pro thay vì font mặc định của máy.
- [ ] **A5. Chạy bộ test cần trình duyệt thật** (máy này không có Chrome/Playwright nên chưa chạy lần nào):
  `scripts/space-first-browser-test.mjs`, `scripts/integration-browser-smoke.mjs`, `scripts/hx9-cinematic-browser-test.mjs`, `scripts/space-first-recovery-browser-test.mjs`, `scripts/colossus-browser-smoke.mjs`.
- [ ] **A6. Tự kiểm trên máy thật** (mục D bên dưới) ít nhất một lần trước khi gửi link cho ai.

---

## B. Nên xử lý (không chặn phát hành, nhưng để lại thì biết là để lại)

- [x] **B1. (Đã làm.) Biểu tượng tab + ảnh xem trước khi chia sẻ link.** Hiện `dist-pages` không có `favicon.ico`, không có `og:image`. Dán link lên LinkedIn/Facebook sẽ ra ô trống thay vì một khung hình. Cần: một `favicon.svg` + một ảnh 1200×630 + thẻ `og:image` trong `index.html`.
- [x] **B2. (Đã làm.) `_headers` mới có 2 dòng.** Chỉ `index.html` (no-cache) và `model/*.glb.gz`. Nên thêm cache dài cho `/portfolio/*` (ảnh, phim), `/assets/immersive/*`, `/reality/*`, để lần xem thứ hai không tải lại 18 MB phim.
  - Nay có 13 dòng: trang chính và hai `index.html` luôn hỏi lại; ảnh, phim và cảnh trường giữ 30 ngày; font và model 30 ngày. Ảnh, phim không đổi tên khi thay nội dung nên không đặt `immutable` — hết hạn thì tải lại, không bao giờ hiện bản cũ vĩnh viễn.
- [x] **B3. Bốn bài kiểm đỏ đã sửa, còn một bài để đỏ theo ý em.** `hx9-fabrication`, `hx9-intro-contract`, `hx9-warp-handoff`, `mua-ha-audio` đỏ vì chúng so khớp *từng ký tự* với mã cũ (khoảng trắng trong điều kiện `jump===`, tên `portfolio.name` đã thành `portfolio.person.name`, `downloads[index]` đã thành một vòng lặp chờ-lần-lượt, và bộ giả lập âm thanh thiếu `el.load()`). Nay chúng kiểm đúng điều cần kiểm thay vì kiểm cách viết, và cả bốn đều xanh: **19/20 bài kiểm xanh**. Bài còn đỏ là `portfolio-media-contract` — em đã dặn để nguyên.
  - `tests/portfolio-media-contract.mjs` — em đã bảo để nguyên, không sửa.
  - `tests/hx9-fabrication.mjs`, `tests/hx9-intro-contract.mjs`, `tests/hx9-warp-handoff.mjs` — ba test này tìm những chuỗi cụ thể trong module buồng lái đã bị khoá hash. Chuỗi đã đổi từ trước; sửa test hay sửa module là việc của một vòng riêng.
  - `tests/mua-ha-audio.mjs` — cần `Audio` của trình duyệt, chạy bằng Node thì lỗi `el.load is not a function`. Đây là giới hạn môi trường, không phải lỗi sản phẩm.
- [ ] **B4. Dung lượng lần tải đầu.** `index.html` 1,68 MB (đã nhúng toàn bộ mã đảo), model 63 MB nhưng đường truyền khoảng 11 MB nhờ nén, phim `mua-ha` 18 MB. Trên mạng di động yếu, lần đầu mở có thể 20–40 giây. Nếu cần nhẹ hơn: hạ chất lượng render mặc định trên thiết bị cảm ứng, hoặc chỉ tải model buồng lái khi thật sự vào.
- [ ] **B5. Độ mượt trên máy yếu.** Em đã gặp lag khi mở bản xem thử 1,9 MB. Bản chính nhẹ hơn nhưng vẫn là WebGL nặng; nên thử trên một máy cấu hình thấp để biết ngưỡng.
- [ ] **B6. Kiểm lại ba địa chỉ liên hệ** trong thẻ Liên hệ: `mencan308@gmail.com`, LinkedIn `quockhanh-le`, GitHub `Khanh-glitch`. Tôi không tự sửa được vì không biết đâu là chính tả đúng.
- [ ] **B7. Câu mô tả hồ sơ có một gạch ngang dài** ("… sản phẩm học Toán — đều có bản xem được ngay."). Nếu muốn sạch dấu câu kiểu cũ thì đổi thành dấu phẩy; không bắt buộc.

---

## C. Cần em quyết

- [ ] **C1. Trang danh sách (A3):** sửa cho tự chuyển nguồn, hay nhúng thư viện, hay để nguyên?
- [x] **C2. "Ngồi xem" ở rạp phim — đã làm:** tới trước màn hình, bấm vào ghế là ngồi xuống; một bảng chọn phim hiện ra ngay trước mặt, chọn xong bảng biến mất và phim chạy; phim hết thì bảng hiện lại. Esc để đứng dậy. Hai tệp của phòng rạp (camera người xem + cảnh rạp) phải mở khoá để làm việc này, và chỉ hai tệp đó — đồ đạc, ánh sáng, màn hình giữ nguyên. **Chưa ai nhìn tận mắt:** máy này không có trình duyệt nên chỉ kiểm được kiểu dữ liệu và bản đóng gói; cần em vào thử.
- [ ] **C3. Bỏ hẳn 5 kênh báo chí (HTV, 1thegioi, NLĐO…)** đang khoá sau cổng ảnh: giữ nguyên như hiện tại, hay bỏ khỏi hồ sơ cho gọn?
- [ ] **C4. Còn nội dung nào muốn thêm/bớt trước khi chốt?** Sau khi chốt, mọi thay đổi chữ phải chạy lại A2 và sẽ đổi hash của `index.html`.

---

## C5. Những gì tôi nhìn thấy khi tự dựng lại 12 tấm thẻ

- Nhãn nhỏ trên thẻ quá mờ: tên miền liên kết (`↗ github.com`), nhãn dưới số liệu, dòng "Esc để đóng". Đo trên nền thẻ, độ tương phản chỉ khoảng 3,8–4,1:1 — dưới mức đọc được cho chữ 15–18 px, và tệ hơn nữa khi bầu trời phía sau sáng. Đã nâng: liên kết 0,42 → 0,60; nhãn số liệu 0,45 → 0,58; dòng Esc 0,40 → 0,52; số thứ tự 0,28 → 0,34. Thứ bậc vẫn giữ: tên trắng, mô tả 0,55, nhãn mờ hơn.
- Dòng email trên thẻ liên hệ chỉ có một mũi tên trơ trọi ở lề phải. Nay ghi `↗ gửi thư`.
- Ảnh chia sẻ dùng font mặc định của máy, khác hẳn font trang. Nay vẽ bằng Be Vietnam Pro, và ba nhãn dưới số liệu được nâng từ 0,50 lên 0,68.

- Bộ đệm máy chủ: trước đây chỉ `index.html` và file model `.gz` có luật, còn 69 MiB model, 170 MiB phim/ảnh và 5,9 MiB mp3 không có luật nào — khách quay lại lần hai vẫn tải lại từ đầu. Nay trang chủ và trang buồng lái luôn kiểm lại (`no-cache`), model giữ 30 ngày, ảnh/phim/nhạc 7 ngày, mã nguồn buồng lái 1 ngày, và toàn site thêm `nosniff` + `Referrer-Policy`.

- Thẻ phim: câu "Ý tưởng và kịch bản của tôi; AI dựng prototype." đã bỏ khỏi **cả hai** dòng prototype — nó chỉ lặp lại điều nhãn "Ý TƯỞNG · PROTOTYPE AI" đã nói, và hai dòng liền nhau giống nhau từng chữ thì đọc ra như lỗi. Nhãn vẫn giữ nguyên chữ PROTOTYPE theo ý em; dòng không có mô tả được thu lại cho khỏi hụt. Thông tin "hai prototype làm cùng AI" vẫn còn ở dòng giới thiệu đầu thẻ.

- Nhãn chỉ nhắc lại tên dòng thì bỏ: dòng "Mã nguồn" trên thẻ game từng mang nhãn "REPOSITORY" — nay dòng đi thẳng vào câu mô tả, liên kết nằm cùng dòng bên phải. Thẻ được phép có dòng chỉ-tên-và-nhãn (hai dòng prototype) hoặc chỉ-tên-và-câu (dòng mã nguồn); bài kiểm bộ chữ đã nới đúng mức đó.
- Câu mô tả Alphabet Engine đổi từ "Xếp chữ thành vũ khí, chiến đấu dây chuyền." sang "Ghép chữ thành vũ khí; đánh liên hoàn." — cách nói cũ khó hiểu khi đọc một lần.
- Thẻ đàn: câu "…bản phát hành trên Spotify." bị rơi chữ cuối xuống dòng riêng, và chữ "Spotify" vốn đã hiện ngay bên cạnh dưới dạng tên miền. Nay "…lyric video kèm bản phát hành.", vừa một dòng.

- **Tên đảo viết lại thành MENNIVERSE** (hai chữ n) trên toàn bộ: màn hình chờ, tiêu đề trang buồng lái, chữ vẽ trên cảnh 3D, lớp trợ năng, tài liệu và công cụ sửa chữ — 70 chỗ trong 13 tệp, không sót chỗ nào. Đo lại chỗ chật nhất: dòng lớn trên màn điều hướng rộng 591 px trên khổ 1024 (còn thừa 377 px); bảng tên trên thân tàu tự thu cỡ từ 74 px xuống 66 px cho vừa khổ 512 — nhìn cạnh nhau vẫn cân, không tràn.
- **Một chức danh duy nhất.** Trước đây thẻ đầu và buồng lái nói hai câu khác nhau về cùng một người. Nay cùng ba nghề: thẻ giữ câu đầy đủ "Sản xuất nội dung · tổ chức sự kiện · thiết kế trải nghiệm số."; buồng lái dùng bản gọn "Sản xuất nội dung · sự kiện · trải nghiệm số." vì câu đầy đủ ở khổ hẹp bị thu từ 19 px xuống 15 px, nhỏ hơn cả dòng mô tả ngay dưới nó. Hai cửa kiểm ghi nhớ chức danh đã cập nhật theo.
- **Địa chỉ tuyệt đối.** Ảnh chia sẻ, `og:url`, `canonical` và thẻ Twitter nay trỏ `https://menniverse.pages.dev/` để dán link vào chat là hiện ảnh.

- Rà đủ 12 tấm thẻ ở cỡ thật. Ba chỗ sửa thêm: thẻ Ragnarok đổi nhãn "ENGINE"→"NỀN TẢNG" và "REPOSITORY"→"MÃ NGUỒN", bỏ vế "mã nguồn mở trên GitHub" khỏi câu mô tả vì dòng ngay dưới đã mở đúng chỗ đó; thẻ VNG bỏ dòng lặp lại chính tên thẻ ("Prompt To Play 2026" → "Bản dự thi") và bỏ ô số liệu thứ ba vốn chỉ nhắc lại tên đơn vị đã nằm ở dòng nhỏ trên cùng. Thanh màu dọc bên tiêu đề nay dài theo tiêu đề: thẻ duy nhất có tiêu đề hai dòng (Ragnarok) trước đây bị thanh này hụt giữa chừng.
- Thẻ quả cầu vẫn để nguyên theo lệnh của em. Những gì tôi thấy nhưng không sửa: đây là thẻ duy nhất còn cao bằng cả khung nên nửa dưới trống; cùng một ý "8 ảnh" nhắc ba lần (ô số liệu, tên dòng, câu mô tả); và tiêu đề đang là tiếng Anh trong khi 11 thẻ còn lại là tiếng Việt.
- Thẻ sân khấu: dòng GET DOWNTOWN **đã đúng sẵn** — "hỗ trợ tiền sự kiện". Lúc đọc ở ảnh thu nhỏ tôi nhầm dấu huyền thành dấu sắc; soi lại ở 300% thì rõ là "tiền", và dữ liệu trong buồng lái cũng đã là "tiền sự kiện". Không có gì phải sửa — ghi lại đây để lần sau không ai "sửa" một chữ vốn đã đúng.

## D. Việc em tự kiểm trên máy thật (tôi không kiểm được)

- [ ] Chrome trên máy tính: đi hết 8 điểm dừng (station, quả cầu, đàn, rubik, robot, sân khấu, rạp, sản phẩm), mở từng hồ sơ, bấm thử 3 dòng có link.
- [ ] Điện thoại thật (iOS Safari và một máy Android): chạm **MỞ**, kéo để nhìn, mở bản đồ mục lục, thoát ra vào lại.
- [ ] Vào cảnh trường UEH: xác nhận không còn ảnh biểu diễn/ảnh sự kiện sót lại, và các khung video hiện đúng hình.
- [ ] Phát một bài hát: hình và tiếng khớp, nút tắt tiếng có tác dụng, thoát ra không còn tiếng.
- [ ] Mạng chặn CDN (đổi DNS hoặc dùng 4G): trang chính phải tự nhảy qua nguồn khác và vào được.
- [ ] Đo thời gian từ lúc mở link tới lúc buồng lái hiện ra.
- [ ] Mở link bằng cửa sổ ẩn danh (không cache) và bằng điện thoại khác mạng.

---

## E. Thứ tự phát hành

1. `node scripts/sync-space-first-standalone.mjs` → phải in `SPACE_FIRST_PUBLISHED_STANDALONE_OK` với `islandModules` đúng 6 mục.
2. `node scripts/build-pages.mjs` → phải in `Ready: … dist-pages`.
3. `node tests/space-first-entry-contract.mjs` (4/4), `node tests/integration-regression.mjs`, `node scripts/check-hx9-recruiter-triad.mjs --built`, `node scripts/export-cockpit-copy.mjs --check` (82 trường).
4. Mở `dist-pages/index.html` bằng `python3 -m http.server` và bấm qua một lượt.
5. Gộp PR #29 vào `main` → Cloudflare Pages tự dựng → mở đúng tên miền thật, kiểm lại lần cuối bằng cửa sổ ẩn danh.

---

## F. Nội dung (đã sửa F1–F9, F12; còn F10, F11)

> **Thẻ quả cầu (orb) đang treo.** Chủ hồ sơ có cách trình bày khác cho khu này và
> sẽ nói khi nào làm. Không sửa thẻ quả cầu, không sửa bố cục khu quả cầu, cho tới
> khi có lệnh mới.

Đọc cả 12 thẻ sau khi dựng lại ảnh. Những chỗ dưới đây là lỗi thật, không phải khẩu vị:

- [x] **F1. Cùng một con số được nói ba lần.** Thẻ quả cầu: phụ đề "Tám khung ảnh chụp trong lúc biểu diễn", mục 1 "Tám khung ảnh trong phòng", thống kê "Ảnh trong phòng · 8". Ba dòng, một dữ kiện. Cùng kiểu ở thẻ sản phẩm ("Năm sản phẩm…" + "Màn hình · 05" + 5 mục) và thẻ phim ("Sáu video…" + 6 mục).
- [x] **F2. Đếm số trong phụ đề** — "Sáu video", "Năm sản phẩm", "Tám khung ảnh" — là trang trí, không phải thông tin; danh sách bên dưới đã tự nói.
- [x] **F3. Thẻ VNG nói ba lần một chuyện.** Phụ đề "prototype puzzle-RPG làm trong 24 giờ", thân bài "Kết hợp tìm đường và nhiều cơ chế giải đố…", mục 1 "Prototype puzzle-RPG nộp trong 24 giờ", mục 2 "Tìm đường và các cơ chế giải đố…". Mục 1 và 2 mô tả cùng một thứ.
- [x] **F4. Thẻ rubik hứa sáu hướng nhưng chỉ có ba mục.** Thân bài "Sáu mặt của khối là sáu hướng: tổ chức hiện trường, nghiên cứu, thiết kế game, sản phẩm số, nội dung và âm nhạc" — dưới thẻ chỉ có học vấn, thực tập, khóa luận.
- [x] **F5. Thẻ robot nói hai bệ nhưng có ba mục.** Phụ đề "Hai bệ máy dựng APEX CHAOS và Ragnarok", danh sách có thêm Alphabet Engine.
- [x] **F6. Thẻ nhạc có hai dòng cho cùng một bài.** "Nếu Ngày Mai" (GIỌNG HÁT) và "Nếu Ngày Mai · Spotify" (BẢN PHÁT HÀNH) — một bài, hai mục.
- [x] **F7. Kiểu chữ sau dấu chấm giữa không thống nhất.** Sân khấu viết hoa từng vế ("Hậu cần · Xử lý rủi ro · Hỗ trợ tiền sự kiện"), phim viết thường ("Dẫn nhóm · lời bình · lên hình").
- [x] **F8. Ba chương trình sân khấu ghi địa điểm lệch nhau.** "UEH · 09.12.2023", "Nhà hát Bến Thành · 08.01.2026", "28.04.2026" (mục thứ ba không có địa điểm).
- [x] **F9. Hai nhãn thống kê tối nghĩa.** "Lượt xem một video" (nghe như đang nói về đúng một clip) và "Hồ sơ trong kho" ("kho" là gì).
- [x] **F10. (Đã làm.) Nhịp cuối thẻ không đều.** Thẻ hồ sơ còn khoảng 180 px trống dưới mục cuối; thẻ phim thì dòng ESC gần như chạm mục 06.
- [x] **F11. Cột mũi tên ↗ chỉ có ở dòng có link**, nên các dòng trong cùng một thẻ nhìn so le (thẻ hồ sơ: mục 01 và 03 có, mục 02 không). Đã xử lý: thẻ nào có ít nhất một dòng có link thì mọi dòng trong thẻ đều chừa đúng cột phải đó, nên các câu mô tả kết thúc cùng một đường. Dấu ↗ vẫn chỉ in ở dòng thật sự dẫn đi đâu — thêm dấu rỗng cho dòng không có link là thêm chữ vô nghĩa.
- [x] **F12. Mười hai tiêu đề thẻ đang là tiếng Anh** (Performance Gallery, Capability Cube, Product Lab, Mini Cinema, Main Stage, Colossus Game Lab…) trong khi mọi dòng khác là tiếng Việt. Nếu đây là chủ ý thì giữ; nếu không thì đây là việc lớn nhất còn lại.

### Ghi chú sau khi sửa

- Tiêu đề 12 thẻ đã sang tiếng Việt; nhãn nhỏ phía trên đổi thành tên đồ vật hoặc chỗ chứa (PHÒNG TRƯNG BÀY, CÂY ĐÀN, KHỐI RUBIK, BỆ MÁY GAME, RẠP PHIM, XƯỞNG SẢN PHẨM), riêng APEX CHAOS, Ragnarok, Prompt To Play giữ nguyên vì là tên riêng.
- Địa điểm BẢN GIAO HƯỞNG XANH: lấy từ chính hồ sơ buồng lái — Cung Văn hóa Lao động TP.HCM, 28.04.2026.
- Alphabet Engine đã rời thẻ robot (vẫn còn trong thẻ sản phẩm), nên “hai bệ máy” khớp với hai mục.
- Hai dòng “Nếu Ngày Mai” gộp làm một, link Spotify nằm ngay trong dòng đó.
- F10 đã làm: thẻ cao theo nội dung (cao từ 866 đến 1280 px). Thẻ quả cầu giữ nguyên 1280 px vì đang treo. Vùng bấm của từng dòng tính lại theo chiều cao thật, không theo 1280.
- Ảnh chia sẻ `og-card.png` (1200×630) sinh bằng `node scripts/build-og-card.mjs`; biểu tượng tab là `favicon.svg`. Cả hai đang ghi đường dẫn tương đối — **phải đổi thành tuyệt đối kèm `og:url` khi biết tên miền**, nếu không Facebook không hiện ảnh.
- Nút "XEM HỒ SƠ DẠNG DANH SÁCH" đã bỏ theo yêu cầu, kéo theo việc sửa `tests/space-first-entry-contract.mjs` để chặn nó quay lại.

---

## G. Vòng sửa sau khi em xem bản thử (ghế rạp phim + tên công trình)

Em nói hai chỗ: ngồi vào ghế rạp thì không thật sự ngồi, và tên công trình còn lộn xộn. Cả hai đều đúng, và khi mở ra kiểm thì mỗi chỗ có thêm vài lỗi cùng loại.

### G1. Ghế rạp phim

Nguyên nhân, theo đúng thứ tự trong mã:

- **Điểm ngồi nằm giữa lối đi, không phải trên ghế.** Ghế thật trong phòng là bốn cột ở x = ±2,5 và ±3,7, ba hàng. Mắt người xem bị đặt ở giữa phòng (x = 0) — tức là đứng giữa lối đi rồi hạ xuống, chứ không ngồi lên ghế nào.
- **Hướng nhìn giữ nguyên hướng cũ.** Ngồi xong, mắt giữ đúng góc nhìn lúc bấm chuột. Người vào rạp từ cửa bên hông rất dễ ngồi xuống rồi nhìn vào tường, trong khi bảng chọn phim nằm sau lưng.
- **Con trỏ hiện ra nhưng không có gì để bấm.** Câu "không làm được gì nữa" là hệ quả: mất khoá chuột, không đi được (đang ngồi), bảng chọn lại ở ngoài tầm nhìn, và không có nút nào để đứng dậy nếu không biết phím Esc.
- **Ba đường dẫn tới màn hình tạm dừng vẫn mở khi đang ngồi.** Chỉ cần trình duyệt từ chối khoá chuột một lần là tấm màn "bấm để tiếp tục" hiện lên đè lên rạp.

Đã sửa:

- Mắt ngồi đúng lên ghế thật: hàng giữa, cột trong, cao 1,35 m (mặt ghế 0,22 m + người ngồi).
- Ngồi xuống là **quay mặt về màn hình**, tính từ chính chỗ ngồi (ghế lệch tâm nên hướng nhìn cũng lệch theo, không phải hướng của cả phòng). Camera trượt vào ghế trong 0,9 giây thay vì cắt cảnh, nên thấy rõ mình đang ngồi xuống.
- Bảng chọn phim treo đúng trên trục nhìn, cách mắt 3 m, xoay vuông góc với mắt; sáu dòng phim không còn chồng lên dòng chân bảng (trước đây dòng thứ sáu đè lên dòng chữ Esc).
- Thêm nút **ĐỨNG DẬY** ngay trên bảng chọn, bấm được bằng chuột; Esc vẫn dùng được. Đứng dậy thì bước ra lối đi cạnh ghế, không đứng lên trong lòng khán đài.
- Đang ngồi thì mũi tên trái/phải/trên/dưới quay đầu tại chỗ; ba đường dẫn tới màn hình tạm dừng đều bị chặn khi đang ngồi; tâm ngắm ở giữa màn hình được ẩn đi khi con trỏ hiện ra (hai thứ cùng lúc thì không biết bấm vào đâu).

Tôi dựng lại đúng đoạn vẽ bảng chọn bằng chính mã trong `scene/Cinema.tsx` rồi xem ảnh: sáu dòng, nút ĐỨNG DẬY ở góc phải, không dòng nào chồng lên nhau. Phần camera thì máy này không có trình duyệt nên chưa nhìn tận mắt — cần em vào bấm thử.

### G2. Tên công trình

Trước đây mỗi công trình có thể có ba tên: tên trên bảng hiệu 3D, tên trong mục lục đảo, và tiêu đề thẻ. Nay mỗi công trình một tên, và tên đó là tên trên bảng hiệu:

| Chỗ | Trước | Nay |
|---|---|---|
| Trạm giữa đảo | bảng hiệu "ORBITA Atlas", mục lục "Central Information Station", bảng điều hướng "ATLAS" | **MENNIVERSE CONTROL TOWER** ở cả ba chỗ |
| Cột ăng-ten | "Signal Beacon" (ẩn dụ), trong khi mọi đường dẫn từ đó đều dẫn tới kênh liên hệ | **CONTACT** |
| Cây đàn | bảng hiệu "Music & Recordings", mục lục "Grand Piano" | **Music & Recordings** ở cả hai |
| Khối rubik | bảng hiệu "Capability Cube", mục lục "Cube Solver" | **Capability Cube** ở cả hai |

Chữ "Atlas" trong bảng điều hướng cũng đã đổi thành "bàn điều hướng"; tên dài được tự thu nhỏ chữ để không tràn sang cột bên cạnh.

### G3. Thương hiệu cũ còn sót (tự tìm ra, không có trong danh sách của em)

- Vòng chữ chạy dưới sàn đảo vẫn in "ORBITA • LIVE PRODUCTION • …" — nay là MENNIVERSE.
- Thẻ sản phẩm thứ ba trong Xưởng sản phẩm tên "ORBITA" — nay là MENNIVERSE.
- Hai dòng trong hồ sơ (mục "Hồ sơ đã làm" và "Sản phẩm số") vẫn ghi ORBITA — nay là MENNIVERSE.

### G4. Hệ quả kỹ thuật

Để đổi chữ trên bảng hiệu, năm tệp phải ra khỏi danh sách khoá: `layout` (dữ liệu tên), `scene/Station`, `scene/Beacon`, `scene/Platform`, `scene/Products`. Chỉ đổi chuỗi ký tự và một hàm thu chữ cho vừa cột; không đụng hình học, vật liệu, vị trí, ánh sáng hay chuyển động. Danh sách khoá đã cập nhật theo, và `sync-space-first-standalone` ghi rõ lý do ngay cạnh danh sách.

Sau khi sửa: `dist-pages` dựng lại (trang chủ 2,09 MiB), **19/20 bài kiểm xanh** (bài còn đỏ là `portfolio-media-contract`, để nguyên theo ý em), cổng ba lớp xanh, và bản sửa chữ trong trình soạn nội dung vẫn khớp 82 trường.

### G5. Ba việc chốt sau khi hỏi em

- **Rạp phim, hai vật khác nhau hai việc.** Bấm vào màn hình chiếu là sang phim kế tiếp; bấm vào bảng hiệu "Mini Cinema" là mở bảng phim và nội dung. Trước đây cả hai cùng đổi phim, nên chỗ trông như cửa vào lại không phải cửa vào.
- **Cột mũi tên trong thẻ.** Thẻ nào có dòng dẫn link thì mọi dòng trong thẻ chừa cùng một cột phải; câu mô tả không còn chạy tới sát dấu ↗. Dấu ↗ vẫn chỉ in ở dòng thật sự dẫn đi đâu.
- **Bộ nhớ đệm.** Ảnh, phim, cảnh trường: 7 ngày → 30 ngày (mục B2 ở trên).

Thẻ quả cầu vẫn để nguyên theo yêu cầu.
