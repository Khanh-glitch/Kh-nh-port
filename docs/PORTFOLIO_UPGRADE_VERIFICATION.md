# Nâng cấp sau kiểm định tuyển dụng

Báo cáo `RECRUITER_STRESS_REPORT_2026-11-19.md` là ảnh chụp **trước khi sửa**, không phải kết quả hiện tại. Bản dưới đây nói về trạng thái nhánh làm việc và `dist-pages` cục bộ, không xác nhận một deployment công khai.

## Đã thay đổi

- Nút mở nhanh ở trang gốc mở thẳng ứng dụng portfolio 2D đầy đủ (`/assets/immersive/lite/index.html`), không chờ cockpit hoặc đảo 3D. Trang tĩnh `/quick/` vẫn tồn tại như một đường dẫn riêng. Trang gốc cho phép zoom.
- Giữ portfolio trên CanvasTexture thật trong cockpit, không dùng iframe phủ lên màn hình. Đưa dự án game thật lên trước game mô phỏng; phát bản thu gốc khi chạm đĩa, thay bộ tạo nhịp bằng bảng tua bản thu 64 ô và liên kết nhạc, sự kiện, và các màn cockpit khác.
- Trong bản 2D riêng: đưa nội dung nghề nghiệp lên mobile, đặt tên và điều khiển bàn phím cho 64 ô tua bản thu, hỗ trợ phím cho đĩa, fader và game, bổ sung heading, tăng tương phản, giảm chuyển động và bớt thông tin kỹ thuật không cần thiết.
- Gỡ hai đường dẫn repo không mở được ẩn danh, bỏ khẳng định EventFlow đang được dùng, cập nhật tốt nghiệp UEH và thực tập Sen Việt từ 12/2025 đến nay theo xác nhận của chủ portfolio; các bài báo được ghi là nguồn bối cảnh chứ không chứng nhận phần tham gia cá nhân.
- Đồng bộ lại Sky vào các mô-đun standalone, có kiểm thử hồi quy trên module đã nhúng; khôi phục pause khi tab ẩn trong bài kiểm tra giả lập.

## Xác minh

- `node scripts/verify-all.mjs`: **46 kiểm thử đạt**, bao gồm dựng Pages, fallback, nguồn và kiểm tra đồng bộ. `node tools/audit-embedded-visibility.mjs`: đạt. TypeScript và `git diff --check`: đạt.
- Chromium headless: `/quick/` ở 1440, 390 và 320 px không tràn ngang, ảnh kiểm tra tải thành công, axe không báo vi phạm; bản 2D đầy đủ truy cập được từ trang gốc khi mô phỏng lỗi tải 3D. Axe vẫn đánh dấu một số phép kiểm tương phản là cần kiểm tra thủ công.
- Standalone 2D, desktop và mobile giả lập: axe không báo vi phạm trong các quy tắc đã chạy (so với 64 nút không tên và 63–66 nút tương phản tại lần kiểm định trước); vẫn có mục tương phản cần kiểm tra thủ công. Kiểm tra phím xác nhận 64 nút tua có tên, điều hướng bàn phím, fader và game phản hồi.
- Browser smoke kiểm tra CanvasTexture và đầu vào thực trên màn ship; kiểm tra đầy đủ texture, các màn cockpit khác và UV cuộn đạt. Bài visibility giả lập xác nhận cockpit dừng/tiếp tục, Sky bake giữ 2→2 trong khoảng tab giả ẩn, và ba lần chuyển trạng thái khi chơi đảo đạt.
- Các bài browser sử dụng Chromium headless/SwiftShader trên localhost. Visibility được giả lập; không phải thử nghiệm OS/GPU/thiết bị thật, không chứng minh tuân thủ WCAG và không khẳng định đã xử lý mọi rủi ro về hiệu năng trên mọi máy. 3D vẫn là trải nghiệm nặng; đường `/quick/` là lựa chọn độc lập, không phải bằng chứng rằng 3D đã nhẹ trên mọi thiết bị.

## Cần chủ portfolio xác nhận

Thông tin vai trò và kết quả đã được lấy từ nội dung có sẵn, không cần chủ portfolio khai lại. Nếu có, ảnh thống kê kèm thời điểm hoặc minh chứng Top 26 sẽ giúp đối chiếu độc lập; quyền công khai tư liệu và quyền truy cập Drive vẫn chưa được xác minh. MathPath dùng đường dẫn sản phẩm đã cung cấp, EventFlow không có liên kết. Deployment chưa được thực hiện trong phiên này.

Bổ sung: đĩa phát bản thu Nếu Ngày Mai (từ lyric video gốc sẵn có) và Mùa Hạ Thứ 18 (MP3 gốc đã chuyển đổi); mục biểu diễn là tuyển tập ảnh, không gán âm thanh giả. Bảng 4×16 là 64 đoạn thời gian bằng nhau của chính bản thu, chọn ô sẽ phát từ đoạn đó; mục chỉ có ảnh không thể tua hay phát. Máy chủ cần hỗ trợ HTTP byte range để tua tin cậy. Browser headless đã kiểm tra thời gian chạy, âm lượng không mute và tín hiệu giải mã của bản Nếu Ngày Mai; không thay thế thử nghe trên thiết bị thực.


## Tuyển chọn dự án trên 2D và màn HX—9 / 02

- Đặt 8 dự án ở đầu portfolio với vai trò, phần việc, kết quả và đường dẫn phù hợp, dùng cùng dữ liệu cho trang 2D và CanvasTexture thật trên màn giữa. Có lối vào nhanh từ hero và điều hướng hỗ trợ truy cập; ghi rõ EventFlow chưa có liên kết và bài báo là bối cảnh sự kiện, không phải chứng nhận phần tham gia. Các con số chưa có tài liệu đối chiếu ghi theo chủ dự án.
- Bổ sung kinh nghiệm Sen Việt và học vấn ngay đầu phần tuyển chọn; giữ các phần nhạc, sự kiện, trò chơi, video và các tương tác gốc. Fader trên điện thoại được đặt trong khối riêng để không che mô tả và nút xem dự án. Email có đường dẫn mở ứng dụng thư, không báo sao chép thành công khi thao tác thất bại.
- Chromium headless kiểm tra 320, 390, 1440 px: tám thẻ, ảnh, điều hướng, liên kết MathPath và không tràn ngang; kiểm tra thao tác qua CanvasTexture, lối vào trên màn hình giữa và điều khiển bàn phím, cùng các màn cockpit khác. Axe trên desktop và mobile giả lập không báo vi phạm trong các quy tắc đã chạy, nhưng còn phép kiểm tương phản (và một phép kiểm ARIA trên mobile) chưa kết luận. Không thay thế kiểm tra thiết bị thật hay chứng minh WCAG. Các liên kết Drive có thể cần quyền truy cập; deployment công khai chưa được xác minh.


## Điều chỉnh độ mượt

- Con trỏ blend giờ chỉ hòa trộn trên chính chấm/vòng, không phủ một lớp hòa trộn toàn màn hình. Hạt film giữ dạng tĩnh thay vì dịch chuyển lớp lớn; hero được giới hạn kích thước canvas, kết hợp các lớp màu trước khi cắt và giảm số lát vẽ. Bản hiệu ứng chất lượng gốc vẫn có thể kiểm thử độc lập, nhưng phần chạy thực tế dùng đường vẽ nhẹ hơn, không còn pixel-identical với bản gốc.
- Ưu tiên nhịp trình duyệt: phần chữ hero trong bản 2D vẽ khoảng 25 lần/giây (thấp hơn khi giảm chuyển động), không khẳng định animation 60 fps. Khi cuộn màn hình cockpit, texture cập nhật tối đa theo khung hình; các thẻ ngoài vùng nhìn không vẽ và bản đồ/spectrum tránh vẽ khi nằm ngoài vùng đọc. Màn liên hệ chỉ đo vị trí chữ khi cần; patchbay giảm số lần cập nhật React.
- Trên Chromium headless/SwiftShader 1280×800 trong môi trường cục bộ, cùng probe khi đứng ở hero ghi 9 khoảng khung hình trong 2,2 giây trước sửa và 115 sau sửa (p50 233,3 ms → 16,7 ms; sau sửa vẫn có 3 khoảng trên 50 ms). Probe con lăn sau sửa ghi p95 49,9 ms khi cuộn qua hero và 16,7–16,8 ms ở các vùng tuyển chọn/nhạc. Các số là tín hiệu phòng thử nghiệm, biến thiên theo tải, không phải FPS animation, không đảm bảo thiết bị thực hay cockpit 3D đạt cùng kết quả. Kiểm tra ngân sách vẽ hero: 1.068 lần drawImage ở đường gốc so với 38 ở đường nhẹ trong mẫu cố định. Các probe âm nhạc, bàn phím, UV và CanvasTexture đạt; hãy thử lại trên thiết bị thực để xác định điểm nghẽn còn lại.


## Ghi chú sửa lại phạm vi

Giảm độ phân giải cockpit và cubemap 3D trong lần thử trước là sai phạm vi; cả hai đã được khôi phục. Người dùng xác nhận cần sửa trang đầu 2D.

- Trang đầu 2D trước đây giới hạn redraw ở 40 ms, thực tế rơi vào khoảng 50 ms trên màn 60 Hz (~20 lần/giây); hiện cập nhật mỗi frame có thể, vẫn dùng renderer tối ưu. Trên headless Chromium 1280×800, đo trực tiếp số lần vẽ canvas trong 3 giây là 60 trước và 181 sau; rAF p95 16,8 ms ở lần thử sau. Đo tổng hợp không đại diện mọi thiết bị; cần kiểm tra trải nghiệm thật. Kiểm tra cuộn, điều khiển, giảm chuyển động và pixel parity của nhánh gốc đều đạt.

## Tổ chức lại Dự án tiêu biểu trên bản 2D

- Nghiên cứu tham khảo hướng dẫn xây dựng hồ sơ dự án: ưu tiên phần việc cá nhân rõ ràng, có bằng chứng và phân biệt kết quả thực với dữ kiện chưa xác minh ([Lyssna](https://www.lyssna.com/blog/ux-designer-portfolio/); [The Crit](https://thecrit.co/resources/ux-designer-portfolio-for-beginners)). Không tự bổ sung số liệu, quy trình hay kết quả không có trong hồ sơ.
- Bốn nhóm điều hướng rõ ràng: sự kiện, nội dung/phim, game/sản phẩm số, âm nhạc. Mỗi thẻ có nhãn vai trò, phần việc và điểm đáng chú ý; ảnh giữ đúng tỷ lệ, liên kết gắn theo dự án. Bài báo ghi rõ chỉ là bối cảnh; Drive có thể yêu cầu quyền; EventFlow ghi rõ chưa có liên kết công khai. Đánh số theo thứ tự mới, không đụng cockpit 3D.
- Headless Chromium đã kiểm tra các cỡ 320, 390, 1440: đủ 8 dự án, nhóm đúng, liên kết đích theo từng thẻ, chuyển nhóm, ảnh tải được và không tràn ngang. Đây không xác minh nội dung trên các website đích hay quyền Drive, cũng không thay thế thử nghiệm thiết bị thực. Màn CanvasTexture cockpit vẫn có nội dung và trình bày riêng trước đó, không áp bố cục DOM mới lên 3D.

## Rà soát chất lượng so với các mục gốc (cập nhật tiếp theo)

- Đã so sánh trực tiếp hero, tuyên ngôn, âm nhạc, sự kiện, game, video và liên hệ trên bản 2D. Bản danh sách dự án trước quá dài, tĩnh và đánh số lĩnh vực không khớp với bốn kênh gốc; phần trên về điều hướng dạng nhóm đã được thay thế.
- Mục dự án hiện dùng bảng chọn tương tác theo cùng thứ tự CH01 Âm nhạc, CH02 Sự kiện, CH03 Game & số, CH04 Nội dung & phim. Chọn kênh và dự án để xem một hồ sơ với ảnh, vai trò, phần việc và liên kết đúng dữ liệu. Các mục 2D nguyên bản và cockpit 3D không bị thiết kế lại.
- Browser headless 320, 390, 1440 đã thử chọn cả 4 kênh và 8 dự án bằng bàn phím, đối chiếu liên kết và nội dung từng hồ sơ, ảnh và tràn ngang; đã thử lại nhạc thật, tua và các tương tác khác. Axe mobile không báo vi phạm trong các kiểm tra hoàn tất; `color-contrast` và `aria-prohibited-attr` còn incomplete. Cần kiểm tra thêm trên thiết bị và với người dùng thật.

## Điều chỉnh nghệ thuật mục dự án 2D

- Thiết kế lại mục dự án như một tuyển tập “đang phát”: typography lớn, giao diện chọn bốn tần số, ảnh thật làm trung tâm và hồ sơ rõ ràng. Có nút chuyển trước/sau xuyên kênh và các nút chọn trực tiếp; chỉ ảnh chuyển nhẹ, tôn trọng reduced motion. Không dùng ảnh giả hoặc thêm tuyên bố mới cho dự án.
- Đã thử đủ tám hồ sơ, chuyển kênh và điều khiển bằng bàn phím ở 320/390/1440px; kiểm tra đọc/tua bản thu và cuộn. Axe trên cả bốn trạng thái kênh mobile không ghi nhận vi phạm trong những quy tắc hoàn tất; kiểm tra tương phản có mục incomplete. Kết quả headless không thay thế thử nghiệm với người dùng, thiết bị thực hay kiểm chứng quyền các liên kết ngoài.

## Đồng bộ mục dự án vào màn hình giữa cockpit

- Mục Dự án trước đó chỉ được làm lại trong bản 2D mở riêng; CanvasTexture của màn hình giữa vẫn dùng bố cục cũ. Nay cả hai cùng lấy dữ liệu dự án, nhóm, thứ tự và ghi chú nguồn từ `data.ts`. Màn hình giữa vẽ giao diện chọn bốn kênh, dự án, ảnh, hồ sơ và nút trước/sau trực tiếp lên texture thật; không dùng iframe hay phủ HTML lên màn hình. Bản 2D mở riêng có thêm dải ảnh chọn hồ sơ. Bố cục CanvasTexture không giống pixel tuyệt đối với DOM.
- Bổ sung lựa chọn dự án cho bản nội dung hỗ trợ bàn phím của màn hình; sửa phím Enter của cockpit để không chặn nút/liên kết đang có focus. Không thay đổi chất lượng render, cockpit hay vũ trụ.
- `verify-all`: 46/46; test chọn 8 dự án ở 320/390/1440, texture thật và click UV, chọn qua mirror bàn phím, tua/phát bản thu và cuộn đạt. Test trên buồng lái thật bằng Chromium headless SwiftShader xác nhận mirror chọn MathPath, màn CanvasTexture và mô phỏng ẩn/hiện; không phải xác nhận trên GPU/và thiết bị thật. Axe mobile cho bốn kênh không có vi phạm trong các quy tắc hoàn tất, `color-contrast` còn incomplete. Các link ngoài/quyền Drive chưa được xác minh.

## Dải phim dự án tương tác

- Thay dãy nút dự án bằng một dải phim tám khung dùng ảnh thật; chọn trực tiếp hoặc kéo đầu phát để đổi dự án, màu kênh và hồ sơ. Dải phim 2D tự căn khung đang chọn mà không cuộn cả trang. CanvasTexture cockpit có dải phim và đầu phát điều khiển bằng UV tương ứng; vẫn giữ mirror bàn phím. Ảnh EventFlow là nhãn đồ họa, không giả làm ảnh sản phẩm.
- Đã thử đủ 8 dự án trên 320/390/1440, tua bằng phím và kéo UV, mở liên kết theo dự án, bản thu thật, wheel, texture và cockpit trong Chromium headless; 46/46 test tổng. Axe mobile ở bốn kênh không báo vi phạm ở những quy tắc hoàn tất, kiểm tra tương phản vẫn incomplete. Chưa thay thế kiểm tra thực tế trên thiết bị của người dùng.

## Dự án: một màn hình, chuyển ngang (bản hiện tại)

- Thay bố cục dải phim dài ở trên bằng một màn dự án: bốn kênh, một ảnh/hồ sơ, nút chi tiết, liên kết và tám khung chọn. Vuốt ngang ảnh hoặc dùng mũi tên/khung hình để đổi dự án; vuốt dọc vẫn dành cho cuộn trang. Nội dung chi tiết là một trạng thái của cùng màn hình, không kéo dài trang. Bản DOM cho phép tự mở rộng khi viewport quá thấp để tránh giấu chữ.
- Màn giữa cockpit được vẽ lại trực tiếp lên CanvasTexture cùng dữ liệu và tương tác UV, không dùng iframe; điều khiển bàn phím có thêm nút đổi chi tiết. Không thay đổi chất lượng 3D. Đây là hai renderer riêng, không đảm bảo giống pixel tuyệt đối.
- Chromium headless kiểm tra cả tám dự án ở 320×568, 360×640, 390×844, 1280×720 và 1440×900: kiểm tra tổng quan/chi tiết không bị cắt hay che bởi điều hướng, ảnh, link, phím và vuốt ngang. Thử UV ngang/dọc, CanvasTexture, link, phát/tua hai bản thu, mirror bàn phím và cockpit thật bằng SwiftShader; probe stress 100 hành trình đạt. `verify-all` 46/46. Chưa kiểm tra với thiết bị cảm ứng/GPU thật hoặc xác minh quyền truy cập các link ngoài.

## Làm lại Dự án theo ngôn ngữ của portfolio gốc

- Bố cục trước tự tạo bảng màu và dải ảnh như một hệ riêng, không ăn nhập với các phần còn lại. Sau khi đối chiếu lại Âm nhạc, Sự kiện, Trò chơi và Video, phần mới dùng nền đen, chữ tiêu đề Bricolage cô đặc, nhãn mono, xanh neon/cam/xanh game/hồng sẵn có, nút viền bo tròn và danh sách tên có trạng thái chọn theo kiểu tracklist Âm nhạc; ảnh nằm trong khung tối như màn Video. Xanh game lấy đúng màu nền phần Trò chơi (`#3947c4`) và chữ sáng. Không sao chép hay thay đổi các phần gốc.
- Cả bản DOM và CanvasTexture đều đổi; dữ liệu/link, nút chi tiết, vuốt ngang và một màn được giữ. Ở viewport quá thấp bố cục cho phép mở rộng để không che nội dung. Đã đối chiếu ảnh chụp desktop, mobile và texture với các phần gốc; kiểm tra tám dự án, chọn kênh, link, chi tiết, vuốt, phím, texture và âm thanh trong Chromium headless. Đánh giá thị giác còn phụ thuộc người xem và cần thử thiết bị thật.

## Cuộn dọc chuyển ngang dự án

- Theo cơ chế pin/cuộn của mục Sự kiện gốc, mục Dự án vẫn chiếm một màn hình trong lúc cuộn; tiến độ cuộn dọc dịch dải ảnh ngang liên tục qua tám dự án, đồng bộ tên/nội dung, màu kênh và thanh tiến độ. Qua dự án cuối trang tiếp tục bình thường, cuộn ngược trở lại được. Chọn trực tiếp hoặc vuốt ngang vẫn có thể dùng và đồng bộ vị trí cuộn. Trên viewport cao tối đa 500px ưu tiên mở rộng nội dung và điều hướng bằng nút/vuốt ngang để không giấu chữ.
- CanvasTexture màn giữa dùng cùng hành vi: cuộn hoặc kéo dọc trên màn tiến dải hình, liên kết và vùng bấm đi theo nội dung; vẫn không dùng iframe. Khi bật reduced motion hai bản đổi khung rời rạc thay vì chuyển động ngang liên tục.
- Đã kiểm tra wheel, vuốt cảm ứng mô phỏng bằng CDP, cuộn ngược, rời màn ở cuối, chọn trực tiếp, ảnh dịch liên tục giữa hai trạng thái, CanvasTexture, âm thanh, bàn phím và cockpit thực trong Chromium headless. Việc mô phỏng không thay thế thử trên thiết bị cảm ứng và GPU thật.

## Heroes Assemble · 1v1 với AI (thay Đèn Lồng)

- Dùng engine, đấu sĩ, AI và luật đấu từ nguồn Heroes Assemble được cung cấp, không dựng lại trò mẫu. Đây chỉ là chế độ đấu đơn offline với máy, không phải toàn bộ game. Mặc định Zoru gặp Leehawk ở cấp Kiếm Sĩ; có thể chọn đấu sĩ, đối thủ và bốn mức AI rồi bắt đầu trận mới. HUD/điều khiển là lớp giao diện của portfolio; khung hình được tạo bởi engine gốc.
- Có ở bản 2D và trên CanvasTexture màn giữa cockpit, không dùng iframe phủ. Chọn bắt đầu để tải game; WASD di chuyển, J đánh, K kỹ năng, Shift né, Space nhảy, F/R tuyệt kỹ; các nút trên màn hình hỗ trợ cảm ứng. Âm thanh game mặc định tắt, có thể bật; khi rời vùng game hoặc đổi màn, đầu vào được nhả và âm thanh tắt. Phần điều khiển bàn phím của cockpit được giới hạn khi màn giữa có focus để tránh xung đột phím J với lệnh chuẩn bị đảo.
- Tái lập: `npm ci --prefix portfolio-lite`, sau đó `node scripts/build-lite-texture.mjs`, `node scripts/build-portfolio-lite.mjs`, `node scripts/build-pages.mjs`. Lệnh build Pages tự đóng gói lại adapter/engine từ `third_party/heroes-assemble` bằng `scripts/build-heroes-duel.mjs`; audio gốc được lưu tại `assets/immersive/games/audio/`. Preview cục bộ: `node scripts/serve-pages-preview.mjs` (cổng 4182). Host triển khai cần hỗ trợ byte-range để tua bản thu dài.
- `verify-all`: 46/46. Chromium headless đã kiểm tra trận game gốc chạy đến pha đấu, bàn phím nhấn/nhả; chọn đấu sĩ/đối thủ/độ khó và tạo trận mới trên bản 2D; CanvasTexture và vùng bấm UV chọn trận; cockpit thật với game trên màn giữa, phím J, texture cập nhật và rời màn. Test stress 100 hành trình cho adapter qua các phần và khởi tạo game bất đồng bộ đạt; test này không mô phỏng 100 trận hoàn chỉnh. Chưa xác nhận hiệu năng, âm thanh thực nghe được và cảm ứng trên thiết bị/GPU thật. Game dùng thêm WebGL và sao chép frame vào texture cockpit, nên có thể nặng trên máy yếu; headless SwiftShader không đại diện tốc độ chơi thực tế.

## Hành trình cockpit → hồ sơ / game (bản xem trước)

- Giữ cockpit là cửa vào, không dùng iframe phủ lên màn. Hướng dẫn 3D sẵn có giờ nói rõ cách chọn màn và cuộn, ở lại khi người xem còn trong ghế, biến mất khi bắt đầu điều hướng; đường mở nhanh 2D vẫn luôn sẵn có. Màn giữa tiếp tục là CanvasTexture và nhận input qua UV.
- Ưu tiên Game Design và Sản xuất sự kiện trong phần mở đầu; sửa tình trạng hiện tại tại Sen Việt thành nhân sự theo dự án. Cập nhật phần việc cánh phải theo báo cáo do chủ portfolio cung cấp. Phần game có giải thích ngắn: Khánh lên ý tưởng, chia hệ thống, thiết kế và chơi thử; AI hỗ trợ tạo sản phẩm. Trận chơi được giới thiệu là trích đoạn 1v1 từ demo trước, không phải toàn bộ game đang phát triển. Đây là nội dung nháp để chủ portfolio duyệt; không công khai báo cáo hay thông tin liên hệ của người khác.
- Giảm tải đầu bằng cách tải ảnh của CanvasTexture khi phần tương ứng được vẽ, thay vì cùng lúc với mô hình cockpit; ảnh ngoài vùng xem của bản 2D cũng được lazy-load. Vòng vẽ hero, con trỏ và game 2D ngừng khi không cần (ngoài màn hình/tab ẩn/game chưa bắt đầu); không thay đổi độ nét, chất lượng hay mô hình cockpit 3D. Footer không còn nhắc game Đèn Lồng cũ.
- Đo trước/sau bằng Chromium headless SwiftShader: trang đầu, dự án và nhạc ở probe cuộn 2D đều có p95 16,7–16,8ms trong các lượt thử; không tái hiện được lag trên máy người dùng và con số này không chứng minh máy thật đã hết lag. Lần mở cockpit trước sửa mất ~141s trong môi trường dựng hình phần mềm của sandbox; đây không phải kết quả dự đoán trên GPU vật lý và chưa có bằng chứng cải thiện thời gian khởi động thực tế. Kiểm tra mạng của adapter xác nhận hero không yêu cầu ảnh dự án, ảnh đầu tải khi điều hướng tới mục dự án.
- Đã kiểm tra kích thước 320/390/1280, xem trước game không bị cắt, 2D keyboard/game, chọn dự án, bản thu và tua, texture thật, game và input trên cockpit trong headless. Chưa chứng minh được hiệu năng trên máy tính của chủ portfolio, cảm ứng hoặc GPU thật. Bản demo 1v1 đang được bundle trong preview; giới hạn giao diện không bảo vệ mã đã gửi tới trình duyệt. Không triển khai công khai khi chưa được chủ portfolio duyệt phạm vi phát hành.
- Nút “Chơi game” ở phần mở đầu 2D đi trực tiếp tới demo; bản CanvasTexture cũng có lối tắt. Sau thay đổi, test trình duyệt xác nhận nút 2D ở 320/390/1280 và smoke test texture đều đạt; ảnh màn 320 đã được kiểm tra để phần tên không bị che. `verify-all` hiện đạt 47/47. Smoke test texture không tự chứng minh mọi thao tác mới bằng chuột trên tàu thật.
- Sau phản hồi về bố cục, giữ chữ hiệu ứng lớn và fader dọc nguyên ở hero 2D. Thanh chuyển kênh 2D có vị trí ngay sau hero, chỉ nổi ở đáy sau khi cuộn đến vị trí đó; trở lại đầu trang thì về vị trí trong luồng. Test Chromium 320/390/768/1039/1280/1559 xác nhận hero canvas phủ ngang màn, thanh không che CTA lúc mở đầu, nút game và thanh Âm nhạc hoạt động, quay lại đầu trang thanh ngừng nổi; fader, điều khiển bàn phím và smoke texture cũng đạt. Đây không phải kiểm tra trên thiết bị của chủ portfolio; CanvasTexture cockpit không bị thiết kế lại theo thay đổi DOM này.

## Cập nhật: dùng video thay bản game chạy trên web

- Theo lựa chọn của chủ portfolio, Heroes Assemble trong bản 2D và màn giữa cockpit nay phát video 53,6 giây, không âm thanh, ghi trọn một hiệp từ demo 1v1 cũ bằng thao tác tự động. Không còn chức năng chơi trực tiếp trong hai giao diện này. Video có thể được tải về như nội dung media; đây không phải biện pháp ngăn sao chép hình ảnh.
- Build Pages không build hoặc xuất thư mục `assets/immersive/games`, cũng không xuất `third_party/heroes-assemble`; kiểm thử HTTP trả 404 với URL game cũ và đường dẫn mã nguồn. Repo GitHub vẫn chứa mã nguồn và bundle demo cũ để phát triển trong repo riêng tư; không thay đổi quyền truy cập repo và không nên công khai repo nếu chưa kiểm tra lại. Kiểm tra này áp dụng cho build `dist-pages`, không tự bảo vệ máy chủ tĩnh khác trỏ vào thư mục gốc repo hay các deployment cũ.
- Chromium headless đã phát video trong 2D, phát/tạm dừng trong CanvasTexture, và mở video trên màn cockpit thật qua điều khiển bàn phím; chưa xác minh mọi trình duyệt hoặc thiết bị vật lý. Video hiện mới là bản xem trước, chưa merge, chưa tự triển khai công khai.

## Rà từng màn cuộn của bản 2D

- Quan sát liên tiếp theo các lát gần một viewport trên 1280×800 và 390×844, từ hero, dự án, tuyên ngôn, âm nhạc, sự kiện, game và video tới liên hệ. Giữ nguyên hero chữ lớn, hiệu ứng và fader; không đổi cockpit.
- Ảnh dự án giờ khớp với dự án đang chọn khi người xem dừng giữa hai mốc cuộn; thanh tiến độ vẫn phản ánh cuộn liên tục và vuốt dọc vẫn đưa tới dự án kế tiếp. Cue sự kiện luôn căn trọn thẻ đang diễn, bản đồ vẫn tua theo cuộn; trên màn thấp giảm chiều cao bản đồ để không cắt thẻ. Chừa khoảng dưới cho thanh điều hướng ở hai phân đoạn sự kiện và timeline video được ghim. Tiêu đề các phần không còn bị che từng chữ trong lúc vừa hiện ra.
- Test trình duyệt kiểm tra đủ 8 dự án (cả chi tiết), 6 cue, vị trí timeline và thanh điều hướng ở 320×568, 390×844, 768×1024, 1024×768, 1280×600 và 1280×800; kiểm tra vuốt dọc và rời vùng dự án, hành trình game 320/390/1280, nav hero và video; `verify-all` đạt 47/47. Đây là mô phỏng trình duyệt headless, không thay thế kiểm tra cảm ứng hay độ mượt trên thiết bị thật; ở các phần không ghim thanh điều hướng vẫn nổi và có thể tạm che nội dung tùy vị trí cuộn.

## Bố cục mở đầu 2D theo yêu cầu mới

- Tên hiệu ứng nằm trong vùng riêng khoảng 70% chiều ngang và 70% chiều cao bố cục desktop; phần giới thiệu bên dưới và bảng fader bên phải không chồng lên tên. Tên vẫn dùng renderer hiệu ứng cũ; phiên bản 2D dùng chế độ fit theo vùng, renderer mặc định cho cockpit giữ nguyên. Màn hình điện thoại xếp vùng giới thiệu và bộ điều khiển xuống dưới tên để không ép fader vào cột quá hẹp.
- Bỏ dòng Studio, đồng hồ/On air Sài Gòn và câu “một người, bốn tần số”; đổi câu mở thành “Từ ý tưởng đến trải nghiệm”, giữ vai trò theo dự án tại Sen Việt. Đồng bộ việc bỏ các dòng cũ trên bề mặt cockpit, không thay bố cục 3D.
- Kiểm thử Chromium 320/390/768/1039/1280/1559 xác nhận vùng tên, giới thiệu và bảng điều khiển không giao nhau, CTA và fader hoạt động; texture cockpit, UV và pixel parity renderer mặc định đạt. `verify-all` đạt 47/47. Đây là kiểm tra headless, chưa xác nhận cảm giác trên thiết bị vật lý.

## Rà chữ toàn bộ hành trình 2D

- Đánh giá từng cụm chữ theo công dụng: giúp hiểu năng lực/vai trò, mở bằng chứng, vận hành tương tác hoặc phân biệt mô phỏng; nếu không, bỏ hoặc viết ngắn. Không xóa các phần của hành trình hay các liên kết dự án.
- Mở đầu chuyển sang định hướng công việc cụ thể, bỏ nhãn trang trí của mixer. Dự án bớt lặp số thứ tự và phân loại; phần cách làm nói trực tiếp về chia nhỏ, thử và sửa. Rút hướng dẫn nhạc/video, bỏ dải chữ lặp và danh sách sự kiện lặp, thay câu chung chung ở hậu trường bằng nhiệm vụ cánh phải đã có trong hồ sơ. Phần kết nối chỉ thể hiện các lĩnh vực, không gán quan hệ thực cho cặp dự án tùy ý; phần liên hệ gọn về hành động.
- Giữ rõ cảnh báo kịch bản/số liệu sự kiện là mô phỏng, timeline video là mô phỏng từ ảnh, gameplay là demo cũ ghi bằng thao tác tự động và không âm thanh; giữ vai trò dự án, các nguồn, quyền truy cập và AI hỗ trợ. Các cảnh báo nằm gần nội dung tương ứng thay vì lặp lại ở footer.
- Kiểm thử `verify-all` đạt 48/48; Chromium kiểm tra dự án/cue/timeline ở 320×568, 390×844, 768×1024, 1024×768, 1280×600 và 1280×800; chạy thử nhạc, video game, tua video, chạm cuộn dự án và hành trình 2D. Đã xem ảnh một số phần trên 320/1280. Chưa kiểm tra trên thiết bị thật; bố cục cockpit không được thiết kế lại trong đợt rà chữ 2D này.

- Sau phản hồi tiếp theo, bỏ cả tiêu đề “Phối chữ” và lời hướng dẫn lặp trong bảng fader 2D (kể cả bản điện thoại). Các số là liên kết chuyển mục bị lẫn trong điều khiển hiệu ứng cũng được bỏ; thanh chuyển mục riêng vẫn giữ. Bốn nhãn hiệu ứng, giá trị và tên accessible của slider được giữ; phần điều khiển được bố trí lại để tận dụng chiều cao bảng. Đã thử kéo cả bốn thanh bằng chuột, dùng bàn phím, nav và hành trình ở sáu kích thước; `verify-all` đạt 48/48. Kiểm tra headless không thay thế thiết bị thật.

## Rà lại sau phản hồi về chữ còn thừa

- Đọc lại nội dung hiển thị của toàn bộ bản 2D đang chạy; mở cả tổng quan và chi tiết của 8 dự án, chọn 3 mục âm nhạc và tua qua 3 clip mô phỏng. Lần rà này phát hiện bản trước vẫn còn mô tả mở đầu lặp tiêu đề, hướng dẫn nghe nhạc trùng, nhãn quy trình game trùng tiêu đề, số thời gian sự kiện lặp và các nhãn biên tập giả không thêm thông tin.
- Bỏ hoặc rút các phần đó; viết rõ đoạn hậu trường thuộc Một Chút Yêu Thương 3, không để người đọc phải đoán sự kiện. Sửa mốc thời gian timeline từ 00:60 thành 01:00. Giữ nhãn mô phỏng cạnh bản đồ và timeline, chú thích demo cũ/ghi tự động/không tiếng, vai trò và chú ý về nguồn. Thu gọn thẻ thông tin video sau khi bỏ các dòng lặp để tránh một khung trống lớn.
- Các câu chuyện âm nhạc, cue và mô tả EventFlow là dữ liệu dùng chung nên phần chữ tương ứng trong texture cockpit cũng được rút; không thay bố cục cockpit. Test live `portfolio-copy-review.cjs` đi qua 8×2 trạng thái dự án, 3 lựa chọn âm nhạc, 3 clip ở 390×844 và 1280×800; test bố cục sáu kích thước, phát nhạc/gameplay, keyboard, privacy và texture đều đạt. `verify-all` đạt 48/48. Đã xem ảnh chụp một số điểm 390/1280, không phải kiểm chứng thẩm mỹ hay thao tác trên mọi thiết bị thật.

## Phạm vi khi gộp PR

- Phiên bản mới nhất chỉ trình bày đoạn ghi hình demo cũ; nguồn game và bundle chơi được không còn được theo dõi trong cây của PR và không được xuất trong bản Pages. Các tệp phát triển còn trên máy làm việc, nhưng nằm trong `.gitignore`.
- Những commit cũ của nhánh PR từng chứa các tệp này, vì vậy cần gộp bằng squash để không đưa các commit đó vào lịch sử `main`. Nhánh PR và lịch sử cũ của nó vẫn tồn tại trong repo riêng tư; việc squash không xóa chúng hay bảo vệ các deployment cũ.
