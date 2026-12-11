# Điện thoại — làm lại theo đúng yêu cầu

Bản này thay thế cách sửa điện thoại ở đợt audit trước. **Không dùng thẻ giới thiệu hoặc nút “Thử ứng dụng” để thay preview đang xoay.** Các sửa khác của cockpit/đảo được giữ nguyên.

## Hành vi hiện tại

- Sau khi tiếp đất, đến gần Product Lab sẽ tự tải **trang web thật trên mặt kính** của MathPath, MENNIVERSE, Ragnarok và APEX. Carousel vẫn xoay như trước; không cần chọn rồi mới có preview.
- Bấm trực tiếp mặt kính để giao thao tác cho trang đang hiện. Không có bước Hồ sơ → Thử ứng dụng chen giữa.
- Thoát trả quyền cho đảo; **iframe vẫn được giữ nguyên**, không bị dỡ thành thẻ chữ. Trạng thái nhập/chơi không bị reset chỉ vì đóng chế độ tương tác.
- Preview thụ động không nhận click/Tab của người dùng. Có thêm kiểm soát focus thực tế vì `inert`, `tabIndex=-1` và `pointer-events:none` không chặn tuyệt đối việc tài liệu con tự gọi `focus()`.
- Khi một app đang được chọn, preview khác không được giành bàn phím. Đóng từ app đưa focus ra canvas, lấy lại pointer lock hoặc drag-look. Có nút thoát ở document ngoài vì Escape trong iframe khác origin không luôn truyền ra ngoài.
- Không thay model, độ phân giải render, shader, bóng, postprocessing hoặc chất lượng nguồn media. Khi đọc dossier native, DOM preview tạm ẩn để không che chữ 3D, nhưng vẫn giữ nguyên tài liệu đang chạy.

## Các nguyên nhân cụ thể đã sửa

1. **Chỉ tạo iframe sau khi chọn:** khiến điện thoại không còn là live preview trước tương tác. Điều kiện render đã trở lại phụ thuộc tiếp đất/khoảng cách, không phụ thuộc `liveApp === i`.
2. **Co màn hai lần:** `Html transform` vốn đã đổi CSS px theo `distanceFactor / 400`, nhưng mã cũ còn nhân `scale={0.00394}`. Với mặc định distanceFactor 10, một màn rộng 360 px chỉ còn khoảng 0,03546 m trước scale của điện thoại, thay vì 1,42 m. Bản sửa dùng `distanceFactor={400 * 1.42 / 360}`, không nhân scale lần nữa. Browser kiểm tra matrix CSS3D thực tế so với world scale, không chỉ đo chiều rộng layout 360 px.
3. **Nhúng nhầm repository:** GitHub repository không phải app để nhúng. README công khai của `Khanh-glitch/RAGNAROK-THE-LAST-ISLAND` trỏ tới **https://soul-of-hero.vercel.app/**. Fetch ẩn danh trả menu “RAGNAROK THE LAST ISLAND”, chọn ngôn ngữ và điều khiển Enter/Esc. Điện thoại dùng URL build đó; không khôi phục đường release GitHub Pages cũ hoặc repo private.
4. **Focus trong browsing context con:** test tái hiện được preview thụ động lấy focus dù có inert. Có đường trả focus về đúng owner; xử lý cả trường hợp BODY bị active sau khi iframe ẩn cố lấy focus.

EventFlow vẫn chưa có URL bản web được xác nhận trong dữ liệu hiện có, nên chỉ mục này giữ thông báo trung thực/hồ sơ. Không tạo preview giả cho một app chưa có nguồn.

## Kiểm chứng và giới hạn

- TypeScript `--noEmit`, standalone sync và Pages build: PASS.
- Các test tập trung về live preview, catalog, provenance, spatial UX: PASS.
- [Browser log](browser-results.log) ghi rõ nguồn iframe, kích thước vật lý CSS3D và các kiểm tra điều khiển. Bài kiểm tra input dùng tài liệu QA **gắn nhãn rõ “NOT THE LIVE APPLICATION”**, chỉ để kiểm tra xoay/scale, ownership và giữ trạng thái; không phải chứng cứ app thật đã load thành công.
- Browser có một lượt `--real-network` không thay response từ app. Xem [network-attempt.json](network-attempt.json). Sandbox chặn kết nối các domain app bằng `net::ERR_CONNECTION_CLOSED`, nên **chưa chứng nhận app thật hiển thị đầy đủ hoặc cho phép iframe trên trình duyệt ngoài sandbox**. Fetch trang thành công không thay thế được kiểm tra iframe này.
- Các ảnh `*-QA-fixtures.png` là ảnh kiểm tra kỹ thuật có nhãn, không phải ảnh portfolio hoàn thiện. `real-network-attempt.png` ghi lại lượt thử mạng thật bị giới hạn, không được dùng để tuyên bố đã sửa mọi nguyên nhân màn đen.
- Full suite còn các bài lỗi cũ; xem `static-suite-summary.txt`. Không tuyên bố toàn bộ suite xanh.

**Preview sản phẩm:** cổng 4187, dùng URL app thật, không inject fixture. Fixture chỉ tồn tại trong script kiểm tra browser. Chưa push/merge/deploy các sửa này.
