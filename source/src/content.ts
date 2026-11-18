/**
 * Copy for the MENIVERSE island panels.
 *
 * Rules this file follows, same as the cockpit deck:
 *   · every line carries one fact about the work — if it carries none, it goes;
 *   · no audit stamps ("theo CV", "chưa có bằng chứng", "không khẳng định…");
 *     a limit is written inside the sentence, in plain words;
 *   · no keyword tags, no "Trưng bày: Interactive 3D" self-description;
 *   · Vietnamese prose; room names, product names and event names stay as the
 *     3D signage spells them.
 */
export type PanelId =
  | 'about' | 'orb' | 'piano' | 'rubik' | 'robot' | 'apex'
  | 'ragnarok' | 'cinema' | 'stage' | 'products' | 'beacon' | 'vng'

export interface PanelItem {
  name: string
  /** Short type label under the name, e.g. GAME TRÌNH DUYỆT. */
  meta: string
  desc: string
  url?: string
}
export interface PanelContent {
  id: PanelId
  kicker: string
  title: string
  subtitle: string
  body: string[]
  stats: { k: string; v: string }[]
  items: PanelItem[]
  accent: string
  action?: { label: string; url: string }
}
export const STUDIO = {
  name: 'LÊ QUỐC KHÁNH',
  person: 'LÊ QUỐC KHÁNH',
  role: 'Sản xuất nội dung & trải nghiệm số · UX Creator',
  email: 'mencan308@gmail.com',
  phone: '+84 328 494 207',
  city: 'TP. Hồ Chí Minh, Việt Nam',
}
export const PANELS: Record<PanelId, PanelContent> = {
  about: {
    id:'about',
    kicker:'HỒ SƠ',
    title:'LÊ QUỐC KHÁNH',
    subtitle:'Sản xuất nội dung & trải nghiệm số · UX Creator',
    body:[
      'Viết kịch bản, dựng video, giữ cue ngoài cánh gà, dựng game và sản phẩm web. Mỗi khu trên đảo là một nhóm việc đã làm thật.',
      'Kênh TikTok một mình một người, đêm diễn ở Nhà hát Bến Thành, game mở trên trình duyệt, sản phẩm học Toán — đều có bản xem được ngay.',
    ],
    stats:[
      { k:'Lượt xem một video', v:'1,1M' },
      { k:'Người theo dõi', v:'4.000+' },
      { k:'Hồ sơ trong kho', v:'19' },
    ],
    items:[
      { name:'ORBITA · hồ sơ 3D', meta:'TRẢI NGHIỆM WEBGL', desc:'Buồng lái HX—9 mở màn, rồi hòn đảo 3D đang đứng đây — toàn bộ dựng bằng web.', url:'https://github.com/Khanh-glitch/Kh-nh-port' },
      { name:'EventFlow Pro', meta:'PROTOTYPE QUY TRÌNH', desc:'Từ brief và nhu cầu sản xuất đến BOQ, báo giá, proposal. Chạy được, chưa mở bán.' },
      { name:'APEX CHAOS', meta:'GAME TRÌNH DUYỆT', desc:'Đấu trường 2D mở trên trình duyệt là chơi được, không cần cài, không cần tài khoản.', url:'https://github.com/Khanh-glitch/APEX-CHAOS' },
    ],
  },
  orb: {
    id:'orb',
    kicker:'ẢNH BIỂU DIỄN',
    title:'Performance Gallery',
    subtitle:'Tám khung ảnh chụp trong lúc biểu diễn.',
    body:[
      'Đứng gần một khung để xem ảnh gốc. Kho ảnh đầy đủ 28 tấm nằm trong thư mục bên dưới.',
    ],
    stats:[
      { k:'Ảnh trong phòng', v:'8' },
      { k:'Kho ảnh gốc', v:'28' },
    ],
    items:[
      { name:'Chân dung sân khấu NHP_0440', meta:'ẢNH TRƯNG BÀY', desc:'Một trong tám ảnh trong phòng.' },
      { name:'Kho ảnh biểu diễn', meta:'THƯ MỤC ẢNH', desc:'Toàn bộ 28 tấm, mở bằng Drive.', url:'https://drive.google.com/drive/folders/19cJ47NU8SisT4vmFpjh_S8kPbWsJtXuu' },
    ],
    accent:'#b66bff',
    action:{ label:'XEM KHO ẢNH', url:'https://drive.google.com/drive/folders/19cJ47NU8SisT4vmFpjh_S8kPbWsJtXuu' },
  },
  piano: {
    id:'piano',
    kicker:'NHẠC & BẢN THU',
    title:'Music & Recordings',
    subtitle:'Một bài tự sáng tác, một phần giọng hát phát hành cùng Hồ Đá Chà Gươm.',
    body:[
      'Phím đàn trong phòng bấm được: đứng gần rồi chạm vào phím.',
      'Cả hai bản đều nghe được ở bản phát hành, không phải bản dựng thử.',
    ],
    stats:[
      { k:'Bài tự sáng tác', v:'01' },
      { k:'Bài hát cùng nhóm', v:'01' },
      { k:'Năm phát hành', v:'2026' },
    ],
    items:[
      { name:'Mùa Hạ Thứ 18', meta:'SÁNG TÁC', desc:'Bản do tôi viết; có thu âm và video quay tại UEH.', url:'https://www.facebook.com/reel/848691413758411' },
      { name:'Nếu Ngày Mai', meta:'GIỌNG HÁT', desc:'Phần hát trong tác phẩm của Hồ Đá Chà Gươm, có lyric video chính thức.', url:'https://www.youtube.com/watch?v=179btG24VE8' },
      { name:'Nếu Ngày Mai · Spotify', meta:'BẢN PHÁT HÀNH', desc:'Nghe bản phát hành trên Spotify.', url:'https://open.spotify.com/track/2AkPSNohBGtrZMGeTtwV12' },
    ],
    accent:'#ffd27a',
  },
  rubik: {
    id:'rubik',
    kicker:'HỌC VẤN & THỰC HÀNH',
    title:'Capability Cube',
    subtitle:'Đang học ở UEH, đã thực tập sản xuất sự kiện, làm khóa luận về AI tạo sinh.',
    body:[
      'Quản trị dịch vụ sự kiện & giải trí tại UEH, 2023–2026, dự kiến xong tháng 10/2026.',
      'Sáu mặt của khối là sáu hướng: tổ chức hiện trường, nghiên cứu, thiết kế game, sản phẩm số, nội dung và âm nhạc.',
    ],
    stats:[
      { k:'Bắt đầu học', v:'2023' },
      { k:'Dự kiến xong', v:'10/2026' },
      { k:'Trường', v:'UEH' },
    ],
    items:[
      { name:'UEH · Quản trị dịch vụ sự kiện & giải trí', meta:'HỌC VẤN', desc:'Đại học Kinh tế TP. Hồ Chí Minh, khóa 2023–2026.' },
      { name:'Sen Việt · Thực tập sản xuất sự kiện', meta:'THỰC TẬP', desc:'Hỗ trợ lập kế hoạch, chạy hiện trường, phối hợp nhóm sản xuất, thiết kế và truyền thông.' },
      { name:'Khóa luận · Hình ảnh quảng bá sự kiện có AI', meta:'NGHIÊN CỨU', desc:'So sánh cách nhìn của người làm sản xuất và người tham dự với ấn phẩm do AI tạo ra, tại TP. Hồ Chí Minh.' },
      { name:'ORBITA · web 3D', meta:'SẢN PHẨM', desc:'Buồng lái và hòn đảo 3D đang mở trong tab này.', url:'https://github.com/Khanh-glitch/Kh-nh-port' },
      { name:'APEX CHAOS · thiết kế game', meta:'GAME', desc:'Thiết kế vòng chơi, dựng prototype, tinh chỉnh thao tác qua từng bản.', url:'https://github.com/Khanh-glitch/APEX-CHAOS' },
    ],
    accent:'#4dd8ff',
  },
  robot: {
    id:'robot',
    kicker:'GAME & CUỘC THI',
    title:'Colossus Game Lab',
    subtitle:'Hai bệ máy dựng APEX CHAOS và Ragnarok thành mô hình 3D.',
    body:[
      'Chạm vào bệ để triệu hồi mô hình, hoặc mở hồ sơ game.',
      'Khu Prompt To Play là bài dự thi puzzle-RPG làm trong 24 giờ cho VNGGames.',
    ],
    stats:[
      { k:'Thời gian làm bài', v:'24 giờ' },
      { k:'Kết quả', v:'Top 26' },
      { k:'Game trên bệ', v:'02' },
    ],
    items:[
      { name:'APEX CHAOS', meta:'GAME TRÌNH DUYỆT', desc:'Đấu trường 2D có bản chơi công khai trên itch.io.', url:'https://realbae.itch.io/apex-chaos' },
      { name:'Ragnarok: The Last Island', meta:'GAME ĐANG LÀM', desc:'RPG sinh tồn pixel; hệ thống gameplay và VFX đang dựng theo từng nhóm.', url:'https://github.com/Khanh-glitch/Soul-of-Hero' },
      { name:'Alphabet Engine', meta:'PROTOTYPE', desc:'Roguelite xếp chữ cái thành vũ khí.', url:'https://github.com/Khanh-glitch/alphabet-engine' },
      { name:'Prompt To Play 2026', meta:'CUỘC THI 24 GIỜ', desc:'Prototype puzzle-RPG có tìm đường và nhiều câu đố; kết quả Top 26.' },
    ],
    accent:'#ff8a3d',
  },
  apex: {
    id:'apex',
    kicker:'GAME · ĐẤU TRƯỜNG',
    title:'APEX CHAOS',
    subtitle:'Game đấu trường trình duyệt, engine và bộ tài sản tự làm.',
    body:[
      'Năm đấu trường, ba cách chơi: đấu với máy, đấu tại chỗ, sinh tồn theo đợt. Vũ khí nhặt trên sân.',
      'Mở là chơi, không cần cài và không cần tài khoản.',
    ],
    stats:[
      { k:'Đấu trường', v:'05' },
      { k:'Cách chơi', v:'03' },
      { k:'Commit trong repo', v:'3.582' },
    ],
    items:[
      { name:'Chơi APEX CHAOS', meta:'BẢN CÔNG KHAI', desc:'Bản HTML5 trên itch.io, mở trong tab mới.', url:'https://realbae.itch.io/apex-chaos' },
      { name:'Mã nguồn', meta:'REPOSITORY', desc:'Engine, giao diện và tài sản game trên GitHub.', url:'https://github.com/Khanh-glitch/APEX-CHAOS' },
      { name:'NEWBOT', meta:'NHÂN VẬT', desc:'Robot chiến đấu dựng lại ở khu Colossus; chạm bệ để xem.' },
    ],
    accent:'#ff941f',
    action:{ label:'CHƠI APEX CHAOS', url:'https://realbae.itch.io/apex-chaos' },
  },
  ragnarok: {
    id:'ragnarok',
    kicker:'GAME · ĐANG LÀM',
    title:'Ragnarok: The Last Island',
    subtitle:'RPG sinh tồn pixel: khám phá, tài nguyên, chiến đấu, thời tiết và chu kỳ thế giới.',
    body:[
      'Colossus dựng một lát cắt của thế giới này bằng 3D; mã nguồn mở trên GitHub.',
    ],
    stats:[
      { k:'Engine', v:'Godot' },
      { k:'Đồ hoạ', v:'Pixel art' },
      { k:'Trạng thái', v:'Đang làm' },
    ],
    items:[
      { name:'Soul-of-Hero', meta:'REPOSITORY', desc:'Mã nguồn và lịch sử triển khai trên GitHub.', url:'https://github.com/Khanh-glitch/Soul-of-Hero' },
      { name:'Gameplay & VFX', meta:'ĐANG THỬ', desc:'Cơ chế sinh tồn, bản đồ, boss và hiệu ứng đang được so sánh giữa các bản.' },
    ],
    accent:'#5dffb0',
    action:{ label:'XEM MÃ NGUỒN', url:'https://github.com/Khanh-glitch/Soul-of-Hero' },
  },
  cinema: {
    id:'cinema',
    kicker:'PHIM & NỘI DUNG',
    title:'Mini Cinema',
    subtitle:'Bốn video: phim học phần, phim thử nghiệm và dự án nhóm.',
    body:[
      'Chọn phim trên màn hình để xem bản gốc ngay tại rạp.',
      'Vai trò đổi theo phim: dẫn nhóm, viết lời bình, đứng trước máy quay hoặc dựng hậu kỳ.',
    ],
    stats:[
      { k:'Video', v:'04' },
      { k:'Năm', v:'2026' },
      { k:'Vai trò', v:'Dẫn · Dựng' },
    ],
    items:[
      { name:'China Town', meta:'PHIM HỌC PHẦN', desc:'Dẫn nhóm, viết lời bình và xuất hiện trước máy quay; điểm cao nhất học phần.', url:'https://drive.google.com/file/d/1Q8fq-i-Of1jMqeuFCPNCpLhZTatq4j4h/view' },
      { name:'Crowd Effect Experiment', meta:'PHIM THỬ NGHIỆM', desc:'Ý tưởng, kịch bản, thiết kế thử nghiệm, lồng tiếng và xuất hiện trước ống kính.', url:'https://drive.google.com/file/d/1O5hcaN86PB4KGd9Sb476Mdahqgv6W-bY/view' },
      { name:'War Remnants · Thanh Âm Của Hòa Bình', meta:'PHIM TÀI LIỆU', desc:'Dẫn nhóm và dựng video cho dự án tài liệu học phần.', url:'https://drive.google.com/file/d/1sR4CaGBWVUNnmaIQK-gWbmYP_0W4KDko/view' },
      { name:'CoravaMaris', meta:'DỰ ÁN NHÓM', desc:'Phần âm thanh, trình bày ý tưởng và thiết kế màn chơi.' },
    ],
    accent:'#ff4d4d',
  },
  vng: {
    id:'vng',
    kicker:'VNGGAMES · 2026',
    title:'Prompt To Play',
    subtitle:'Bài dự thi game jam: prototype puzzle-RPG làm trong 24 giờ.',
    body:[
      'Kết hợp tìm đường và nhiều cơ chế giải đố trong một màn chơi ngắn, làm kịp để nộp trong 24 giờ.',
      'Khu trưng bày bốn slide: cuộc thi, nguyên mẫu, quá trình làm và tư liệu.',
    ],
    stats:[
      { k:'Thời gian', v:'24 giờ' },
      { k:'Kết quả', v:'Top 26' },
      { k:'Đơn vị tổ chức', v:'VNGGames' },
    ],
    items:[
      { name:'Prompt To Play 2026', meta:'BÀI DỰ THI', desc:'Prototype puzzle-RPG nộp trong 24 giờ; kết quả Top 26.' },
      { name:'Puzzle-RPG prototype', meta:'GAME JAM', desc:'Tìm đường và các cơ chế giải đố trong một màn chơi ngắn.' },
      { name:'Quy trình & tư liệu dự thi', meta:'BỐN SLIDE', desc:'Cuộc thi, nguyên mẫu, quá trình làm và tư liệu tại khu trưng bày.' },
    ],
    accent:'#e65a26',
  },
  stage: {
    id:'stage',
    kicker:'SÂN KHẤU · HỒ SƠ CHƯƠNG TRÌNH',
    title:'Main Stage',
    subtitle:'Ba chương trình biểu diễn, xem lại từ bàn FOH.',
    body:[
      'Chọn chương trình ở bàn FOH để xem tư liệu và đổi cảnh.',
      'Mỗi hồ sơ ghi phần tôi làm và kết quả chung của chương trình.',
    ],
    stats:[
      { k:'Chương trình', v:'03' },
      { k:'Bàn điều khiển', v:'FOH 3D' },
      { k:'Tư liệu', v:'Ảnh · Video' },
    ],
    items:[
      { name:'GET DOWNTOWN 2023: |SI:N|', meta:'CHƯƠNG TRÌNH', desc:'Footage và ảnh tư liệu chính thức của chương trình tại UEH.' },
      { name:'MỘT CHÚT YÊU THƯƠNG 3', meta:'CHƯƠNG TRÌNH', desc:'Đêm 08.01.2026 tại Nhà hát Bến Thành; giữ cue toàn bộ tiết mục, chương trình trao 500 suất × 2 triệu và 2.000 mũ bảo hiểm.' },
      { name:'BẢN GIAO HƯỞNG XANH', meta:'CHƯƠNG TRÌNH', desc:'Tư liệu chương trình nghệ thuật, kèm nguồn và quyền sử dụng trong khu FOH.' },
    ],
    accent:'#ff3dcb',
  },
  products: {
    id:'products',
    kicker:'SẢN PHẨM SỐ',
    title:'Product Lab',
    subtitle:'Năm màn hình: công cụ sự kiện, nền tảng học, game và chính hồ sơ này.',
    body:[
      'Sản phẩm nào đã mở thì có link dùng thử; cái còn trong nhà thì ghi rõ là chưa mở bán.',
    ],
    stats:[
      { k:'Đã mở công khai', v:'03' },
      { k:'Chưa mở bán', v:'02' },
      { k:'Màn hình', v:'05' },
    ],
    items:[
      { name:'EventFlow Pro', meta:'CHƯA MỞ BÁN', desc:'Demo quy trình brief → nhu cầu sản xuất → BOQ → báo giá → proposal PDF.' },
      { name:'MathPath', meta:'CHƯA MỞ BÁN', desc:'Học Toán chia chặng, luyện tập và phản hồi từng bước; chấm điểm phía server.' },
      { name:'ORBITA', meta:'ĐANG MỞ', desc:'Hồ sơ WebGL có buồng lái mở màn và hòn đảo 3D — chính trải nghiệm đang xem.', url:'https://github.com/Khanh-glitch/Kh-nh-port' },
      { name:'Alphabet Engine', meta:'ĐANG MỞ', desc:'Prototype biến chữ cái thành vũ khí, chiến đấu phản ứng dây chuyền.', url:'https://github.com/Khanh-glitch/alphabet-engine' },
      { name:'APEX CHAOS', meta:'ĐANG MỞ', desc:'Game đấu trường trình duyệt; màn hình hologram dẫn tới bản chơi.', url:'https://github.com/Khanh-glitch/APEX-CHAOS' },
    ],
    accent:'#5dffb0',
  },
  beacon: {
    id:'beacon',
    kicker:'LIÊN HỆ',
    title:'Signal Beacon',
    subtitle:'Ba kênh đang dùng để trao đổi công việc.',
    body:[
      'Hiệu ứng phát tín hiệu ở cột này chỉ là tương tác 3D. Muốn nhắn thật thì dùng email hoặc LinkedIn bên dưới.',
    ],
    stats:[],
    items:[
      { name:'mencan308@gmail.com', meta:'EMAIL', desc:'Kênh nhận việc và lời mời cộng tác.', url:'mailto:mencan308@gmail.com' },
      { name:'LinkedIn · Quoc Khanh Le', meta:'HỒ SƠ', desc:'Kinh nghiệm và học vấn đầy đủ.', url:'https://www.linkedin.com/in/quockhanh-le/' },
      { name:'GitHub · Khanh-glitch', meta:'MÃ NGUỒN', desc:'Các repo công khai của các dự án trong đảo.', url:'https://github.com/Khanh-glitch' },
    ],
    accent:'#6aa8ff',
    action:{ label:'GỬI EMAIL', url:'mailto:mencan308@gmail.com' },
  },
}
