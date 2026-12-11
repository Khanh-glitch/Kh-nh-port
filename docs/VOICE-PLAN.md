# MENNIVERSE — vị trí voice và thoại đề xuất

Đây là **danh mục ứng viên**, không phải yêu cầu bật tất cả. Ngoại trừ file báo đảo chưa sẵn sàng đã được nối vào runtime, những câu dưới đây **chưa được thu, tạo âm thanh hoặc gắn sự kiện**. Không thêm lời khẳng định về vai trò/dự án khi chưa có dữ liệu từ chủ portfolio.

## Hướng giọng và quy tắc phát

- Trợ lý buồng lái: bình tĩnh, chính xác, hơi hóm hỉnh; tránh đọc thuật ngữ kỹ thuật dài và tránh giả giọng một diễn viên cụ thể.
- Có thể dùng voice tiếng Anh cùng phụ đề Việt. Hai cột dưới là hai phương án ngôn ngữ, **không đọc nối tiếp cả hai**.
- Mặc định chỉ chọn các câu P1. P2 là gợi ý khi khách cần trợ giúp; P3 dành cho tour tự chọn. Không phát voice theo mọi lần hover/click.
- Chỉ một voice tại một thời điểm. Lời khách chủ động gọi có ưu tiên cao hơn lời tour; hủy câu giới thiệu khi rời khu. Không chen vào nhạc/phim/voice tác phẩm đang phát.
- Có công tắc voice riêng với nhạc/âm môi trường; luôn có phụ đề và khả năng tắt. Không tự tăng âm lượng để vượt tiếng phim.
- Thông báo sai điều kiện: debounce 3,5 giây như file loading hiện tại; đề xuất thêm giới hạn một câu lặp trong 15 giây. Câu giới thiệu khu: tối đa một lần mỗi phiên. Trợ giúp do đứng yên: một lần, sau 12–20 giây không thao tác.
- Thành công chỉ được nói sau tín hiệu thật: đảo first paint, video phát, bridge xác nhận thao tác, liên kết đã được browser chấp nhận. Không dùng voice để che lỗi mạng hoặc giả bộ app đã chạy.
- Khi đang quay hoặc dịch chuyển camera, lời giới thiệu ngắn; phần mô tả dài chỉ phát theo yêu cầu.

P1 = nên có; P2 = hỗ trợ theo ngữ cảnh; P3 = tour/tùy chọn.

## A. Buồng lái HX—9

| Mã | Vị trí / điều kiện | Ưu tiên | Thoại Việt đề xuất | English alternative |
|---|---|---|---|---|
| C01 | Khung buồng lái thực sự sẵn sàng, lần đầu | P1 | Chào mừng lên tàu. Bạn có thể xem tác phẩm trong lúc đảo được chuẩn bị. | Welcome aboard. You can explore the work while the island prepares. |
| C02 | Lần đầu mở ba màn hình | P2 | Hồ sơ bên trái, tác phẩm ở giữa, tài liệu bên phải. Bạn chọn nhịp khám phá. | Profile on the left, work in the centre, details on the right. Explore at your own pace. |
| C03 | Khách chủ động gọi hướng dẫn | P2 | Hãy chọn một tác phẩm. Ba màn hình sẽ cùng chuyển theo lựa chọn đó. | Choose a project. All three displays will follow that selection. |
| C04 | Đứng yên lâu, chưa chọn dự án | P2 | Muốn bắt đầu nhanh? Chọn một tác phẩm trên màn hình giữa. | Looking for a starting point? Choose a project on the centre display. |
| C05 | Chọn ĐẢO/J khi chưa ready | **P1 — đã nối file người dùng** | Đảo vẫn đang được chuẩn bị. Bạn cứ tiếp tục xem tác phẩm nhé. | The island is still loading. Feel free to explore the work while you wait. |
| C06 | Đảo báo ready thật, chưa tự khởi hành | P1 | Đảo đã sẵn sàng. Khi bạn muốn đi, hãy chọn ĐẢO. | The island is ready. Select Island whenever you are. |
| C07 | Khách chủ động khởi hành sau ready | P1 | Đã nhận lệnh. Bắt đầu tiếp cận MENNIVERSE. | Course confirmed. Approaching MENNIVERSE. |
| C08 | Mở ảnh gốc / phóng 1:1 lần đầu | P3 | Đây là ảnh gốc. Bạn có thể đổi ảnh hoặc trở lại tác phẩm. | This is the original image. Browse the set, or return to the project. |
| C09 | Mở tài liệu dài lần đầu | P3 | Tài liệu nằm ngay trên màn hình này. Bạn có thể đọc theo từng phần. | The document stays on this display. Read it one section at a time. |
| C10 | Nhấn phát voice/tác phẩm âm thanh | P3 | Mở bản thu gốc. | Opening the original recording. |
| C11 | Tải đảo lỗi thật hoặc mất kết nối | P1 | Kết nối đến đảo đang gián đoạn. Buồng lái vẫn dùng được; bạn có thể thử lại. | The island connection was interrupted. The cockpit is still available, and you can retry. |

**C05 trong runtime:** `assets/immersive/audio/island-still-loading.mp3`, 74.046 byte, lấy từ Drive ID `1MNbWzpC_5XyMQria8dBP0Ap6oHDnEWGH`. Không tái tạo giọng. Câu C05 ở bảng là bản đề xuất/phụ đề biên tập, **không phải bản chép lời đã được xác minh của file**. Runtime hiện phát nguyên file khi khởi hành quá sớm, đồng thời canopy nháy cam/đỏ; không xếp hàng tự bay lúc tải xong.

## B. Đặt chân lên đảo, di chuyển, điều hướng

| Mã | Vị trí / điều kiện | Ưu tiên | Thoại Việt đề xuất | English alternative |
|---|---|---|---|---|
| N01 | Hạ cánh hoàn tất, quyền điều khiển đã trả | P1 | Đã đến MENNIVERSE. Di chuyển tự do và dùng tâm ngắm để chọn thứ bạn muốn khám phá. | Welcome to MENNIVERSE. Move freely and use the crosshair to choose what interests you. |
| N02 | Đứng yên sau hạ cánh, chưa biết đi | P2 | Dùng W, A, S, D để di chuyển. Di chuột để nhìn quanh. | Use W, A, S and D to move, and the mouse to look around. |
| N03 | Bản đồ mở lần đầu | P2 | Chọn một điểm trên bản đồ để xem hướng đi. | Choose a landmark on the map to see the way. |
| N04 | Chọn một công trình / đặt hướng dẫn đường | P2 | Đã đánh dấu điểm đến. Bạn có thể đổi hướng bất cứ lúc nào. | Destination marked. You can change course at any time. |
| N05 | Vào trạm trung tâm lần đầu | P2 | Bàn mô hình là bản đồ thu nhỏ của đảo. Các console giúp bạn xem hồ sơ và chọn khu tiếp theo. | The miniature maps the island. Use the consoles to read the profile and choose your next stop. |
| N06 | Chọn hồ sơ trên console | P3 | Nội dung đổi ngay trên màn hình này. | The details are now on this display. |
| N07 | Ra khỏi màn hình đang đọc | P3 | Đã trở lại không gian khám phá. | Back to exploring. |
| N08 | Browser tự nhả khóa chuột / Escape | P2 | Đã tạm dừng. Chọn tiếp tục để trở lại góc nhìn. | Paused. Select Resume to return to your view. |
| N09 | Browser từ chối pointer lock | P1 | Trình duyệt chưa cho phép khóa chuột. Hãy chọn tiếp tục để thử lại. | The browser has not allowed pointer lock. Select Resume to try again. |
| N10 | Trở lại buồng lái theo yêu cầu | P2 | Trở lại buồng lái. Các tác phẩm vẫn ở đó khi bạn muốn xem tiếp. | Returning to the cockpit. The work will be there when you return. |

Không nói N06 cho những khu chưa hoàn tất chuyển sang màn có sẵn. N09 không được âm thầm chuyển sang con trỏ tự do rồi tuyên bố đã khôi phục đúng trải nghiệm.

## C. Từng khu trưng bày và tương tác đặc trưng

| Mã | Vị trí / điều kiện | Ưu tiên | Thoại Việt đề xuất | English alternative |
|---|---|---|---|---|
| Z01 | Đến quả cầu / cửa hành lang | P3 | Quả cầu này là một lối vào. Đến gần và chọn nó để bước tiếp. | This sphere is an entrance. Move closer and select it to step inside. |
| Z02 | Vào hành lang, lần đầu | P2 | Bạn đang ở trong hành lang. Chọn lối ra khi muốn trở lại đảo. | You are inside the corridor. Choose the exit when you want to return to the island. |
| Z03 | Đến piano | P3 | Một khoảng dừng cho âm thanh. Hãy thử tương tác với cây đàn. | A quiet stop for sound. Try interacting with the piano. |
| Z04 | Đến Rubik | P3 | Một hệ thống nhỏ để quan sát cách chuyển động và phản hồi kết nối với nhau. | A small system for exploring movement and response. |
| Z05 | Kích hoạt Rubik tăng tốc | P3 | Đã tăng nhịp chuyển động. | Motion accelerated. |
| Z06 | Đến Colossus / Robot | P3 | Chọn một bệ trưng bày để gọi mô hình tương ứng. | Choose a display platform to summon its exhibit. |
| Z07 | Triệu hồi APEX | P3 | Đang gọi APEX CHAOS. | Summoning APEX CHAOS. |
| Z08 | Triệu hồi RAGNAROK | P3 | Đang gọi RAGNAROK: The Last Island. | Summoning RAGNAROK: The Last Island. |
| Z09 | Triệu hồi Heroes | P3 | Đang gọi mô hình Khan từ Heroes Assemble. | Summoning the Khan model from Heroes Assemble. |
| Z10 | Triệu hồi RIPPLE | P3 | Đang gọi mô hình vịt từ RIPPLE. | Summoning the duck model from RIPPLE. |
| Z11 | Đến phòng trưng bày VNG | P3 | Tư liệu nằm trên màn trình chiếu. Chọn màn hình để đổi trang. | The material is on the projection screen. Select the screen to turn the page. |
| Z12 | Đến Contact / Beacon | P2 | Bạn có thể tìm các kênh liên hệ tại đây. Liên kết chỉ mở khi bạn chọn. | Contact channels are available here. Links open only when you choose them. |
| Z13 | Gửi hiệu ứng tín hiệu Beacon | P3 | Đã kích hoạt tín hiệu. | Signal activated. |

Z13 là phản hồi hiệu ứng trong đảo, **không được nói “đã gửi tin nhắn”** nếu không có dịch vụ gửi tin thật. Các câu về chuyên môn/thành tích phải lấy từ catalog đã xác nhận, không suy diễn từ hiệu ứng của mô hình.

## D. Product Lab — vòng preview

| Mã | Vị trí / điều kiện | Ưu tiên | Thoại Việt đề xuất | English alternative |
|---|---|---|---|---|
| P01 | Đến gần lần đầu, preview được mount | P2 | Các preview tự xoay. Chọn một màn hình để dừng; bước ra xa để vòng quay tiếp tục. | The previews rotate on their own. Select a screen to pause the carousel; walk away to let it continue. |
| P02 | Chọn một app, chỉ lần đầu | P2 | Đã giữ màn hình này. Góc nhìn vẫn thuộc quyền điều khiển của bạn. | This screen is held. You still control your view. |
| P03 | Heroes đã có URL playable do chủ portfolio cung cấp — thay câu inline 37 cũ | P1, đề xuất mới; chưa nối audio | Heroes Assemble đã có bản chơi. Chọn màn hình để dừng vòng quay, hoặc mở game gốc. | Heroes Assemble is ready to play. Select the screen to pause the carousel, or open the original game. |
| P04 | Chọn RAGNAROK | P3 | RAGNAROK: The Last Island. | RAGNAROK: The Last Island. |
| P05 | Chọn RIPPLE | P3 | RIPPLE. | RIPPLE. |
| P06 | Chọn MathPath | P3 | MathPath. | MathPath. |
| P07 | Chọn APEX CHAOS | P3 | APEX CHAOS. | APEX CHAOS. |
| P08 | App chưa xác nhận bridge khi khách bấm tiếp | P1 | Trang gốc chưa hỗ trợ thao tác bằng tâm ngắm. Preview vẫn được giữ trên màn hình. | The original app has not enabled crosshair input. Its preview remains on the screen. |
| P09 | App báo lỗi mạng/nhúng, có xác nhận lỗi thật | P1 | Chưa thể mở nội dung từ trang gốc. Bạn có thể thử liên kết gốc. | The original content could not be loaded. You can try its source link. |
| P10 | Đi xa, bỏ chọn preview | P3 | Đã thả màn hình. Vòng quay tiếp tục. | Screen released. The carousel is rotating again. |

Không phát P09 chỉ vì iframe `onload` hoặc timeout: cross-origin không cho biết chắc trang đã render hay chưa. P04–P07 không nên bật mặc định; tên app đã có trên màn hình.

## E. Mini Cinema

| Mã | Vị trí / điều kiện | Ưu tiên | Thoại Việt đề xuất | English alternative |
|---|---|---|---|---|
| F01 | Vào rạp lần đầu | P2 | Chọn một ghế, rồi chọn phim trên màn chiếu. | Choose a seat, then choose a film on the screen. |
| F02 | Đã ngồi, chưa chọn phim | P2 | Danh sách đang ở trên màn chiếu. Dùng tâm ngắm để chọn phim. | The programme is on the screen. Use the crosshair to choose a film. |
| F03 | Phim native chờ thao tác phát | P1 khi bị chặn autoplay | Phim đã được chọn. Chọn phát trên màn chiếu để bắt đầu. | Film selected. Choose Play on the screen to begin. |
| F04 | Drive player không có bridge cho tâm ngắm | P1 khi gặp giới hạn | Trình phát gốc chưa nhận thao tác từ tâm ngắm. Liên kết bản gốc vẫn có sẵn. | The original player cannot receive crosshair input. Its source link is still available. |
| F05 | Phim thực sự kết thúc | P2 | Phim đã kết thúc. Bạn có thể chọn phim khác hoặc tiếp tục khám phá. | The film has ended. Choose another, or continue exploring. |
| F06 | Đứng dậy / rời ghế | P3 | Đã trở lại chế độ khám phá. | Back to exploring. |

Không đọc đè lời phim. Không nói “đang phát” trước sự kiện `playing` hoặc tín hiệu player tương ứng.

## F. FOH / sân khấu / HEX — giữ ngoại lệ FOH

| Mã | Vị trí / điều kiện | Ưu tiên | Thoại Việt đề xuất | English alternative |
|---|---|---|---|---|
| S01 | Đến FOH lần đầu | P3 | Đây là vị trí điều khiển chương trình. Chọn tác phẩm và theo dõi phản hồi trên sân khấu. | This is show control. Choose a work and watch the stage respond. |
| S02 | Chọn track, trước khi khách chủ động Play | P2 | Đã chọn tác phẩm. Chọn phát khi bạn sẵn sàng. | Work selected. Choose Play when you are ready. |
| S03 | Bắt đầu HEX theo yêu cầu | P1 | Đã nhận cue. Bắt đầu chuyển cảnh. | Cue received. Beginning the transition. |
| S04 | HEX hoàn tất sweep | P3 | Không gian mới đã sẵn sàng. | The new space is ready. |
| S05 | YouTube chặn autoplay, có API retry | P1 | Video đang chờ thao tác của bạn. Chọn phát để tiếp tục. | The video is waiting for your action. Choose Play to continue. |
| S06 | Trở về đảo gốc sau HEX | P2 | Trở lại MENNIVERSE. | Returning to MENNIVERSE. |
| S07 | Khách chủ động mở chương trình FOH | P3 | Chương trình và tư liệu của tiết mục nằm ở đây. | The programme and supporting material are here. |

FOH được giữ ngoại lệ bố cục nhiều màn theo yêu cầu. Không lấy ngoại lệ này để mở thêm popout ở các khu khác. Không đổi video/tác phẩm thật thành video giả để tránh giới hạn điều khiển.

## G. Tình huống chung, chỉ khi có điều kiện thật

| Mã | Điều kiện | Ưu tiên | Thoại Việt đề xuất | English alternative |
|---|---|---|---|---|
| E01 | Popup liên kết gốc bị browser chặn | P1 | Trình duyệt đã chặn cửa sổ mới. Hãy cho phép mở liên kết rồi thử lại. | The browser blocked the new window. Allow it, then try again. |
| E02 | Asset mô hình tải lỗi được loader xác nhận | P1 | Mô hình này chưa tải được. Bạn vẫn có thể khám phá phần còn lại của đảo. | This model could not be loaded. The rest of the island is still available. |
| E03 | Người dùng tắt voice | P2 | Đã tắt hướng dẫn bằng giọng nói. | Voice guidance is off. |
| E04 | Người dùng chủ động gọi trợ giúp | P2 | Bạn cần hướng dẫn di chuyển, cách dùng màn hình, hay đường đến một khu? | Would you like help moving, using a display, or finding a landmark? |
| E05 | Hết tour tự chọn | P3 | Phần giới thiệu kết thúc ở đây. Phần còn lại tùy bạn khám phá. | That concludes the introduction. The rest is yours to explore. |

## Bộ tối thiểu nên thu trước

**C01, C05 (dùng file hiện có), C06, C07, N01, N09, P01, P03, P08, F01, F03, F04, S03, S05, E02.**

Những câu còn lại nên để dưới nút trợ giúp/tour thay vì tự phát. Chưa đề nghị thu hàng loạt cho đến khi chốt UI một-màn tại các khu còn lại và giải quyết bridge của các app gốc; thoại không nên mô tả một khả năng chưa tồn tại.
