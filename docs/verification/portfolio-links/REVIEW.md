> Cập nhật: chủ dự án đã cho phép thay sáu tham chiếu RIPPLE bằng repo. Đã áp dụng chính sách thay đúng sáu URL và đồng bộ README mới; xem ../readme-upstream/REVIEW.md. Các số liệu kiểm kê bên dưới thuộc lần audit trước, không chứng nhận toàn bộ liên kết mới trong README.

# Báo cáo link portfolio — 2026-12-10

## Kết luận
Đã lập inventory 112 URL (106 literal + 6 video sự kiện sinh từ ID), gắn vị trí xuất hiện và bằng chứng vào `inventory.json`; bảng đọc nhanh ở `DETAILS.md`. **Chưa thể kết luận tất cả link hoạt động đúng.** Còn 32 URL media/hạ tầng/tài liệu chưa kiểm tra mạng, các mạng xã hội bị giới hạn và quyền xem Drive công khai chưa chứng minh.

## Kết quả đã xác minh
- 32 URL khớp nội dung đích (app, video, hồ sơ và tài liệu chính thức). Không đồng nghĩa mọi chức năng/gameplay/iframe hoạt động.
- 15 URL GitHub truy cập được; mức xác nhận là reachable, không nâng thành kiểm định nội dung mọi tệp.
- 15 URL Drive tồn tại/đúng tên qua kết nối có quyền. Chưa kiểm tra truy cập ẩn danh.
- 6 URL RIPPLE trả 404 thực qua anonymous GET.
- 2 fetch thất bại, 4 bị giới hạn truy cập: chưa đủ bằng chứng gọi là link chết.
- Các URL còn lại được phân loại riêng: deployed cũ, nội dung liên quan nhưng chưa đúng chính xác, namespace, mẫu localhost, URL builder và provider origin.

## Sáu tham chiếu RIPPLE bị hỏng
Dưới `https://github.com/Khanh-glitch/RIPPLE/blob/main/`:
1. `SOURCES.md`
2. `docs/physics-3d-integration.md`
3. `docs/revision2-verification.json`
4. `docs/sfx-asmr.md`
5. `docs/showcase/portrait/README.md`
6. `scripts/solutions/`

Các URL nằm trong bản nhập `assets/immersive/portfolio/deck/full-readme-ripple.json` và `full-readme-ripple-vi.json`. Đính chính sau khi truy vết runtime: `readme-reader.js` ghép tên file động qua `documentFor(key)`, nên hai file full-readme được tải khi mở README RIPPLE ở màn hình 03. Sáu link là tham chiếu bấm được trong README, không phải nút mở game. Tìm kiếm literal trước đó đã bỏ sót đường tải động này. Giữ nguyên provenance, chưa đoán URL thay thế hoặc lặng lẽ đổi sang trang chủ.

## Sai/nghi ngờ ngữ nghĩa và giới hạn
- Hằng DRIVE_PORTFOLIO trỏ thư mục tên VNGenius_PromptToPlay; chưa thấy dùng. Không coi đó là thư mục portfolio tổng đã xác nhận.
- `soul-of-hero.vercel.app` trả nội dung RAGNAROK/VEYRA: tên miền legacy, không tự kết luận sai game chỉ vì hostname.
- Bài NLĐ liên quan lễ khai mạc và chương trình nhưng chưa chứng minh trùng chính xác tên tiết mục. PLO/NLĐ có chuyển hướng; xem bằng chứng từng URL.
- Heroes OnRender và UEH youth fetch lỗi: chưa chẩn đoán được cold-start/mạng/quyền truy cập.
- Facebook/TikTok profile hạn chế: không gọi là link chết.
- Sáu YouTube sự kiện có tiêu đề/nội dung công khai phù hợp; chưa chứng minh player nhúng được phép phát.
- Website menniverse đang deploy vẫn chứa nội dung cũ; thay đổi nhánh local chưa được deploy.

## Còn cần kiểm tra
32 URL chưa network-certified, public sharing của Drive, mở app/nhúng và route tương tác thực, mạng xã hội bằng phiên trình duyệt phù hợp. Không suy diễn HTTP 200 thành đúng chức năng, và không thay link khi chưa có nguồn đích xác đáng.
