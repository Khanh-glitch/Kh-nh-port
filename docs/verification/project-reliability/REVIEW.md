# Cockpit & island — audit và bản sửa ưu tiên

**Trạng thái:** đã sửa trên branch `arena/296abea3-kh-nh-port`, có bản Pages preview cổng **4187**. Chưa push, merge hoặc deploy các thay đổi của đợt này. Redesign guide tiếp tục được hoãn; không coi prototype guide trước đó là đã được chấp nhận về thẩm mỹ.

> **Cập nhật theo phản hồi của chủ portfolio:** cách sửa điện thoại “thẻ giới thiệu + Thử ứng dụng” trong báo cáo lịch sử này đã bị bác bỏ và được thay lại bằng live preview trên cụm máy xoay. Xem [bản làm lại điện thoại](../phone-preview-redo/REVIEW.md). Những kết quả/ảnh điện thoại ở bản audit trước không phải nghiệm thu cho hành vi hiện tại.

## 1. Lỗi đã sửa, bằng chứng và giới hạn

| Vấn đề | Thay đổi thực tế | Kiểm tra |
|---|---|---|
| Bấm điện thoại nhưng chỉ chọn lại máy | Tách chọn / hồ sơ / chạy ứng dụng. Vùng chọn có chiều sâu mỏng và nằm sau hai nút hành động, không chặn raycast của chúng. Chọn máy không chiếm chuột. | Browser click theo tọa độ chiếu của hit target thật, không chỉ gọi callback. |
| Màn nhúng bị thu nhỏ/đen, người dùng không biết thoát | Sửa hệ số CSS3D theo kích thước vật lý màn kính; chỉ mount một app sau khi bấm chạy. Ragnarok là hồ sơ GitHub, không nhúng GitHub thành app; không nhúng đệ quy MENNIVERSE. | Đo iframe 360 CSS px nội tại; kiểm tra bề mặt chiếu và ảnh chụp. Không đồng nghĩa mọi máy chủ cho phép nhúng. |
| App giữ focus, đóng xong mất điều khiển | Nút Trở về đảo + mở bản gốc luôn ở document ngoài; thoát bỏ ownership, làm mờ focus cũ, lấy lại pointer lock hoặc chuyển về drag-look nếu bị từ chối. | Mô phỏng nhà cung cấp trả `X-Frame-Options: DENY`, đợi thông báo dự phòng 12 giây, đóng và giữ W để xác nhận đi lại được. Kiểm tra riêng pointer lock/drag/dossier. |
| Cockpit và đảo có dữ liệu dự án lệch nhau | Generator lấy catalog cockpit làm nguồn chung cho hồ sơ đảo, điện thoại và chỉ mục trung tâm. Có 26 mục, không có mục cockpit bị mất khỏi các khu đảo. | So sánh ID, vai trò, contributions và đường vào hồ sơ bằng test; `inventory.json` ghi chi tiết. Đây là 26 mục tuyển chọn, không phải xác nhận 26 dự án độc lập. |
| Hồ sơ chỉ hiện một phần nội dung, khó mở công việc cụ thể | Có chọn dự án, quay về danh mục, liên kết gốc và chia trang toàn bộ phần diễn giải. Bản đọc bàn phím tùy chọn dùng cùng lựa chọn/nội dung với chữ native 3D. | Test hồ sơ MathPath; bản đọc chọn lại MathPath từ danh mục. Không đổi mặc định thành portfolio 2D. |
| Chữ và bảng kính chồng nhau | Bỏ lớp kính thứ hai ở dossier/hint; tạm ẩn chữ nhận diện trùng và console trung tâm khi reader đang mở. Chữ native có outline, không ghi depth bằng phần trong suốt của glyph. | Chụp lại sau khi thấy lỗi chồng chữ trong lần chụp đầu. Không thay đổi model, độ phân giải render, bóng, postprocessing hay chất lượng media. Cảnh phía sau vẫn có thể tương phản mạnh; chưa coi đây là hoàn thiện mỹ thuật. |
| Màn ảo giữa hai vòng trên của tháp biến mất | Khôi phục dải màn hình hình trụ và typography native giữa hai vòng gốc, có trạng thái khu đang chọn. Atlas mở dossier ngay lượt chọn. | Kiểm tra scene graph và ảnh `station-halo.png`. |
| Xem ảnh cần thao tác vòng vèo | Nút mở ảnh một lần trên màn cockpit gốc, fit/1:1, ảnh trước/sau, Esc đóng; đổi dự án tự dọn reader. Không đổi URL ảnh sang bản thấp hơn. | Browser cockpit thật: ảnh biểu diễn, ảnh sân khấu, đổi dự án và Escape không đổi camera mode. |
| Hai bản voice-over có link audio nhưng không hiện đường phát phù hợp | Catalog nhận cả `audio_link`, không chỉ `original_link`; stage dùng nhãn nghe bản thu. | Kiểm tra hai embed Drive và nút Play. Chưa chứng nhận quyền truy cập/phát audio từ Drive của khách ngoài. |

## 2. Audit nội dung và liên kết

- **26/26 mục cockpit đã có trong danh mục đảo**, giữ nguyên các thứ tự tuyển chọn theo đối tượng. Chưa tìm đủ bằng chứng để thêm một dự án chưa có tên vào catalog.
- Bốn repository đang được catalog tham chiếu là **public** theo GitHub metadata: RIPPLE, HEROES-ASSEMBLE-SHOWCASE, APEX-CHAOS-SHOWCASE, RAGNAROK-THE-LAST-ISLAND. Việc repository public không chứng minh tất cả deep link/tài liệu/live build bên trong hoạt động.
- Không phục hồi đường Soul-of-Hero cũ hoặc biến README/repository thành bản chơi. RIPPLE giữ URL `ripple-five-xi.vercel.app` đang khớp tư liệu hiện có, không đổi chỉ vì trường homepage của repo khác.
- APEX/MathPath/RIPPLE đã trả nội dung ứng dụng khi fetch ẩn danh trong audit; đó **không phải** chứng nhận iframe, đăng nhập, gameplay hoặc trải nghiệm trên máy của chủ portfolio.
- **Hai cặp dùng chung Drive ID:** Heroes Assemble ↔ cinematic trailer; War Remnants Documentary ↔ Thanh Âm Của Hòa Bình. Chưa gộp/xóa vì có thể là chủ ý tuyển chọn theo hai vai trò.
- **BigBass Splash Ads:** còn thiếu vai trò, đóng góp và tư liệu được xác nhận gắn đúng mục. Không tự lấy file có tên gần giống để gán vào.
- **Thanh Âm Của Hòa Bình:** đã có vai trò và link phim, nhưng chưa có phần diễn giải/đóng góp riêng trong catalog. Cần xác nhận có phải cùng phim với War Remnants trước khi liên kết hoặc gộp hồ sơ.
- Hai mục cinematic chưa có bullet đóng góp riêng; không tự gán mọi đóng góp ở game cho phần dựng trailer.
- Drive media folder mới được liệt kê một phần; chưa tải/duyệt hết media. Không coi việc liệt kê file là đã nhập hoặc xác thực tư liệu.

Xem [ma trận dự án](PROJECT_MATRIX.md) và [inventory JSON](inventory.json). Cột ảnh/clip trong ma trận chỉ nói về trường trực tiếp của catalog, không phải kiểm kê toàn bộ file ở mọi renderer/Drive.

## 3. Kiểm chứng đã chạy

### Build và kiểm tra mã

- `cd source && npx tsc --noEmit` — PASS.
- Sync catalog → island standalone → HX9 runtime → `build-pages.mjs` — PASS.
- `tests/project-reliability.mjs`, `tests/overhaul-spatial-contracts.mjs`, `tests/drive-overhaul-integration.mjs` — PASS.
- Full test sweep `node scripts/verify-all.mjs --skip-build`: **63/68 PASS, exit 1**, không phải suite xanh. Năm bài chưa pass: `hx9-exit-rules`, `hx9-panel-keys`, `hx9-pointer-contract`, `hx9-screen-only`, `quick-portfolio`. Lỗi gồm harness parse data URL/mock URL, contract overlay cũ, baseline asset Git không có, và đòi phục hồi link 2D cũ. Không sửa app trái yêu cầu để làm những test đó xanh. Xem [kết quả đầy đủ theo bài](static-suite-summary.txt).
- Gate bổ sung `check-hx9-recruiter-triad.mjs --built` vẫn đỏ ở role kỳ vọng cũ `Game Design · Sản xuất sự kiện`, khác role hiện tại `UX Creator · Game Product · Video Editor`. Đã export lại copy editor và kiểm tra `--check` PASS; chưa sửa gate để che khác biệt.
- `git diff --check` — PASS. Hash nhập Drive ban đầu được giữ nguyên; các chỉnh sửa sau import có fingerprint và lý do riêng.

### Browser

[Browser log](browser-results.log) ghi bốn kiểm tra PASS:

1. **Project reliability:** component gốc từ ESM đã build, Products + Station + Player + native dossier + bản đọc tùy chọn. Click vùng thật; provider bị chặn có chủ ý; thoát/di chuyển; hồ sơ dùng cùng dữ liệu; vòng màn trung tâm; glyph không ghi depth.
2. **Player ownership:** drag-look, pointer lock thật, chuyển owner, giữ W qua mở/đóng dossier, lấy lại lock.
3. **Cockpit photo:** cockpit production thật, ảnh gốc/1:1/next/Escape, dọn reader khi browse, voice-over có Play.
4. **Cockpit journey:** boot cockpit, media nhạc/game thật, workflow, Escape, đổi ngôn ngữ và dock màn hình hẹp; không vô tình vào đảo. Test có đi qua guide tùy chọn để kiểm tra không phá lifecycle, không phải chứng nhận thẩm mỹ guide.

5. **Handoff cockpit → đảo production thật:** `tools/browser/island-entry.cjs` không dùng protocol fixture, exit 0. Đảo tự chuẩn bị trước click; khi vào giữ nguyên document/Canvas, không context loss và không lộ fallback 2D. [Log riêng](island-entry-results.log). Viewport kiểm tra lifecycle là 400×240, DPR 1; không dùng nó để suy ra hiệu năng ở màn hình lớn hay chứng nhận chất lượng hình toàn cảnh.

Các kiểm tra native component là scene QA cô lập, **không phải ảnh toàn cảnh đảo trong hành trình production**. Chromium headless dùng software renderer; không dùng kết quả đó để tuyên bố hiệu năng trên phần cứng của người dùng.

## 4. Chưa được kết luận là xong

1. **Mảng đen nhấp nháy:** đã xử lý một nguyên nhân khả dĩ (transparent text depth write), nhưng chưa tái hiện ổn định lỗi người dùng thấy. Chưa chứng minh root cause hoặc hết lỗi. Không giảm render quality để né.
2. **Ứng dụng/Drive bên ngoài:** chưa chứng nhận mọi quyền truy cập và chính sách iframe. Luôn có đường mở bản gốc và thoát, thay vì hứa app chắc chắn chạy nhúng.
3. Chưa kiểm tra đầy đủ mobile island, các browser khác, VI/EN của mọi nhãn/nội dung island; bộ chữ đảo còn nhiều tiếng Việt cố định. Chưa tuyên bố parity hoàn tất.
4. Chưa có so sánh hiệu năng đồng điều kiện, soak test dài hoặc deploy Cloudflare.
5. Cần bổ sung sự thật cho các hồ sơ thiếu ở mục 2; không viết thêm vai trò/kết quả cho đầy trang.

## 5. Ảnh bằng chứng

- [Điện thoại với danh tính và đường hồ sơ](phone-projects.png)
- [Provider bị chặn — lối thoát ngoài iframe vẫn hiện](phone-blocked-provider-exit.png)
- [Hồ sơ dự án native, không thêm kính slab](native-project-dossier.png)
- [Màn vòng trung tâm khôi phục](station-halo.png)
- [Ảnh gốc trên màn cockpit](cockpit-original-photo-reader.png)
- [Voice-over có lối Play](cockpit-voiceover-play.png)

Đây là ảnh browser thật. Không dùng ảnh AI hoặc mockup để thay cho bằng chứng chạy ứng dụng.
