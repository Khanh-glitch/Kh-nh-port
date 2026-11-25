# Portfolio 2D · HX—9 / 02

Ứng dụng gốc trong ZIP do chủ portfolio cung cấp (React, Vite, GSAP,
Lenis, Canvas 2D và Web Audio). Bố cục, các kênh và tương tác được giữ lại;
nội dung và ảnh đã được thay bằng thông tin từ `assets/immersive/portfolio/`.

Đĩa synth và sequencer **không phát các bản thu thật**. Bản đồ sự kiện, game
Đèn Lồng, timeline và dây patch là mô phỏng của mẫu, không phải dữ liệu hay
thành tích dự án thực; phần giao diện ghi rõ điều này và dẫn đến nguồn gốc khi
có. Ảnh được chuyển từ tư liệu portfolio trong cùng repository.

Bản React được giữ trong `assets/immersive/lite/` làm nguồn tham chiếu và
phương án truy cập bằng bàn phím/công nghệ hỗ trợ. Màn HX—9 / 02 dùng
CanvasTexture của mesh thật: không đặt iframe hay DOM nổi lên mặt kính. Giao
diện canvas có các kênh, cuộn, fader, sequencer, mô phỏng sự kiện, game,
timeline, patchbay và liên kết thật. Các màn hình còn lại giữ hệ thống cũ.

## Giới hạn của bản chuyển

Đây là bản chuyển bố cục React/CSS sang Canvas 2D, **không phải bản chụp
pixel-identical của DOM**. Hiệu ứng slice-warp, game, phổ nhạc, bản đồ sự kiện,
dữ liệu và synth dùng chung code gốc. Một số chi tiết CSS/GSAP, chuyển cảnh,
khung bố cục và tương tác vi mô được thể hiện lại trên canvas thay vì chạy
trực tiếp trong DOM. Cần tiếp tục so sánh trên thiết bị thật; kiểm thử
SwiftShader không chứng minh tương đương trên mọi GPU hay đã ngăn mọi crash.

Để cập nhật sau khi sửa source:

```sh
npm ci --prefix portfolio-lite
node scripts/build-lite-texture.mjs
node scripts/build-portfolio-lite.mjs
node scripts/verify-all.mjs
```

Pages kiểm tra dấu vân tay của nguồn và các module canvas trước khi dựng; font
và giấy phép được lưu cục bộ. Các module import nhau qua URL có phiên bản nội
dung để tránh dùng mã cũ từ cache.
