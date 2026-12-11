# HX—9 loader / crosshair preview — kết quả lượt triển khai này

**Trạng thái: triển khai một phần; chưa hoàn tất toàn bộ yêu cầu.** Chưa push, merge hoặc deploy. Nhánh: `arena/296abea3-kh-nh-port`.

## Đã thay đổi

### Loader và nút vật lý

- Ẩn strip vàng cũ ở node 233; bỏ text/fill được gắn thêm vào strip. Bỏ thanh charge trong painter destination cũ.
- Dùng **màn canopy có sẵn, screen 5**, hiển thị duy nhất **ĐẢO + phần trăm**; không dựng thêm màn. Texture 1024×448, light animation 30 Hz; không giảm chất lượng render, model, texture hoặc video của thế giới.
- Vùng vàng là ánh sáng gradient bán trong, giới hạn bởi tiến độ thật được parent báo về; có vệt sáng chạy trái → phải. Chữ sáng trên đuôi ánh sáng tối, đổi sang mực tối dưới mép sáng để tránh chữ tối chìm trên nền tối.
- Bấm ĐẢO/J quá sớm: canopy nháy cam/đỏ, phát file voice đã cung cấp. **Không xếp hàng tự bay khi ready**; khách cần chọn khởi hành lại.
- Voice gốc được lưu nguyên byte tại `assets/immersive/audio/island-still-loading.mp3`, 74.046 byte. SHA-256: `3f3a2e6392b34aea990864de3d4b47d1f7804ad44b006e161829549e17ad794c`.
- Chữ/số trên keycap: tăng kích thước, SDF glyph 128, tăng sáng nền và giữ tương phản chữ tối; không dùng giảm render quality để che mờ.

### Vòng preview và quyền điều khiển

- Vòng quay theo vận tốc góc cố định, **không dùng góc từ vị trí khách để quay đuổi theo**.
- Chỉ dừng khi chọn rõ một kính. Đi cách vị trí chọn hơn 2,5 m thì bỏ chọn và quay tiếp. Đảo mắt/bob nhẹ không phải điều kiện thả.
- Không đổi hướng từng máy theo người xem. Thân máy và mặt kính cùng đúng hướng:

| Nội dung | Thân/kính | Nguồn hiện tại | Giới hạn còn lại |
|---|---|---|---|
| Heroes Assemble | Ngang | Gameplay gốc `deck-heroes-duel.mp4` | Chưa tìm thấy bản playable công khai; **video không phải game chơi được** |
| RAGNAROK | Ngang | `https://soul-of-hero.vercel.app/` | Chưa xác nhận nhúng/render/gameplay hoặc bridge |
| RIPPLE | Dọc | `https://ripple-menden.vercel.app/` — homepage của repo | Chưa xác nhận nhúng/render/gameplay hoặc bridge |
| MathPath | Dọc | `https://mathpath.mencan308.workers.dev/` | Đã sửa phần khung nhúng phía portfolio; **chưa xác nhận lỗi bên trong app đã hết** |
| APEX CHAOS | Dọc | `https://apex-chaos.pages.dev/` | Chưa xác nhận nhúng/render/gameplay hoặc bridge |

- Viewport khai báo ngang 740×360, dọc 360×740. Bỏ toolbar DOM vốn lấy mất chiều cao app; MathPath nhận đủ viewport dọc, không đổi kích thước physical projection sai tỉ lệ.
- Chọn/đóng app không gọi `exitPointerLock`, không chuyển free mouse, không focus iframe; giữ look và WASD. Không còn thanh recovery DOM yêu cầu con trỏ.
- Nút **Thả preview / Bản gốc** nằm trong không gian, có Hit target qua tâm ngắm. Mở bản gốc là thao tác rõ ràng rời sang tab của trình duyệt, **không được tính là tương tác app bằng tâm ngắm trong đảo**.
- Iframe chỉ nhận click nếu nó gửi xác nhận `ORBITA_SPATIAL_READY` đúng `contentWindow` và đúng origin. Gói click có tọa độ chuẩn hóa. **Chưa có bằng chứng bốn app thật đã triển khai giao thức này.** Bridge hiện chỉ là điểm tích hợp click phía portfolio, không phải hệ điều khiển game/text input hoàn chỉnh.

### Các màn khác

- Console ở **trạm trung tâm**: nội dung hồ sơ thay ngay trong kính của console đã chọn; giữ nguyên vị trí/hướng console, không mở thêm slab trước camera. Hai console còn lại không bị giấu toàn bộ.
- Mini Cinema: bỏ lệnh nhả pointer lock tự động. Phim native vẫn có Hit phát trên projector. Điều khiển gốc của Drive chưa có bridge, không được coi là đã giải quyết.
- HEX: nút trong thế giới gọi retry/resume qua API YouTube có sẵn thay vì nhả chuột hoặc tạo nút recovery DOM. Chưa chạy lại trọn hành trình HEX/phim ở lượt này.

## Chưa xong — không được ghi là đạt

1. **Một màn có sẵn trên toàn đảo, trừ FOH:** mới chuyển console trung tâm. Global `EditorialDossier` vẫn có nhánh đặt trước camera khi không được cấp original surface. Các luồng E/hồ sơ tại Orb, Piano, Rubik, Robot/showcase, VNG, Cinema, Product Lab pedestal và Beacon cần được chuyển tiếp sang màn tương ứng. Không xóa hồ sơ để giả vờ đã loại popout.
2. **Heroes playable:** cần source/bản build thật hoặc liên kết chơi được. Không thay bằng game giả và không gọi video là live app.
3. **Tâm ngắm trong app khác origin:** cần sửa/hỗ trợ từ app gốc cho click, drag, wheel, keyboard/text và phản hồi. Không thể lấy quyền điều khiển cross-origin bằng synthetic event ở parent; không dùng tự nhả chuột làm đường vòng.
4. **MathPath thực tế:** chỉ xác nhận sửa viewport/ownership ở portfolio. Cần app truy cập được và tái hiện lỗi trước khi kết luận đã sửa hoàn toàn.
5. Các luồng Cinema/Drive, HEX/YouTube và single-screen ngoài trung tâm cần browser acceptance tiếp. Chưa chứng nhận trải nghiệm phần cứng người dùng/mobile/deploy.

## Kiểm thử

### Build và static

- TypeScript `npx tsc --noEmit`: PASS.
- Đồng bộ embedded island, HX—9 runtime và build Pages: PASS.
- `git diff --check`: PASS.
- Các test cập nhật theo yêu cầu mới: `product-live-previews`, `canopy-readiness`, `project-reliability`, `hx9-spatial-projection`, `hx9-recruiter-screens`, `portfolio-media-contract`, `spatial-ux`, `drive-overhaul-integration`, `overhaul-spatial-contracts`: PASS.
- Test artwork vẫn khóa byte của năm painter gốc không đổi; chỉ canopy/destination loader được phép thay. Không thay toàn bộ hash baseline để bỏ qua thay đổi hình ảnh ngoài phạm vi.
- Toàn suite `verify-all --skip-build`: **64 PASS / 5 FAIL**, exit 1. Không gọi cả suite xanh. Năm lỗi vẫn là `hx9-exit-rules`, `hx9-panel-keys`, `hx9-pointer-contract`, `hx9-screen-only`, `quick-portfolio`; chi tiết ở [static-suite.log](static-suite.log).

### Browser: loader thật, readiness kiểm soát để kiểm thử

Harness: `tools/browser/canopy-readiness-review.cjs`.

- Chạy cockpit runtime thật ở URL standalone, ép **readiness 37% chỉ trong test**. Đây không phải tiến độ đo trên production.
- Chụp texture canopy và cảnh cockpit; tín hiệu J thật phát warning, fetch MP3 local HTTP 200, jump giữ `idle`; không có page error.
- Texture 1024×448; sample pixel trái sáng hơn phải, xác nhận ánh sáng giới hạn theo tiến độ trong ca này.
- Lần thử qua parent island có một rerun mất `.hx9-app` trong lúc hai phiên WebGL software chạy đồng thời; chưa có đủ bằng chứng xác định nguyên nhân. Kết quả PASS cuối của loader là **standalone cockpit**, không thay thế kiểm thử handoff cockpit→island đầy đủ.
- Bằng chứng: [canopy-controlled-37.png](canopy-controlled-37.png), [canopy-controlled-warning.png](canopy-controlled-warning.png), [cockpit-controlled-readiness.png](cockpit-controlled-readiness.png), [canopy-browser.log](canopy-browser.log).

### Browser: vòng quay / input trong island components thật

Harness: `tools/browser/crosshair-preview-review.cjs`.

- PASS: quay tự động; chọn bằng **trusted pointer-lock gesture + ray click kính thật** giữ lock; chỉ selection dừng vòng; giữ W đi xa thì thả và quay tiếp; lock vẫn còn.
- PASS: registry đúng năm nội dung/hướng; khai báo viewport 360×740 và 740×360; không recovery overlay; iframe giữ mounted khi chọn/đóng; console reader bám original station screen thay vì camera.
- Bản fixture dùng trang QA **ghi rõ không phải nội dung app thật**. Không chứng nhận render hoặc thao tác trong app gốc. Screenshot được chú thích QA để tránh nhầm: [fixture-crosshair.png](fixture-crosshair.png).
- Bản không mock cũng PASS cùng cơ chế world/input; **không phải PASS gameplay**. Xem [real-network-browser.log](real-network-browser.log).
- Thử kết nối riêng không mock: **cả bốn URL trả `net::ERR_CONNECTION_CLOSED` từ sandbox**. Không kết luận bốn website hỏng với khách thật. Xem [direct-network-attempt.json](direct-network-attempt.json).

## Voice và thoại

Danh mục đầy đủ theo từng sự kiện/công trình, ưu tiên, điều kiện tránh spam và thoại Việt/Anh nằm tại **[docs/VOICE-PLAN.md](../../VOICE-PLAN.md)**. Chỉ file loading do người dùng cung cấp được tích hợp trong lượt này; những câu còn lại là đề xuất, chưa tạo/thu hoặc gắn vào runtime.
