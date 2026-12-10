# Spotlight từng phím · Trụ sở · Đảo mini · Click to play

Bản này thay cách hướng dẫn dạng plate cố định trong báo cáo `CABIN_CONTROLS_AND_ROLE_LINKS_2026-12-10.md`. Chưa merge/deploy.

## 1. Hướng dẫn từng nút

- Luồng **15 bước**: 14 phím GLB thật và thanh tiến độ đảo. Mỗi phím có giải thích riêng, kể cả các phím tắt lặp lại dưới màn trái/phải.
- Bốn mặt phẳng 3D làm tối xung quanh một khoảng hở bám theo đúng phím đang giải thích. Chỉ phím đó lộ sáng; không bật sáng tất cả các keycap liên tục.
- Chú giải là Troika text/geometry 3D, có đường nối tới phím. Khung thay vị trí theo từng phím, lật trên/dưới và giới hạn trong viewport.
- **Quay lại / Tiếp / Bỏ qua**, `Esc` bỏ qua, `H` xem lại. Không có hẹn giờ tự chuyển bước. Native controls có nhãn hỗ trợ đọc màn hình và vòng Tab nội bộ; lời giải thích được thông báo qua live region.
- Trong hướng dẫn, tạm ẩn lớp DOM nội dung màn hình để nó không vẽ đè lên lời giải thích WebGL. Đóng hướng dẫn khôi phục nguyên trạng; không điều hướng qua portfolio 2D.
- Đã xử lý transform động sau bước tối ưu GLB đóng băng matrix; không để backing/viền trở thành mặt phẳng phủ kín màn hình. Cập nhật bố trí ngay khi đổi bước, không chỉ chờ GPU frame tiếp theo.
- Nhãn tải đảo rút thành **`ĐẢO · 47%`**, lúc hoàn tất **`ĐẢO · 100%`** màu xanh ngọc, có khoảng thở dưới thanh vàng. Con số vẫn nhận từ trạng thái chuẩn bị thật.

## 2. Chữ ở trụ sở

- `PanelText` đo **blockBounds thực sau font shaping** để giới hạn cả chiều rộng lẫn chiều cao. Không chỉ đặt `maxWidth` rồi để các dòng tiếp tục tràn xuống dưới.
- Bảng thông tin vòng trên có backing phẳng ở phía trong cung tròn. Toàn bộ mặt chữ nằm trong lòng vòng, tránh hai đầu chữ bị chính mặt trụ cong che.
- Phân cấp lại cỡ chữ/khoảng cách của tiêu đề, nội dung, nhãn sàn và kiosk; tăng diện tích mặt kiosk, đặt chữ phía trước mặt kính/nút để tránh z-fighting/xén dấu tiếng Việt.
- Giữ font cục bộ có đủ glyph tiếng Việt. Các nút HTML mới dùng cùng họ chữ của trang.

## 3. Đảo mini trên bàn

- `IslandMiniature` lấy trực tiếp đối tượng trong nhóm **`menniverse-island-source`** gồm Platform và toàn bộ Exhibits. Không dựng một bộ công trình gần giống từ tọa độ biểu tượng.
- Dùng tỉ lệ đồng nhất **1.72 / 60 = 0.0286666667**, không bóp chiều cao. Chia sẻ hình học, texture và surface material, skeleton, instance data và morph data; cập nhật transform/visibility/layers theo bản gốc.
- Bao gồm mesh, instanced/skinned mesh, line, points, sprite. Shader kích thước điểm được nhân cùng tỉ lệ vì `gl_PointSize` không tự theo scale của model; không biến bụi sáng thành những đốm khổng lồ che đảo mini. Không thay đổi vật liệu/độ phân giải của đảo gốc.
- Không nhân đôi game logic, audio, video decoder hoặc Hit registry; không sao chép mô hình mini vào chính nó. Tài nguyên chia sẻ không bị dispose khi tháo bản mini.
- Mặt bàn thấp hơn để chứa **nguyên phần đáy đảo**: mặt đảo mini ở y=1.48, đáy gốc -26 m sau scale nằm khoảng y=0.735, phía trên kính bàn y=0.575. Không cắt đáy hoặc nén model để nhét vào bàn.
- Marker chọn công trình vẫn tương tác được. Hình học mini giữ bố cục gốc; chưa coi đây là chứng minh hình ảnh toàn cảnh giống từng pixel trên mọi thiết bị (ánh sáng/góc nhìn/effect world-space cần review thực tế).

## 4. Chọn phim rồi bấm phát

- Chọn phim trong rạp chỉ đặt `pendingFilm`; chưa mount phim được chọn vào player.
- Cả phim nội bộ và Drive đều có poster/tên phim cùng nút **`▶ CLICK TO PLAY · BẤM ĐỂ PHÁT`**, kèm **Chọn phim khác**. Sau click, nút bị khóa và báo đang mở để tránh bấm lặp.
- Phim Drive mở player gốc, bỏ giả định `autoplay=1` sẽ hoạt động; có chỉ dẫn rõ **bấm ▶ trong trình phát Drive**. Không hứa có thể điều khiển hoặc vượt chính sách của iframe khác origin. Chỉ dẫn nằm phía trên, không che thanh điều khiển ở đáy player.
- Phim nội bộ tiếp tục dùng original-quality VideoTexture/media gốc sau hành động Play, không re-encode.
- Cockpit dùng cùng nhãn Click to play; có lời nhắc khi mở khung Drive. Chọn dự án vẫn không tự phát phim.
- Đặt lớp Play đúng mặt màn chiếu ngay khi mount, không đợi một GPU frame có thể đang bận. Giữ nguyên aspect màn hình và quy tắc click phim đang chạy là resume, không đổi kênh.

## Kiểm tra và giới hạn

| Kiểm tra | Kết quả |
|---|---|
| Pages build, TypeScript, `git diff --check` | PASS |
| cabin-affordances, cockpit-audiences, cinema-seat-contract, portfolio-media-contract | PASS; hợp đồng hướng dẫn/play được cập nhật theo hành vi mới |
| Browser cockpit-audiences | PASS 14 phím, hover/highlight riêng, readiness 47%, thứ tự vai trò và phim gốc 1920×1080 |
| Cockpit đầy đủ 1024×640 | PASS đủ 15 bước, bounds chú giải, kết thúc, replay và Skip, không page error |
| Browser Station/Cinema fixture | PASS 38 vùng chữ nằm trong giới hạn; 350 đối tượng render trong cảnh kiểm tra dùng geometry/surface material gốc; không đệ quy |
| Cinema-only browser | PASS chọn trước/phát sau cho Drive và native, chưa có iframe Drive trước click, trở lại danh sách |
| Bộ verify-all | Vẫn 6 hợp đồng cũ chưa qua: exit-rules, panel-keys, pointer-contract, screen-only, product-live-previews, quick-portfolio. Không phải bộ xanh hoàn toàn |

### Không phóng đại kết quả

- Browser kiểm tra trụ sở là cảnh cô lập gồm Platform, Station và Cinema, **không phải** ảnh kiểm chứng mọi công trình trong toàn đảo production. Cơ chế mini production duyệt toàn bộ nhóm đảo thật, nhưng chưa có visual diff toàn cảnh/thiết bị thật để khẳng định “100%”.
- Drive được chặn bằng fixture giao thức trong bài browser; bài đó kiểm chứng giao diện/URL/lifecycle, không kiểm chứng quyền truy cập hay phát video từ máy chủ Drive thật.
- Bài cockpit đầy đủ dùng Chromium headless/SwiftShader. Lượt đo sau luồng hướng dẫn giữ 1920×1080, **310 frames / 29 dropped / 2 stalls**, time 12.7886 s. Lượt fixture nhẹ riêng là **147 frames / 2 dropped**. Không dùng số đo nhẹ thay số đo toàn cảnh và không tuyên bố zero-drop.
- Các lần QA đầu đã phát hiện static-matrix và DOM che chữ, cùng độ trễ đặt lớp Play; đã sửa và chạy lại. Bộ tổng hợp Station/Cinema PASS trước chỉnh cuối về hạ mặt bàn và giữ layers/sprite/instance metadata; chỉnh cuối qua build/typecheck/static checks, chưa có lượt đo FPS phần cứng.
- Không giảm render quality, DPR, chất lượng phim hay độ phân giải texture của đảo/cockpit. Chưa merge/deploy; các acceptance gap APEX/BigBass, kiểm tra ghế vật lý và thiết bị thật trong báo cáo trước vẫn còn mở.

Evidence cục bộ không đưa Git: `.cache/tour-real-ship.log`, `.cache/tour-audiences.log`, `.cache/station-cinema-review.log`, `.cache/cinema-play-action.log`, `.cache/tour-suite.log`, `.cache/redesign-real-ship.png`, `.cache/station-miniature-review.png`, `.cache/station-miniature-top.png`, `.cache/cinema-click-to-play.png`.
