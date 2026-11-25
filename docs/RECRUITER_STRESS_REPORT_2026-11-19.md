# Kiểm định portfolio MENNIVERSE dưới góc nhìn tuyển dụng

**Ngày kiểm định:** 19/11/2026  
**Phiên bản:** nhánh làm việc `arena/0a6994c7-kh-nh-port`, bản dựng `dist-pages` từ trạng thái làm việc tại thời điểm kiểm tra. Đây không phải xác nhận đối với một bản đã deploy.  
**Đối tượng:** HX—9, màn portfolio 2D được vẽ lên CanvasTexture thật, hồ sơ cơ bản, ứng dụng 2D tham chiếu và đảo 3D.  
**Kết luận:** **Chưa nên gọi là bản final tuyển dụng.** Ý tưởng và hiệu ứng tạo dấu ấn tốt; các tuyến nội dung và liên kết đã tồn tại. Nhưng đường vào chậm trên môi trường kiểm thử, chữ tại góc nhìn tổng thể rất nhỏ, hai repo không truy cập được ẩn danh, bản 2D có lỗi truy cập được công cụ phát hiện, và bản dựng đảo đang nhúng phiên bản Sky thiếu guard dừng khi tab ẩn. Các kết quả này cần xử lý hoặc xác minh trước khi gửi rộng rãi.

> Đây là bài kiểm tra mô phỏng hành vi nhà tuyển dụng bởi agent và các công cụ, **không phải** nghiên cứu với người tuyển dụng thật. Không có phỏng vấn người dùng, kiểm tra bằng thiết bị vật lý, hay kết luận tương thích mọi GPU. Thời gian đo trong Chromium headless dùng SwiftShader trên localhost không phải tốc độ của người dùng thật.

## 1. Mục tiêu, cách làm và ranh giới

Câu hỏi kiểm định: trong 30–60 giây, người xem có hiểu Khánh là ai, làm được gì, mở được minh chứng phù hợp và liên hệ được không? Nếu khám phá lâu hơn, trang có giữ được trạng thái, có đường hồi phục khi 3D không chạy và có thể dùng mà không cần chuột không?

Đã thực hiện:

1. Dựng lại site, chạy cổng dự án 40 kiểm thử; đo lần vào đầu với thiết lập mặc định, không tăng tốc chẩn đoán.
2. Kiểm tra màn hình CanvasTexture thật trong lab Three.js, raycast/UV, chọn bài, các nút nguồn nhạc/sự kiện, sequencer, game, timeline, các màn cockpit khác và bản 2D riêng.
3. Lặp 100 hành trình tổng hợp, 400 lần kích hoạt liên kết giả lập, 100 lần tương tác game, 100 lần pause/resume, 20 lần tạo/hủy surface. Đây là stress **lab**, không phải 100 phiên người thật.
4. Kiểm tra chế độ nhàn rỗi, startup/recovery và chuyển trạng thái hiển thị giả lập. Cố gắng kiểm tra cả đảo; xem kết quả chi tiết ở mục 3.
5. Chạy axe-core trên ứng dụng 2D desktop/mobile và trên hồ sơ cơ bản mobile; xem ảnh thực tế. Kiểm tra cấu trúc, nội dung, tình trạng nguồn và một số liên kết GitHub ẩn danh.

**Môi trường:** Chromium headless với ANGLE/SwiftShader, Linux, một tiến trình; viewport desktop 1280×800 hoặc 1440×900 tùy bài, mobile giả lập 390×844; phục vụ `dist-pages` trên localhost. Kiểm tra 2D dùng `prefers-reduced-motion: reduce`. Không sử dụng GPU hay điện thoại vật lý. Thuật ngữ “tab ẩn” bên dưới là thay getter `document.hidden`/`visibilityState` và phát `visibilitychange`, không phải chuyển tab hệ điều hành.

## 2. Chuyến đi của nhà tuyển dụng

### 0–30 giây: có biết ngay người này phù hợp vị trí nào không?

- **Điểm mạnh:** nhận diện không gian mạnh; tên lớn trên màn trung tâm; các màn khác có hồ sơ, vai trò và dự án. Nội dung thật hiện hữu, không chỉ là mô hình trang trí.
- **Rào cản:** ở ảnh cockpit desktop 1280×800, chữ mô tả trên các màn chiếm một phần rất nhỏ của viewport. Các gợi ý tương tác nhạt so với bối cảnh. Một người chưa biết phải rê/nhấn màn có thể không nhận ra nơi đọc hồ sơ hoặc cách tới dự án. Người đọc phải tự học ẩn dụ buồng lái trước khi đọc được thành tựu.
- Trong một lần đo mặc định, `DOMContentLoaded` mất **162 ms**, còn điều kiện `shipRendered` đạt sau **145,9 giây**. Đây là một phép đo SwiftShader trên localhost, **không** đại diện trải nghiệm GPU thật, mạng di động hay Core Web Vitals. Nó vẫn cho thấy đường chậm/không có tăng tốc cần được ưu tiên; tại lần đo này tùy chọn tải hiện diện, nhưng chưa chứng minh người mới sẽ tự tìm được nó.
- Bản 2D riêng trên viewport mobile cho thấy tên và fader nhưng không có phần tóm tắt nghề nghiệp trong vùng đầu: đoạn mô tả hero đang ẩn ở breakpoint nhỏ. Nhà tuyển dụng không nên phải đoán “một người, bốn tần số” nghĩa là vai trò gì.

![Cockpit thực tại viewport desktop, sau điều kiện shipRendered trong lần đo headless](audit-evidence/cockpit-desktop.png)
*Ảnh từ trình duyệt thử nghiệm; nhìn tổng thể trước khi tập trung vào màn. Không phải ảnh thiết bị thật.*

![Vùng đầu bản 2D trên viewport mobile giả lập](audit-evidence/2d-mobile.png)
*Vùng đầu bản 2D riêng: tên và hiệu ứng rõ, nhưng đoạn mô tả vai trò đang ẩn trên mobile.*

### 30–60 giây: có tìm và kiểm tra được công việc thật không?

- Màn 2D có các nút Spotify, lyric video, reel và các thẻ nguồn sự kiện phía trước mô phỏng. Trong kiểm thử UV, các vùng bấm trả đúng URL đã định; chọn bài không tự bật loop giả lập. Đây là kiểm tra **đích được yêu cầu**, không chứng minh dịch vụ ngoài mở được hay phát được.
- Bộ dữ liệu cockpit có **20 mục**, trong đó **17 mục có ít nhất một liên kết**, tổng **24 URL**. Đây là số mục trong dữ liệu, không đồng nghĩa 20 dự án độc lập hay 24 bằng chứng đã kiểm chứng.
- Một bản portfolio 2D trưng bày các lát cắt âm nhạc/sự kiện/game/video; nó **không trưng bày toàn bộ 20 mục** của dữ liệu cockpit. Cần một danh mục ngắn, dễ quét và đường tới case study đầy đủ thay vì bắt người xem khám phá mọi tương tác.
- Trang cơ bản có tên, chức danh, email, điện thoại và danh sách link; trong tình huống lỗi 3D giả lập, nó mở và nhận focus, trên viewport 390 px không có tràn ngang. Nhưng người xem bình thường có thể chỉ thấy nút tùy chọn tải thay vì một lối vào nội dung đơn giản thật nổi bật.

![Hồ sơ cơ bản khi kích hoạt lỗi 3D giả lập trên viewport mobile](audit-evidence/basic-mobile.png)

### 2–5 phút: mức độ thuyết phục của hồ sơ

- Điểm tốt: sự đa dạng công việc có thể kể thành câu chuyện xuyên suốt về sản xuất và trải nghiệm. Có các vai trò cụ thể ở sự kiện, tác phẩm nhạc, sản phẩm chơi được và sản phẩm nội dung.
- Điểm yếu: người xem chưa nhận ngay 2–3 case đại diện theo vai trò ứng tuyển; nhiều tương tác giả lập chiếm thời gian hơn bằng chứng thực. “Báo viết về chương trình” là **nguồn ngữ cảnh của chương trình**, không tự chứng minh cá nhân đảm nhiệm vai trò đó. Tương tự, số 1,1 triệu lượt xem và 4.000+ follower được ghi `owner_reported`; cần ảnh/đường dẫn/timestamp đối chiếu nếu muốn dùng như số liệu tuyển dụng.
- Dữ liệu `EventFlow` ghi `active_rebuild` và outcome được chủ sở hữu báo cáo; hồ sơ đảo/cơ bản lại có nhãn “SẢN PHẨM ĐANG DÙNG”, Product Lab ghi “MẪU THỬ QUY TRÌNH” và không có URL chạy công khai. Các mệnh đề có thể cùng đúng ở những thời điểm khác nhau, nhưng **cần chủ sở hữu xác nhận và thống nhất**; không suy diễn là đã triển khai thương mại.
- Hồ sơ có “Đang học ở UEH” và “Tốt nghiệp 10/2026”. Hai trạng thái này cần được chủ sở hữu xác nhận tại thời điểm gửi CV; không tự suy ra đã tốt nghiệp chỉ từ ngày ghi trong mã.

## 3. Kết quả kiểm thử và độ tin cậy

| Hạng mục | Kết quả thực tế | Phạm vi / giới hạn |
|---|---|---|
| Cổng `verify-all` | **40/40 pass**, `knownRed: []` | Phần lớn là contract/static; không thay thế kiểm tra người dùng hoặc thiết bị. |
| Hero/game/bản đồ/phổ gốc | 4 bài parity pass; pixel diff 0 trong fixture đã kiểm | Chỉ các renderer/đầu vào fixture, không khẳng định toàn bộ trang giống pixel bản gốc. |
| CanvasTexture + thao tác | Pass: UV, cuộn, link, game, timeline, sequencer, mirror | Lab và adapter WebGL; URL bị bắt bởi stub `window.open`, không kiểm tra website bên ngoài. |
| Tàu thật + texture | Pass, cuộn 480 đơn vị và 3 chu kỳ ẩn/hiện giả lập | Chạy với `hx9DiagnosticSpeed=30`; không phải chuyển tab OS hoặc thử GPU vật lý. |
| Stress surface | **100 hành trình**, 400 link mở giả lập, 100 thao tác game, 100 cặp pause/resume, 20 lần tạo/hủy; không pageerror/crash trong lượt pass | 103 giây; median 934 ms, p95 1.437 ms, max 2.888 ms **cho một chu kỳ tổng hợp nhiều thao tác**, không phải latency từng click/FPS. Không đo rò rỉ bộ nhớ theo thời gian. Lượt đầu test báo game over vì kiểm trạng thái sau khi tick; sửa harness lấy trạng thái ngay sau input và chạy lại. |
| Cockpit nhàn rỗi | Pass; RSS tổng Chromium **937 MiB** khi sẵn sàng và **969 MiB** sau 25 giây; đảo chưa mount | Single-process SwiftShader; RSS không phải VRAM và một mẫu không chứng minh leak. |
| Startup/recovery | Retry pass: lỗi giả lập → thử lại/hồ sơ cơ bản; tiến trình chậm; heartbeat | Lượt đầu fail do harness tua đồng hồ giả trước khi `postMessage` được xử lý; test được đồng bộ và chạy lại pass. Đây không chứng minh mọi lỗi GPU thực. |
| Các màn cockpit khác | Lượt đầu Chromium SIGSEGV ngay khi launch; chạy lại pass | Không quy lỗi launch của harness cho ứng dụng, nhưng cần ghi nhận độ bất ổn môi trường. |
| Đảo và visibility | **Không đạt toàn bài.** Lượt cuối hoàn thành 3 chu kỳ ẩn/hiện khi đang chơi; frame đảo dừng khi ẩn trong mẫu kiểm tra. Nhưng bộ đếm sky bake vẫn tăng từ 4 lên 6 khi `document.hidden=true`; hai lượt trước cũng thấy tăng hoặc bị lỗi harness. | Test giả lập visibility, không phải tab OS/GPU. Script tiếp tục chạy các phần còn lại rồi trả exit 1 để không che lỗi. |
| Kiểm tra source/bản dựng Sky | **Không đạt:** `source/src/scene/Sky.tsx` có guard `document.hidden`; module `orbita/scene/Sky` trong `dist-pages/index.html` không có guard đó. `node tools/audit-embedded-visibility.mjs` tái hiện lỗi. | `verify-all` hiện pass vì `tests/tab-visibility.mjs` đọc source, trong khi hai script sync module không đưa Sky vào danh sách module cập nhật. Đây là nguyên nhân đã xác định của khác biệt source/bản chạy, không chứng minh nguyên nhân mọi crash. |
| 2D desktop, axe | `button-name`: **64 nút critical**; `color-contrast`: **66 node serious** | Các nút không tên là ô sequencer; một số node tương phản thuộc chữ/animation tách ký tự, cần kiểm tra thủ công và trạng thái ổn định. Axe không chứng minh WCAG. |
| 2D mobile, axe | 64 nút không tên; 63 node tương phản; không tràn ngang toàn trang 390 px | Có các vùng cuộn nội bộ; chưa thử zoom/screen reader thực. |
| Hồ sơ cơ bản mobile | Kích hoạt qua lỗi **giả lập**: focus đúng, 18 anchor, không tràn ngang, axe không báo violation trong phạm vi phần hồ sơ; kiểm tra tương phản còn `incomplete` | Không phải audit toàn trang hoặc chứng nhận WCAG; thông báo 3D bị giả lập. |

**Link công khai:** gọi HTTP không đăng nhập tới `github.com/Khanh-glitch/APEX-CHAOS` và `github.com/Khanh-glitch/Soul-of-Hero` nhận 200; `github.com/Khanh-glitch/MathPath` và `github.com/Khanh-glitch/eventflow-pro` nhận 404. GitHub API qua integration trả 403 với hai repo sau, nên **không kết luận** chúng đã bị xóa: có thể là private, đổi tên hoặc quyền tích hợp hạn chế. Tuy nhiên, người xem ẩn danh nhận 404 và không xem được tại các URL đó trong lần kiểm tra. Những host còn lại, gồm Spotify, Facebook, TikTok, Google Drive, báo chí, Workers và Pages, bị giới hạn mạng của sandbox nên **chưa xác minh** truy cập công khai, quyền chia sẻ, nội dung hoặc playback.

## 4. Các vấn đề ưu tiên và hướng nâng cấp

### P0 — Trước khi gửi cho nhà tuyển dụng

1. **Đường đọc nhanh luôn hiện, không phụ thuộc 3D.** Trên màn vào, đưa hai lựa chọn dễ thấy: “Xem hồ sơ nhanh” và “Khám phá 3D”; lựa chọn nhanh phải mở tức thời, có tên, định vị, 3 case và liên hệ. Đây là lối đi riêng, không phải iframe nổi trên kính: portfolio trong cockpit vẫn ở CanvasTexture thật. Xác nhận đường nhanh còn hoạt động khi JavaScript/WebGL lỗi, mạng chậm và mobile. Định nghĩa mục tiêu sản phẩm: người thử độc lập tìm được một case thật và email trong ≤30 giây; đo với ít nhất 5 người, không tuyên bố đạt trước khi đo.
2. **Khả năng đọc cockpit.** Dùng ảnh chụp viewport thật và kiểm tra khi chưa focus lẫn đã focus: giảm lượng chữ trên kính, tăng chữ nội dung chính, tăng tương phản và thông báo rõ “chọn màn để đọc”. Không thu nhỏ cả trang desktop vào kính rồi kỳ vọng đủ đọc trên điện thoại. Chấp nhận sau khi 5 người đọc được vai trò và gọi tên 3 link dự án mà không được hướng dẫn.
3. **Đồng bộ Sky vào bản phát hành.** Hai script `scripts/sync-space-first-standalone.mjs` và `scripts/sync-portfolio-standalone.mjs` hiện không đưa `scene/Sky` vào danh sách module nguồn được nhúng. Cần review và thêm module này vào pipeline cùng cập nhật provenance/baseline có kiểm soát; thêm kiểm thử so source với `orbita/scene/Sky` trong `dist-pages/index.html`, rồi chạy lại visibility và soak. Không chỉ sửa TypeScript hoặc làm test nguồn pass. Bài audit hiện chủ động exit 1.
4. **Sửa 2 URL GitHub ẩn danh 404.** Chủ sở hữu xác nhận đúng URL và quyền public; nếu chưa công khai, hiển thị “chưa công khai” thay vì link hỏng. Với Google Drive, kiểm tra bằng cửa sổ riêng tư, tài khoản chưa đăng nhập và điện thoại. Không thay bằng URL đoán.
5. **Sửa truy cập cơ bản.** Thêm nhãn và trạng thái cho 64 nút sequencer, bàn phím/focus rõ cho fader và các điều khiển kéo, thứ bậc heading hợp lý; kiểm tra contrast sau animation. Loại `maximum-scale=1.0, user-scalable=no` khỏi viewport trang chính và xác minh zoom 200% không mất nội dung. Chạy lại axe, rồi kiểm thủ công NVDA/VoiceOver và bàn phím. Giữ mirror của màn texture đồng bộ với những gì thật sự thao tác được.
6. **Thống nhất trạng thái và bằng chứng.** Chủ sở hữu xác nhận trạng thái EventFlow, học vấn, mốc thực tập; đổi ngôn ngữ không rõ thành trạng thái có thời điểm. Phân biệt rõ kết quả của cả sự kiện với vai trò cá nhân. Chốt nguồn và ngày chụp số liệu kênh.

### P1 — Để hồ sơ thuyết phục hơn

7. **3 case tuyển dụng theo vị trí mục tiêu.** Ví dụ một case sản xuất sự kiện, một case nội dung/video, một case game/sản phẩm. Mỗi case: bối cảnh, mục tiêu/ràng buộc, phần Khánh trực tiếp làm, quyết định quan trọng, kết quả có nguồn, một ảnh/video gốc và CTA. Nếu dữ liệu chưa có thì ghi “chưa có số liệu” hoặc không đưa con số, không tạo thành tích. Thêm một trang danh mục ngắn có thể gửi riêng.
8. **Đặt dự án thật trước demo.** Trên game, đưa APEX CHAOS và Prompt To Play trước game Đèn Lồng giả lập; với music, nguồn thật là CTA chính, nhịp synth là phần khám phá phụ. Mô phỏng vẫn giữ nhãn ngắn, dễ đọc. Video thật nên có link gốc rõ; chỉ nhúng phát tại chỗ khi quyền và nền tảng cho phép, và không phủ iframe lên màn cockpit.
9. **Tối ưu đường vào theo bằng chứng đo.** Profiling trên GPU thật, Chrome Performance, allocation timeline và WebGL context; so sánh lạnh/ấm, mobile, mạng chậm. Phân tách khởi động tàu, giải mã GLB, shader và đảo; ưu tiên lazy-load tài nguyên không cần cho hồ sơ. Cổng hiện ước tính 13,48 MiB nén và 54,33 MiB dữ liệu gốc cho đường vào đảo trong kiểm toán dự án; đó là ước lượng công cụ build, không phải byte mạng thực tế của lần truy cập. Một target đề xuất: nội dung nhanh có thể đọc ≤3 giây ở mạng 4G giả lập, kiểm trên thiết bị mục tiêu.
10. **Giảm tải nhận thức.** Một câu định vị theo công việc ứng tuyển, ba dự án nổi bật và một hành động liên hệ; chuyển fader, patchbay, kỹ thuật/telemetry vào lớp khám phá. Tên kênh dễ hiểu hơn ký hiệu CH01–CH04 trên mobile.
11. **Khôi phục bền vững thay vì đoán nguyên nhân crash.** Sau khi đồng bộ Sky, xác minh lại visibility/sky và nguy cơ nhiều WebGL context, đo GPU process và context lost; thêm guard/telemetry không chứa thông tin riêng. Chạy soak có kiểm soát 30–60 phút sau sửa, không khẳng định leak hay nguyên nhân từ RSS hiện tại.

### P2 — Đánh bóng trước phát hành

12. Kiểm tra touch target, responsive 320–1440 px, zoom 200–400%, reduced motion, dark/light contrast, iOS Safari/Android Chrome, Firefox/Chrome/Safari desktop; tránh chỉ dựa vào headless Chromium.
13. Kiểm tra CTA, link và nội dung mạng xã hội/Drive bằng người dùng ẩn danh theo lịch, bổ sung nguồn thay thế nếu URL ngừng hoạt động. Đảm bảo nhãn nút mô tả đích; “Đọc về chương trình” cần kèm tên chương trình trong tên truy cập.
14. Kiểm tra SEO/share thật ở domain deploy: canonical/OG hiện chỉ tới `https://menniverse.pages.dev/`; xác nhận domain này là địa chỉ cuối và hình share đọc được. Không xem cổng static là bằng chứng các thẻ được social crawler lấy thành công.
15. Theo dõi sản phẩm sau khi được đồng ý: đo số người vào hồ sơ nhanh, mở case, bấm liên hệ, bỏ ở màn tải; không thu dữ liệu cá nhân không cần thiết và công bố chính sách phù hợp.

## 5. Trình tự triển khai đề xuất

| Đợt | Việc thực hiện | Kết quả giao / điều kiện sang đợt sau |
|---|---|---|
| 1 · Chặn lỗi phát hành | Đồng bộ Sky vào artefact, sửa đường link 404 sau xác nhận, khôi phục zoom, đặt tên control | Audit artefact và visibility pass; link được kiểm bằng phiên ẩn danh; không còn 64 nút vô danh. |
| 2 · Lối vào tuyển dụng | Hồ sơ nhanh, định vị một câu, 3 case có nguồn, CTA liên hệ; giữ trải nghiệm 3D như lựa chọn khám phá | Xem được hồ sơ ngay cả khi WebGL lỗi; thử nhiệm vụ 30 giây với người ngoài dự án. |
| 3 · Dễ đọc và bền | Đo chữ trên kính khi focus/chưa focus, responsive, giảm tải và chạy soak/visibility trên thiết bị thật | Có bảng số đo, video/screenshot và mọi lỗi chặn được xử lý hoặc ghi rõ ngoại lệ. |
| 4 · Duyệt và release | Chủ sở hữu xác nhận nội dung, kiểm thử ẩn danh trên domain triển khai, regression/visual/a11y | Đủ các tiêu chí mục 6; không coi localhost hoặc CI pass đơn lẻ là bản phát hành. |

**Cần Khánh xác nhận trước khi chốt nội dung:** vị trí ứng tuyển ưu tiên; 3 dự án muốn dẫn đầu; tình trạng EventFlow, học vấn/thực tập; quyền công khai hai repo và các thư mục Drive; nguồn cùng thời điểm của các số liệu. Các việc kỹ thuật như sửa pipeline, zoom và nhãn điều khiển không cần đợi quyết định nội dung. Thời lượng phụ thuộc quyền truy cập, tư liệu và thiết bị, vì vậy chưa gán lịch cam kết.

## 6. Definition of done / kế hoạch xác nhận final

- **Nội dung:** 3 case đã được chủ sở hữu duyệt; mọi con số có nguồn và thời điểm hoặc được ghi là tự báo cáo; trạng thái sản phẩm/học vấn thống nhất giữa cockpit, đảo, 2D và hồ sơ nhanh.
- **Truy cập:** không link 404/riêng tư trong danh sách phát hành; 100% link kiểm bằng cửa sổ ẩn danh; email/tel hoạt động. Có đường thay thế nếu nền tảng media cần đăng nhập.
- **Trải nghiệm:** tối thiểu 5 người ngoài dự án hoàn thành nhiệm vụ 30 giây mà không được gợi ý; ghi tỉ lệ thành công và khó khăn chứ không tự chấm điểm. Đo đường đi 3D và hồ sơ nhanh riêng.
- **A11y:** axe không còn lỗi critical/serious có thể tái hiện; hoàn thành kiểm tra bàn phím, zoom và ít nhất một screen reader desktop + mobile. Công bố rõ mọi ngoại lệ và lịch sửa.
- **Hiệu năng:** đo trên tối thiểu một laptop GPU tích hợp, một điện thoại Android và một iPhone; test tải lạnh, mạng chậm, low-power và cả chuyển tab OS thật. Đặt ngưỡng dựa trên đối tượng thực và ghi p50/p95, loại máy, trình duyệt; không dùng SwiftShader làm điểm benchmark người dùng.
- **Độ bền:** module Sky đã đồng bộ và kiểm trên artefact `dist-pages`; toàn bộ visibility test pass, kể cả sky; soak 30–60 phút mỗi luồng 2D/3D, 20 lần vào/ra, 20 lần ẩn/hiện, WebGL context loss/recovery, theo dõi RSS/VRAM khả dụng và tài nguyên; xác minh ngưỡng plateau sau warm-up trên cùng thiết bị. Lưu log lỗi và trình tự tái hiện.
- **Release:** `verify-all`, TypeScript, browser suite, kiểm visual theo screenshot chuẩn và kiểm link ẩn danh đều đạt; kiểm lại trên URL deploy chứ không chỉ localhost. Người sở hữu nội dung duyệt bản cuối.

## 7. Cách chạy lại và dấu vết

- `node scripts/verify-all.mjs`
- Cài các phụ thuộc browser thử nghiệm trong thư mục tạm: `playwright-core@1.65.1`, `@sparticuz/chromium@153.0.0`, `axe-core@4.10.3`. Cần Chromium và các thư viện hệ thống tương thích; máy khác có thể cần cấu hình executable/`LD_LIBRARY_PATH`. Phục vụ `dist-pages` tại `http://127.0.0.1:4173/` và, với visibility mặc định, `:4174/`.
- Với `NODE_PATH` trỏ tới các dependency: `node tools/browser/recruiter-first-visit.cjs`, `node tools/browser/recruiter-texture-stress.cjs`, `node tools/browser/recruiter-a11y-audit.cjs 2d-desktop`, `... 2d-mobile`, `... basic-mobile`.
- Kiểm bản dựng thực: `node tools/audit-embedded-visibility.mjs` (hiện exit 1 có chủ ý vì phát hiện mismatch).
- Thêm: `tools/browser/lite-portfolio-texture.cjs`, `portfolio-lite.cjs`, `portfolio-lite-real-ship.cjs`, `cockpit-screens.cjs`, `cockpit-idle-memory.cjs`, `space-startup.cjs`, `tab-visibility.cjs`; các parity script `lite-{hero,game,event,spectrum}-parity.cjs`. Test 3D nên chạy tuần tự để tránh cạnh tranh RAM/CPU; `tab-visibility.cjs` có timeout ngoài để không chạy vô hạn.
- Ảnh bằng chứng trong `docs/audit-evidence/`. Log thô tạm ở `.cache/recruiter-audit/` trong môi trường phiên chạy, không phải dữ liệu lưu trữ lâu dài. Báo cáo này lưu kết quả chính và phạm vi; số đo sẽ thay đổi theo máy/build.
