# Nút cockpit dễ thấy & link theo vai trò

## Theo phản hồi ảnh chụp

- Các keycap vật lý có mặt sáng không phụ thuộc đèn cảnh và chữ xanh đen tương phản cao; không còn chỉ là chữ trắng nhỏ trên nút tối.
- Màu chức năng: **01 xanh ngọc**, **02 xanh dương**, **03 tím**, **đảo vàng**, **lùi/tiến trắng**. Số/ký hiệu vẫn luôn có để không buộc khách phân biệt chỉ bằng màu.
- Hover làm sáng đúng một nút và nở viền riêng; con trỏ chuyển pointer. Màn đang focus có viền nhấn riêng.
- Từng bước hướng dẫn làm pulse đúng nhóm nút được giải thích. Reduced-motion giữ highlight tĩnh.
- Hướng dẫn vẫn là mesh/text 3D: có nền tối gần đục, chữ normal blending thay vì hòa sáng với nền sao; vị trí/kích thước tính theo frustum hiện tại nên không bị cắt ở góc trái khi camera đổi màn.
- Giới hạn plate 78% chiều ngang, tối đa 980 px; chừa mép trên 24 px, kiểm tra các tỷ lệ landscape/portrait. `H` xem lại. Version mới hiển thị hướng dẫn một lần nữa cho khách đã xem bản cũ.
- Chuyển nhãn tiến độ xuống dưới thanh vàng để tránh dầm canopy che chữ.

Không thay GLB, giảm DPR, độ phân giải phim hoặc chất lượng renderer.

## Link public sau khi merge và Cloudflare deploy thành công

| Vai trò | Link |
|---|---|
| UX Creator | https://menniverse.pages.dev/ux-creator |
| Game Product | https://menniverse.pages.dev/game-product |
| Video Editor | https://menniverse.pages.dev/video-editor |

Trang gốc vẫn mặc định UX Creator. Các đường dẫn dùng redirect 302 tới root với `?for=ux`, `?for=product`, `?for=editing`; hỗ trợ cả dấu `/` cuối. Vì redirect trước khi tải app nên không có lỗi đường dẫn tương đối cho model, vendor hoặc iframe.

- Nguồn chung: `config/audience-routes.json`.
- Pages build tạo `_redirects`; preview server dùng cùng cấu hình.
- Tham số vai trò, dự án và ngôn ngữ được chuyển tiếp cả trong early shell lẫn iframe phục hồi, tránh retry làm mất vai trò.
- Đây là cấu hình cho cùng site Pages, không tạo ba project Cloudflare riêng. Chưa tuyên bố các URL đã deploy production.

## Kiểm tra

- Pages build, TypeScript và diff whitespace: PASS.
- `tests/cabin-affordances.mjs`: PASS màu/chữ/hover/pulse, khung hướng dẫn, redirect và chuyển tiếp query.
- `tests/cockpit-audiences.mjs`: PASS thứ tự các vai trò và các invariant hiện có.
- `tools/browser/cockpit-audiences.cjs`: PASS hover đổi sáng riêng trên mesh thật, chỉ nhóm nút của bước hướng dẫn được nhấn, 14 nút thật, glyph cục bộ và phim gốc.
- `tools/browser/audience-links.cjs`: PASS cả 3 đường dẫn, dấu `/` cuối, giữ `lang=en` và role trên request cockpit đầu tiên; dùng fixture giao thức iframe, không phải 3 lượt tải toàn bộ GPU scene.
- Bộ tổng vẫn có sáu hợp đồng cũ đỏ như báo cáo trước; không phát sinh mục đỏ mới.

### Cockpit thật — bản sau cùng

- `tools/browser/cockpit-full-quality.cjs`, Chromium headless/SwiftShader, viewport **1024 × 640**: **PASS**, không có page error.
- Bản đầu kiểm tra phát hiện guide bị cắt do camera có view offset bất đối xứng. Đã sửa bằng `getViewBounds`, quaternion song song camera, đặt transform **trước render**, và bật opacity ngay khi replay; ảnh sau sửa cho thấy plate ở phía trên, không che ba màn hình.
- Hai góc guide chiếu lên NDC: `(-0.78, 0.3516)` và `(0.78, 0.9250)`, nằm trọn trong viewport. Kiểm tra nhiều tỷ lệ khác hiện mới là toán bố trí, không thay cho kiểm tra thiết bị thực.
- Phim Heroes giữ **1920 × 1080**; lượt cuối đo **335 frames, 2 dropped, 0 stalls**, thời điểm **13.9427 s**. Không hứa zero-drop trên mọi thiết bị; không re-encode/giảm chất lượng để đạt số đo.
- Evidence cục bộ (không đưa artefact vào Git): `.cache/keys-real-ship.log`, `.cache/redesign-real-ship.png`.

PR vẫn draft; chưa merge hoặc deploy. Các thiếu hụt dữ liệu APEX/BigBass, kiểm tra thao tác ghế rạp và thiết bị thật trong báo cáo trước vẫn còn mở.
