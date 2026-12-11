# Cockpit tuyển dụng & đảo khám phá — 10/12/2026

## Trạng thái nghiệm thu

Đã triển khai phần giao diện và tương tác mô tả bên dưới. **Chưa coi toàn bộ yêu cầu là hoàn tất và chưa đủ điều kiện merge main**: vào thẳng trận APEX chưa xác minh được, BigBass chưa xác nhận tư liệu tương ứng, và bộ kiểm thử tổng còn sáu hợp đồng cũ báo đỏ. Không bật cờ `apexDuel` hoặc gán một URL chưa kiểm chứng để làm như đã sửa game.

## Đã thay đổi

### Cockpit

- Giữ ba mặt kính, bố cục cockpit, sáu GLB gốc và thiết lập chất lượng dựng hình. Không encode lại hay giảm kích thước phim.
- Ba góc nhìn chọn ngay trong màn tác phẩm: **UX Creator** mặc định, Game Product, Video Editor.
- Thứ tự tuyển chọn:
  - UX: Que Quá Quao → RIPPLE → Heroes Assemble Cinematic Trailer → Một Chút Yêu Thương.
  - Game: RIPPLE → Heroes Assemble → RAGNAROK: The Last Island → Apex Chaos.
  - Video: Heroes Assemble Cinematic Trailer → SCAMMAZE Cinematic Trailer → VEINORA → BigBass Splash Ads → THANH ÂM CỦA HÒA BÌNH - Storytelling Vlog.
- Sau khối tuyển chọn, các lĩnh vực được xen kẽ. Selector dự án giữ nguyên thứ tự này thay vì nhóm lại theo lĩnh vực.
- Trailer Heroes có ID và hồ sơ riêng; không còn dùng README thiết kế chiến đấu làm hồ sơ biên tập trailer.
- Màn cá nhân mở ở học vấn UEH; Sen Việt, liên hệ, vai trò và quy trình vẫn duyệt được qua vòng hồ sơ. Định vị công khai đổi thành UX Creator · Game Product · Video Editor.
- Hồ sơ không có README có phân cấp: ảnh gốc, ý tưởng, mô tả, vai trò, các bước thực hiện, kết quả và tư liệu. Không tự thêm KPI hoặc trách nhiệm chưa được cung cấp.
- Drive có nguồn xác nhận được mở preview ngay trên kính, có quyền autoplay/fullscreen; việc Google có tự phát hay không vẫn phụ thuộc chính sách của họ.
- 14 keycap cam **sẵn có trong GLB dashboard**, xác định bằng association của GLTF parser, được gán lùi/tiến dự án, 01/02/03 và đảo. Không dùng thứ tự traverse mơ hồ; metadata giữ keycap khỏi static batching.
- Phím `[` / `]` đổi dự án từ các màn; vuốt ngang trên header màn bên không giành thao tác cuộn hồ sơ hoặc xoay vòng cá nhân.
- Thanh vàng hiển thị số phần trăm nhận từ giao thức readiness thật. Chỉ nhận message cùng origin từ parent; chưa ready tối đa 99%, ready là 100%. Không dùng timer để giả tiến độ.
- Hướng dẫn đầu phiên gồm bốn nhịp chữ Troika và hình học trong không gian cabin, không phải bảng canvas 2D. `H` xem lại. Không bắt khách vào đảo để đọc hồ sơ.

### Chữ 3D cục bộ

Lượt kiểm tra cockpit thật phát hiện font tiếng Việt gốc thiếu ký hiệu mũi tên; Troika đôi lúc gọi Unicode resolver trên CDN bị chặn. Bổ sung **Menni Spatial**, một font ghép cục bộ:

- Giữ nguyên cmap, nét glyph và advance của mọi ký tự có trong Be Vietnam Pro gốc; giữ metrics đứng của font gốc.
- DejaVu chỉ bổ sung codepoint còn thiếu. Hai giấy phép và thông báo font dẫn xuất đi cùng asset.
- Script `tools/fonts/build-spatial-font.py` assert bảo toàn glyph gốc khi dựng font. Hai bản font public/canonical giống nhau.
- Kiểm thử trình duyệt đã typeset tiếng Việt + `← → ↗ ▶` mà không gọi Unicode resolver bên ngoài.

### Đảo

- Bỏ toàn bộ console pylon và collider trước Colossus, cả các nút và vật liệu/animation console không còn sử dụng.
- Thu cụm bốn bệ thành bố cục gần Robot hơn: hai bệ tại x ±7.4/z 4.2, hai bệ tại x ±6.4/z 12.8. Summon/thu hồi chuyển về tương tác trực tiếp trên Robot; bệ vẫn có thao tác riêng.
- Nội dung trụ sở đổi theo ba hướng UX Creator / Game Product / Video Editor. Halo game mở hồ sơ Robot, halo video mở cinema, kết nối mở beacon; không còn mọi halo đều mở cùng một bảng about.
- Nội dung about và lectern có định vị, tác phẩm dẫn đường, UEH/Sen Việt và phân biệt cockpit tuyển dụng với đảo tự chọn. Không dùng số đếm dự án cũ làm điểm nhấn chính.

### Cinema

- `seatSit` cho đổi ghế khi đang ngồi; giữ trạng thái programme hiện tại thay vì ép mở lại danh sách.
- Có nút 3D **‹ GHẾ / GHẾ › / ĐỨNG DẬY** dưới màn chiếu; `[` / `]` đổi ghế, E/Esc đứng dậy.
- Ghế đang ngồi được loại khỏi raycast tương tác để hitbox bao quanh mắt không chặn nút chiếu phim và đứng dậy.
- Player bắt cả thay đổi ID ghế, không chỉ boolean seated, để camera blend từ mắt hiện tại sang đúng ghế mới.
- Tất cả native clip dùng contain theo aspect gốc: chạm cặp cạnh trên/dưới hoặc trái/phải của mặt chiếu 8.3 × 3.64 m, không stretch/crop.
- External player bỏ khung 78.1%; kích thước DOM và homography cùng aspect mặt kính để không kéo giãn phim trước khi chiếu phối cảnh.
- Giữ các sửa trước về programme thật, autoplay, resume không đổi phim, và HEX quét dần.

## Kiểm thử

- TypeScript `npx tsc --noEmit` trong `source/`: PASS.
- Đồng bộ standalone cockpit/island và Pages build: PASS.
- Bộ Node: **56/62 PASS**; sáu mục báo đỏ được liệt kê bên dưới, không bị skip hoặc đổi thành expected failure.
- `tests/cockpit-audiences.mjs`: PASS ba thứ tự tuyển chọn, xen kẽ, ID cinematic riêng, readiness có xác thực, bỏ pylon và các invariant cinema.
- `tools/browser/cockpit-audiences.cjs`: PASS chuyển đủ ba mode, đi dự án bằng physical action, 14 association thật từ dashboard GLB, readiness 47%, dọn player, glyph ký hiệu cục bộ.
- Gameplay Heroes trong fixture sử dụng đúng **1920 × 1080**, không bản nén thay thế. Các lượt đo có 0–3 dropped frames trên khoảng 113–150 decoded frames; đây là phép đo Chromium sandbox, không phải cam kết FPS phần cứng.
- Lượt cockpit thật trước bản font cục bộ: intro đủ 6 phần, UX mặc định, hướng dẫn 3D; phim Heroes 1920×1080, khoảng 11 giây/266 decoded frames, 1 dropped frame, 0 stall. Có lỗi CDN font được chẩn đoán và sửa như trên.
- Có một lượt chạy lại timeout chờ video; lượt chẩn đoán cuối sau sửa font đã PASS: cockpit đủ 6 phần, không page error/font resolver ngoài, Heroes **1920×1080, 14.62 giây, 354 decoded frames, 0 dropped, 0 stall**. Script tái lập: `tools/browser/cockpit-full-quality.cjs`. Không dùng một lượt PASS để hứa FPS trên GPU phần cứng hoặc phủ nhận timeout đã quan sát.
- `tools/browser/cinema-native-playback.cjs`: PASS đổi trực tiếp 12 vị trí ghế rồi đứng dậy, sáu clip native gốc autoplay, một decoder đang chạy, resume giữ selection, cleanup. Request multipart bị abort khi cleanup là hành vi dự kiến.
- `tools/browser/spatial-first-paint.cjs`: PASS, CSS bị trì hoãn không làm lộ trang phẳng.
- `tools/browser/hex-cinema.cjs`: PASS, mask cũ `[8192,6936,4476,704,0]`, mới bù tương ứng; tám tâm thẻ programme đều pick đúng.
- Kiểm tra visual Robot/Station trên GPU phần cứng, touch thực tế, long soak, và chính sách Drive ngoài sandbox: chưa nghiệm thu.

### Sáu hợp đồng cũ báo đỏ

1. `hx9-exit-rules`: test giả định exhibition luôn là data URL trong import map, trong khi bản hiện tại là ESM file thật.
2. `hx9-panel-keys`: kỳ vọng nút overlay đóng kiểu cũ và biểu thức Escape cũ.
3. `hx9-pointer-contract`: fixture không cung cấp `location.href` cho reading view hiện tại.
4. `hx9-screen-only`: yêu cầu các file scene/runtime trùng byte một commit cũ, không tương thích các sửa entry/controls đã được yêu cầu.
5. `product-live-previews`: còn đòi đường playable Soul-of-Hero cũ và chính sách iframe cũ.
6. `quick-portfolio`: còn đòi nút 2D bình thường trong entry, trái với yêu cầu không lóe/không đưa flat portfolio vào luồng thường.

Không lấy việc nhiều mục là hợp đồng cũ để công bố suite PASS. Cần rà lại từng hợp đồng, thay bằng invariant tương đương có ý nghĩa và chạy lại trước khi merge.

## Thông tin cần Khánh bổ sung

| Mục | Cần cung cấp | Không cần gửi lại |
|---|---|---|
| Que Quá Quao | Định vị hiện tại, khán giả, 2–3 quyết định sáng tạo đáng kể, ví dụ trước/sau hoặc ảnh/video muốn ưu tiên, KPI mới nếu có bằng chứng | Link kênh và mô tả/role đang có |
| BigBass Splash Ads | Link/file bản chính xác; xác nhận có phải clip `splashbass-exterior` hiện đang làm lightbox cinema hay không; brief, vai trò cá nhân, công cụ, quyền nhúng/rehost | Không cần viết README kỹ thuật |
| Heroes / SCAMMAZE trailer | Nếu muốn thêm chiều sâu: mục tiêu trailer, phần trực tiếp phụ trách, các quyết định về nhịp/hình/âm, ảnh timeline hoặc before/after | Hai link trailer đã có |
| APEX | Cho kết nối GitHub truy cập repo game `Khanh-glitch/APEX-CHAOS`, hoặc cung cấp route deep-link đã được kiểm chứng vào Newbot × Hunter | Không gửi mật khẩu/token; repo showcase không đủ để sửa menu game |
| Các phim khác | Chỉ bổ sung kết quả/vai trò còn thiếu hoặc ảnh được phép công khai | Link VEINORA và Thanh Âm Của Hòa Bình đã có |

Tra cứu Drive theo tên BigBass/VEINORA/hòa bình không tìm thấy thêm file trong phạm vi app được cấp quyền. Nguồn Thanh Âm đã xác nhận từ catalogue cinema hiện có; không đoán BigBass chỉ từ tên asset.

## Chèn nội dung nhanh

`assets/immersive/src/project-dossiers.js` là lớp content-only. Mỗi project ID nhận override `summary`, `role`, `points`, `outcome`, `image`, `source`, `embed`, bản `en`, và `dossier.sections` gồm `title/body/image/caption`. Renderer đã hỗ trợ các section ảnh/chữ, không cần sửa camera hoặc dựng lại giao diện khi nội dung được bổ sung.

Sau khi cập nhật: sync standalone, build Pages, typecheck và chạy các kiểm thử audience/cinema. Không tự bật APEX direct-match chỉ vì đã có nhãn nút mới.
