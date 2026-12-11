# Cockpit: hướng dẫn 3 nhóm · HQ theo FOH · Play của Drive

> Superseded after visual review: see [Contextual spatial UI redesign](../design/CONTEXTUAL_SPATIAL_UI_REDESIGN.md). The FOH-hardware interpretation below is historical, not the current design.

Revision ngày 10/12/2026, thay thế thiết kế 15 bước đã bị người dùng từ chối. Chưa merge/deploy. Kết quả cũ của hướng dẫn 15 bước **không** được dùng làm bằng chứng cho bản này.

## Sáu chỉnh sửa

### 1–3. Hướng dẫn ngắn, nằm trong cockpit, không khóa dự án

- Ba nhóm: **ba màn hình**, **duyệt/xem tác phẩm**, **khám phá đảo**. Không giải thích riêng 14 phím lặp lại.
- Một thiết bị 3D có vỏ, viền, mặt chìm, chữ Troika và ba keycap raycast thật. Neo vào thanh điều khiển của cockpit; dùng perspective/depth test của cảnh. Không có mặt phẳng đen phủ viewport, canvas lời nhắc hay CSS ẩn màn dự án.
- Dùng ánh sáng cockpit và gain shader bầu trời để giảm sáng môi trường; mặt guide/chữ tự sáng. Không giảm DPR, texture, chất lượng video hay render resolution.
- Bỏ guard chặn thao tác dự án trong lúc hướng dẫn. Browser đã chọn RIPPLE trên màn thật trong khi guide vẫn mở.
- Chỉ hoãn **auto-zoom lần đầu** trong lúc guide mở để nó không chạy ra khỏi khung nhìn khi app tự đưa camera tới màn 02. Manual focus/keyboard và nội dung vẫn hoạt động. Vì guide là vật thể trong cảnh, người xem chủ động nhìn sang màn khác có thể nhìn ra ngoài guide; không biến nó thành HUD bám camera.
- Nút 3D Quay lại / Tiếp / Bỏ qua; `H` xem lại, `N` bước tiếp, `Esc` kết thúc. Có nav/live region ẩn thị giác cho công nghệ hỗ trợ. Trạng thái phiên mới `menniverse-cabin-instrument-v4`.
- Readiness giữ số thật `ĐẢO · N%`, đủ 100% chuyển xanh ngọc.

### 4. Drive: không còn Play trung gian

- Chọn phim Drive trong cockpit/rạp đưa **trình phát Drive gốc** lên mặt màn hình ngay. Không có poster gate hay nút “Click to play” tự tạo để rồi đòi bấm thêm lần nữa.
- Nút Play người xem bấm là nút **bên trong iframe của provider**. Không giả lập click xuyên origin, không hứa iframe sẽ tự phát nhờ tham số URL.
- Native media giữ hành động Play rõ ràng và file gốc. Play không đổi kênh.
- Khi ẩn cockpit, iframe được tháo, không vô tình remount trong `suspend`; quay lại dựng lại provider. Nút Tổng quan vẫn mở phần thông tin thay vì lặp lại player.
- Rạp nhường cursor cho controls của provider; quay lại programme lấy lại quyền điều khiển canvas.

### 5. HQ: console theo FOH, bỏ vệ tinh quanh bàn

- Bỏ sáu bảng vòng trên/kiosk cũ và các cột sáng/octahedron/marker vệ tinh thêm quanh bàn.
- Ba console mới **Creator / Explore / Connect** dùng trực tiếp `getArchMaterials` và `bevelBox` cùng hệ FOH: vỏ anodized slate, viền machined alloy, mặt kính tối #07121b, mặt nghiêng, vít, dải trạng thái, keycap nhô khỏi mặt kính. Không dán chữ phẳng lên backing cong.
- Chữ thật, font tiếng Việt cục bộ, phân cấp tiêu đề/nội dung/action và giới hạn cả chiều rộng lẫn chiều cao qua `PanelText`.
- Giữ thao tác chọn công trình trên mô hình, duyệt công trình và mở hồ sơ/liên kết gốc.
- Miniature dùng geometry/surface material và transform của đảo thật, giữ scale 1.72/60. **Không sao chép vành asteroid ngoài đảo** vào mô hình trên bàn; asteroid của môi trường full-size vẫn giữ nguyên. Không nhân đôi logic/audio/decoder.

### 6. Quyền sở hữu input

- Hủy drag và phím đang giữ khi đổi owner panel/app/pause/free-cursor, khi blur hoặc pointer-lock thay đổi.
- Chỉ một nhánh xử lý look: delta pointer-lock hoặc unlocked drag, không cộng cả hai.
- Panel/app đang giữ input thì không quay camera hay di chuyển người chơi bên dưới; các Hit của panel vẫn được phép tương tác.
- `pointercancel` chỉ kết thúc thao tác, không kích hoạt công trình. Khôi phục drag-look sau khi đóng drawer; kiểm tra acquire/reacquire pointer lock thật trong browser.
- Vẫn tuân thủ Escape/chính sách pointer-lock của browser; không cố giữ khóa khi người dùng muốn dùng provider hoặc rời trải nghiệm.

## Kiểm tra bản sửa

| Kiểm tra | Kết quả |
|---|---|
| TypeScript `source`, sync standalone/HX9, Pages build, diff whitespace | PASS |
| cabin-affordances / cockpit-audiences / cinema-seat-contract / portfolio-media-contract | PASS |
| Full delivered cockpit, `GUIDE_ONLY=1`, 640×400 | PASS 3 bước bằng click raycast thật, đổi dự án khi guide mở, hoàn tất/replay/Escape, không page error |
| Cockpit audience fixture, 1600×900 | PASS thứ tự vai trò, 14 phím, readiness 47%, nút provider trực tiếp, tháo/tạo iframe khi ẩn/hiện |
| Video gốc trong fixture nhẹ | 1920×1080, time 6.0567 s, 151 frames / 3 dropped; **không** phải FPS toàn cockpit |
| Station-only browser | PASS 32 vùng chữ trong bounds; 292 renderables trong miniature của cảnh cô lập, geometry/surface material chia sẻ, không đệ quy |
| Cinema-only browser | PASS Drive không có gate, bấm được nút trong provider fixture, quay về programme; native vẫn có Play |
| Player input browser | PASS free drag, đổi owner giữa drag, panel freeze/recovery, acquire/reacquire pointer lock thật và delta look |
| `verify-all --skip-build` | Còn **6 bài đỏ** như trước: hx9-exit-rules, hx9-panel-keys, hx9-pointer-contract, hx9-screen-only, product-live-previews, quick-portfolio |

## Giới hạn / lỗi QA được ghi nhận

- Drive được intercept bằng **protocol fixture**. Chưa xác nhận quyền truy cập và playback từ Drive thật. Không gọi việc mount iframe là “video đã phát”.
- Bài toàn cockpit có video ở lượt đầu không qua predicate playback: khi poll lại phim đã ở cuối (37.833333 s). Không dùng lượt đó làm đo hiệu năng hay tuyên bố zero-drop. Browser guide và media fixture được chạy tách, giữ nguyên chất lượng.
- Lượt Station+Cinema gộp timeout ở click native sau phần miniature/text/provider; các lượt Station-only và Cinema-only qua riêng. Không giấu timeout này bằng cách gọi bài gộp là PASS.
- Chromium headless có warp mouse delta theo cặp trái dấu trong pointer lock. Bài input kiểm tra look handler đã thay đổi yaw trên các sự kiện, không dùng tổng yaw cuối cùng sau warp làm thước đo. Chưa thay thế kiểm tra chuột/thiết bị thật.
- Ảnh Station kiểm tra Platform + Station + Cinema, không phải visual diff mọi công trình production. Chưa khẳng định miniature giống toàn đảo từng pixel hoặc trải nghiệm đạt “100%” trên mọi máy.
- Acceptance gap về APEX/BigBass và kiểm tra ghế vật lý/thiết bị thật từ báo cáo trước chưa được giải quyết ở revision này. Không bịa dữ liệu dự án/cá nhân.
- Không merge/deploy khi các kiểm tra/acceptance còn mở. PR35 vẫn draft.

Evidence cục bộ (không đưa Git): `.cache/grouped-guide.log`, `.cache/grouped-audiences.log`, `.cache/grouped-input.log`, `.cache/grouped-station-only.log`, `.cache/grouped-cinema.log`, `.cache/grouped-station.log`, `.cache/grouped-suite.log`, `.cache/grouped-cockpit.log`; ảnh `.cache/redesign-real-ship.png`, `.cache/station-miniature-review.png`, `.cache/station-miniature-top.png`, `.cache/cinema-provider-play.png`.
