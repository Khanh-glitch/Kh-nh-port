# HX-9: thông tin cho nhà tuyển dụng

`assets/immersive/src/portfolioData.js` là trung tâm quản lí nội dung khoang
lái, hồ sơ tác phẩm và các liên kết. Cập nhật dữ liệu ở đây rồi chạy
`node scripts/sync-hx9-runtime.mjs` để đồng bộ import map hiện hành.

## Thiết kế biên tập · 15/11/2026

- Màn trung tâm: tên Lê Quốc Khánh, định vị sự kiện / game / âm nhạc, ảnh
  ê-kíp thật từ Một Chút Yêu Thương 3 và lời mời khám phá đảo.
- Màn tác phẩm: ảnh sự kiện và Prompt to Play, luân phiên ba hồ sơ đóng góp
  sau mỗi 14 giây. Mùa Hạ dùng thiết kế bìa chữ; không dùng ảnh chụp website
  có thông báo video lỗi, đồ thị giả hay ảnh tạo sinh thay bằng chứng công việc.
- Màn kết nối: bố cục sáng màu, LinkedIn / GitHub với chữ lớn.
- Đồng hồ dự phòng trở thành dấu nhận diện K. CDU thành mục lục ba lĩnh vực.
  LED hắt sáng (screen index 4) vẫn là đèn, không bị thay bằng bản đồ màn hình.
- Màn kính trên (index 5): chữ trắng, nền quang học tối, bỏ độ mờ 0.55 và
  tint xanh cũ; hiển thị khoảng cách hành trình, trạng thái và tiến độ.
- Hồ sơ tác phẩm là dialog bàn phím native, có ảnh, vai trò, phần đóng góp,
  nguồn xem và audio Mùa Hạ do người xem chủ động phát từ mốc 1:54. Không
  tự phát nhạc/video. Đóng dialog gỡ media; khi đọc hồ sơ, tàu tạm ngừng vẽ
  phía sau để dành tài nguyên cho giao diện và chuẩn bị đảo.

Canvas ở đây chỉ là bề mặt texture của các màn hình 3D: nội dung là ảnh thật
và chữ, không còn hình minh họa vector giả telemetry trên các màn hiển thị.
Màn tĩnh không vẽ lại mỗi frame; cập nhật tối đa một texture / 200 ms khi có
thay đổi, HUD không tạo lại mipmap, luân phiên tác phẩm dừng khi tăng tốc hoặc
khi người xem yêu cầu reduced motion. Hình học và batching HX-9 giữ nguyên.

## Khoảng cách và tiến độ

Khoảng cách hành trình quy đổi từ 12 km về 0 theo các mốc chuẩn bị hoàn tất:
exhibit 20%, môi trường/ánh sáng 20%, chuẩn bị vật liệu 10%, đối tượng đã
biên dịch xong 35%, khung hình chất lượng hiển thị 15%. Đây là tiến độ công
việc có trọng số, không phải phần trăm byte tải, ETA hay khoảng cách địa lý.
Chưa có khung hình đảo READY thì tối đa 99%; 0 km / 100% chỉ xuất hiện khi
đảo thực sự sẵn sàng. Không có bộ đếm thời gian tự tăng phần trăm.
Số đối tượng được phát hiện theo đợt có giới hạn, không quét đồng bộ cả đảo
thêm một lần chỉ để tính phần trăm. Chạy `sync-orbita-entry.mjs` để đồng bộ
các bộ đếm ở Experience, Exhibits và Overlay vào root HTML được deploy.

## Cách chọn thông tin mở đầu

Các nguồn hướng dẫn tuyển dụng đề xuất giới thiệu ngắn, nêu rõ **đóng góp cá
nhân**, có ví dụ công việc và một bước tiếp theo dễ thực hiện. Ví dụ:
[ADPList — portfolio interview và one-pager](https://adplist.substack.com/p/the-best-portfolio-playbook-thats),
[Creativepool — vai trò dự án và lời kêu gọi hành động](https://creativepool.com/magazine/workshop/what-makes-a-digital-portfolio-stand-out-to-employers-and-agencies)
và [UX Design Institute — case study, liên hệ](https://www.uxdesigninstitute.com/blog/hiring-managers-ux-portfolio/).
Vì vậy màn trung tâm nói ngay Khánh làm gì; màn trái đưa hai tác phẩm ở hai
lĩnh vực; màn phải giúp liên hệ. Hồ sơ nhanh cung cấp thêm bối cảnh và đường
dẫn, không bắt nhà tuyển dụng đi hết đảo để biết phần đóng góp.

## Bản đồ thông tin trong repo

- **Một Chút Yêu Thương 3**: điều phối và theo dõi cánh sân khấu, cue và phối
  hợp kỹ thuật. `source/src/stage/shows.ts`, trường `roleTitle` và `roleLines`.
  Link recap là video của ban tổ chức để xem chương trình, không phải khẳng
  định video liệt kê vai trò cá nhân.
- **CoravaMaris**: Audio, Pitch/Presentation và Level Design. Xem mục
  Additional project credits trong `docs/PORTFOLIO_MEDIA.md` và
  `source/src/scene/Cinema.tsx`; video được gắn nhãn là video dự án.
- **Mùa Hạ Thứ 18**: sáng tác, theo `source/src/reality/tracks.ts`; liên kết
  tới reel gốc từ cùng cấu hình.
- **Thanh Âm Của Hòa Bình**: biên soạn mở đầu và chỉnh sửa hậu kỳ, theo
  `source/src/scene/Cinema.tsx` và credit trong `docs/PORTFOLIO_MEDIA.md`.
- **APEX CHAOS**: bản demo được dẫn trong `source/src/content.ts` và repo
  `Khanh-glitch/APEX-CHAOS`. Nút demo là đường dẫn trực tiếp; không gán thêm
  chức danh cá nhân mà nguồn dự án chưa ghi ở màn hình này.
- **LinkedIn và GitHub**: theo `source/src/layout.ts`.

Không ghép hồ sơ `STUDIO` có tên người khác vào hồ sơ Lê Quốc Khánh. Các mục
trên giữ đúng phạm vi đóng góp theo nội dung trong repo và tự thuật của chủ
portfolio; số liệu của một sự kiện không được tự động biến thành thành tích
cá nhân. Thông tin cá nhân khác có thể bổ sung vào nguồn tập trung khi phù hợp.

## Tương tác và kiểm tra

Nội dung nằm trên mesh màn hình thật của HX-9. Màn trung tâm hoặc kính trên
mở đảo; màn tác phẩm mở đúng hồ sơ đang hiển thị; màn kết nối mở LinkedIn
hoặc GitHub. Nút HTML tương đương dùng được bằng bàn phím. Trên màn hình
dọc, dialog giúp đọc các màn phụ khi chúng nằm ngoài góc nhìn; các nút HTML
có chiều cao chạm tối thiểu 44px. Giữ nguyên đường dẫn chơi APEX CHAOS.

Theo yêu cầu của chủ dự án, lần chỉnh này không chạy test trình duyệt/hình
ảnh. Kiểm tra cú pháp, biên dịch và đóng gói không phải xác nhận chất lượng
hiển thị hoặc hiệu năng trên thiết bị thật.
