# Bàn sửa chữ buồng lái HX—9

Một file HTML duy nhất để sửa **toàn bộ chữ** trên 3 màn hình + dải NAV + trang
tiếp cận, rồi xuất ra JSON gửi lại.

Mở `index.html` bằng trình duyệt (double-click, không cần server, không cần build).

## Vòng làm việc

1. **Bấm vào chữ trên màn hình và sửa trực tiếp.** Bản VI là dòng chính, bản EN
   nằm ngay dưới, sửa được cả hai. Ô đang sửa hiện `số ký tự / ngân sách`; vượt
   ngân sách ô đó chuyển sang màu đỏ vì trên kính thật câu sẽ bị thu nhỏ hoặc rớt
   dòng.
2. **Bấm `Tải JSON`.** File `hx9-copy-YYYY-MM-DD.json` chỉ chứa những chỗ đã
   sửa, không chứa toàn bộ nội dung.
3. **Gửi file đó lại** (hoặc bấm `Tóm tắt để gửi` và dán đoạn văn vào chat).
4. Phía repo chạy một lệnh:

   ```bash
   node scripts/apply-cockpit-copy.mjs hx9-copy-2026-11-18.json
   ```

   Lệnh này ghi vào `cockpit_content.json`, `exhibition.js`, chạy lại
   `sync-hx9-runtime.mjs` rồi bật lại các cổng kiểm tra. Thêm `--dry` để xem
   trước, `--no-verify` để chỉ ghi file.

## Có gì trong bàn sửa

| Nhóm | Số ô | Gồm |
|---|---|---|
| 01 · Hồ sơ | 15 | tên, chức danh, câu mở, học vấn, tên màn, nhãn lĩnh vực, 6 chip chân màn |
| 02 · Tác phẩm | 32 | tên màn, đơn vị đếm, 6 × (tên · định dạng · câu lập luận · vai trò), 7 nhãn trạng thái |
| 03 · Một việc đã làm | 25 | tên màn, các nhãn khối, 6 × (kết quả + 3 việc đã làm) |
| 04 · Takeover | 13 | rail, chip, 2 dòng lớn, phím J, thanh nạp, 3 nhãn số, câu góc phải |
| 05 · NAV | 6 | mã, nhãn phải, dòng lớn, 3 câu trạng thái |

## Công cụ

- **Hoàn tác / làm lại** (`Ctrl+Z`, `Ctrl+Shift+Z`) — lịch sử 500 ms một mốc.
- **Tìm** (`Ctrl+F`) làm nổi các ô chứa chữ cần tìm.
- **Tìm & thay** trên mọi ô, có phân biệt hoa thường, có đếm trước khi thay.
- **Đổi tác phẩm đang xem** — màn 02 và 03 cùng đổi theo.
- **Đổi ngôn ngữ hiển thị** (VI + EN / chỉ VI / chỉ EN).
- **Danh sách đã sửa** — mỗi dòng có nút ↺ trả riêng ô đó về như cũ.
- **Lưu tạm trong trình duyệt** — đóng tab không mất; `Xoá mọi sửa đổi` để về bản
  trong mã nguồn.
- **Nạp JSON** — dán hoặc chọn file, để xem lại bản đã gửi.
- **Tải .txt** — toàn bộ chữ hiện tại, dạng dễ dán vào Google Docs.

## Vì sao không sửa bố cục ở đây

Bàn sửa chỉ đổi chữ. Mọi vị trí, cỡ chữ, màu và vùng bấm vẫn do các painter
trong `assets/immersive/src/exhibition.js` quyết định, nên không thể làm hỏng
bố cục buồng lái từ đây.

## Giữ dữ liệu khớp mã nguồn

`index.html` có một khối `/* GENERATED:START */ … /* GENERATED:END */` chứa
danh sách 93 ô. Khối này sinh từ chính các file nguồn:

```bash
node scripts/export-cockpit-copy.mjs          # làm mới
node scripts/export-cockpit-copy.mjs --check  # báo lỗi nếu đã cũ (CI chạy cái này)
```
