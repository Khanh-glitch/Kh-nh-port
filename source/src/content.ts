/**
 * Copy for the MENNIVERSE island panels.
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
  role: 'Sản xuất nội dung · sự kiện · trải nghiệm số.',
  email: 'mencan308@gmail.com',
  phone: '+84 328 494 207',
  city: 'TP. Hồ Chí Minh, Việt Nam',
}
/** What each landmark actually holds. The island index in the HUD reads this,
 *  so the index and the panels can never drift into two different sets of
 *  numbers. Keys are exhibit ids from layout.ts. */
export const ISLAND_FACTS: Record<string, string> = {
  station: '19 dự án · bản đồ đảo',
  orb: '28 ảnh biểu diễn',
  piano: '2 bài hát',
  rubik: 'UEH · 2023–2026',
  robot: '2 bệ máy game',
  stage: '3 chương trình',
  cinema: '6 phim',
  products: '5 sản phẩm',
  beacon: '3 kênh · 6 mạng xã hội',
}

export const PANELS: Record<PanelId, PanelContent> = {
  about: {
    id:'about',
    kicker:'HỒ SƠ',
    title:'LÊ QUỐC KHÁNH',
    subtitle:'Sản xuất nội dung · tổ chức sự kiện · thiết kế trải nghiệm số.',
    body:[
      'Sản xuất nội dung video, điều phối hậu trường sự kiện và xây dựng sản phẩm số tương tác.',
    ],
    stats:[
      { k:'Video nhiều lượt xem nhất', v:'1,1M' },
      { k:'Người theo dõi', v:'4.000+' },
      { k:'Dự án tiêu biểu', v:'19' },
    ],
    items:[
      { name:'MENNIVERSE · hồ sơ 3D', meta:'HỒ SƠ 3D', desc:'', url:'https://github.com/Khanh-glitch/Kh-nh-port' },
      { name:'APEX CHAOS', meta:'BẢN CHƠI CÔNG KHAI', desc:'', url:'https://realbae.itch.io/apex-chaos' },
      { name:'EventFlow', meta:'SẢN PHẨM ĐANG DÙNG', desc:'', url:'https://github.com/Khanh-glitch/eventflow-pro' },
    ],
    accent:'#7fdcff',
  },
  orb: {
    id:'orb',
    kicker:'ẢNH BIỂU DIỄN',
    title:'Performance Gallery',
    subtitle:'Hai mươi tám khung ảnh biểu diễn trực tiếp.',
    body:[],
    stats:[
      { k:'Ảnh trong phòng', v:'28' },
      { k:'Kho ảnh gốc', v:'28' },
    ],
    items:[
      { name:'Khoảnh khắc biểu diễn sân khấu', meta:'28 KHUNG ẢNH', desc:'' },
      { name:'Kho ảnh biểu diễn', meta:'DRIVE · 28 TẤM', desc:'', url:'https://drive.google.com/drive/folders/19cJ47NU8SisT4vmFpjh_S8kPbWsJtXuu' },
    ],
    accent:'#b66bff',
    action:{ label:'XEM KHO ẢNH', url:'https://drive.google.com/drive/folders/19cJ47NU8SisT4vmFpjh_S8kPbWsJtXuu' },
  },
  piano: {
    id:'piano',
    kicker:'CÂY ĐÀN',
    title:'Nhạc & bản thu',
    subtitle:'Hai tác phẩm âm nhạc: Mùa Hạ Thứ 18 và Nếu Ngày Mai.',
    body:[],
    stats:[
      { k:'Năm phát hành', v:'2026' },
    ],
    items:[
      { name:'Mùa Hạ Thứ 18', meta:'BẢN THU · UEH', desc:'', url:'https://www.facebook.com/reel/848691413758411' },
      { name:'Nếu Ngày Mai', meta:'SPOTIFY', desc:'', url:'https://open.spotify.com/track/2AkPSNohBGtrZMGeTtwV12' },
    ],
    accent:'#ffd27a',
  },
  rubik: {
    id:'rubik',
    kicker:'KHỐI RUBIK',
    title:'Học vấn & thực hành',
    subtitle:'Đang học ở UEH, đã thực tập sản xuất sự kiện và nghiên cứu AI tạo sinh.',
    body:[],
    stats:[
      { k:'Bắt đầu học', v:'2023' },
      { k:'Tốt nghiệp', v:'10/2026' },
      { k:'Trường', v:'UEH' },
    ],
    items:[
      { name:'UEH · Quản trị dịch vụ sự kiện & giải trí', meta:'HỌC VẤN', desc:'Đại học Kinh tế TP. Hồ Chí Minh.' },
      { name:'Sen Việt · Thực tập sản xuất sự kiện', meta:'THỰC TẬP · 2025–NAY', desc:'Lập kế hoạch, chạy hiện trường, phối hợp nhóm sản xuất và truyền thông.' },
      { name:'Khóa luận · AI & hình ảnh quảng bá', meta:'NGHIÊN CỨU', desc:'' },
    ],
    accent:'#4dd8ff',
  },
  robot: {
    id:'robot',
    kicker:'BỆ MÁY GAME',
    title:'Game & cuộc thi',
    subtitle:'APEX CHAOS, Ragnarok: The Last Island và Prompt To Play (VNGGames).',
    body:[],
    stats:[
      { k:'Tựa game', v:'03' },
    ],
    items:[
      { name:'APEX CHAOS', meta:'BẢN CHƠI', desc:'', url:'https://realbae.itch.io/apex-chaos' },
      { name:'Ragnarok: The Last Island', meta:'MÃ NGUỒN', desc:'', url:'https://github.com/Khanh-glitch/Soul-of-Hero' },
      { name:'Prompt To Play', meta:'BÀI DỰ THI · VNGGAMES', desc:'' },
    ],
    accent:'#ff8a3d',
  },
  apex: {
    id:'apex',
    kicker:'BỆ MÁY · 01',
    title:'APEX CHAOS',
    subtitle:'Bản chơi công khai mở trên trình duyệt, không cần cài và không cần tài khoản.',
    body:[],
    stats:[],
    items:[
      { name:'Chơi bản công khai', meta:'ITCH.IO', desc:'', url:'https://realbae.itch.io/apex-chaos' },
      { name:'Mã nguồn', meta:'GITHUB', desc:'', url:'https://github.com/Khanh-glitch/APEX-CHAOS' },
    ],
    accent:'#ff941f',
    action:{ label:'CHƠI APEX CHAOS', url:'https://realbae.itch.io/apex-chaos' },
  },
  ragnarok: {
    id:'ragnarok',
    kicker:'BỆ MÁY · 02',
    title:'Ragnarok: The Last Island',
    subtitle:'Thế giới sinh tồn đang dựng; bệ máy cho xem một lát cắt bằng 3D.',
    body:[],
    stats:[],
    items:[
      { name:'Mã nguồn', meta:'GITHUB', desc:'', url:'https://github.com/Khanh-glitch/Soul-of-Hero' },
    ],
    accent:'#5dffb0',
    action:{ label:'XEM MÃ NGUỒN', url:'https://github.com/Khanh-glitch/Soul-of-Hero' },
  },
  cinema: {
    id:'cinema',
    kicker:'RẠP PHIM',
    title:'Phim & nội dung',
    subtitle:'Tuyển tập sáu tác phẩm phim ngắn, phim tài liệu và nội dung xã hội.',
    body:[],
    stats:[],
    items:[
      { name:'China Town', meta:'PHIM', desc:'' },
      { name:'Crowd Effect Experiment', meta:'PHIM', desc:'' },
      { name:'Thanh Âm Của Hòa Bình', meta:'PHIM', desc:'' },
      { name:'CoravaMaris', meta:'PHIM', desc:'' },
      { name:'The Foot Betrays You', meta:'PHIM', desc:'' },
      { name:'Unheard · Music Discovery', meta:'PHIM', desc:'' },
    ],
    accent:'#ff4d4d',
  },
  vng: {
    id:'vng',
    kicker:'VNGGAMES · 2026',
    title:'Prompt To Play',
    subtitle:'Bài dự thi game jam của VNGGames: hoàn thiện nguyên mẫu puzzle-RPG trong 24 giờ, đạt Top 26.',
    body:[],
    stats:[
      { k:'Thời gian', v:'24 giờ' },
      { k:'Kết quả', v:'Top 26' },
    ],
    items:[
      { name:'Bản dự thi', meta:'PROTOTYPE PUZZLE-RPG', desc:'' },
      { name:'Quy trình & tư liệu dự thi', meta:'DRIVE', desc:'', url:'https://drive.google.com/drive/folders/1QckgPv5lkzGzJa_-qmg2vfUOUdAVaPMy' },
    ],
    accent:'#e65a26',
  },
  stage: {
    id:'stage',
    kicker:'CHƯƠNG TRÌNH TRỰC TIẾP',
    title:'Sân khấu chính',
    subtitle:'Ba chương trình nghệ thuật và sự kiện trực tiếp.',
    body:[],
    stats:[
      { k:'Quy mô', v:'3 sự kiện' },
      { k:'Vai trò', v:'Cánh sân khấu · Hậu cần' },
    ],
    items:[
      { name:'GET DOWNTOWN 2023', meta:'UEH · 09.12.2023', desc:'' },
      { name:'Một Chút Yêu Thương 3', meta:'Nhà hát Bến Thành · 08.01.2026', desc:'' },
      { name:'Bản Giao Hưởng Xanh', meta:'Cung Văn hóa Lao động · 28.04.2026', desc:'' },
    ],
    accent:'#ff3dcb',
  },
  products: {
    id:'products',
    kicker:'XƯỞNG SẢN PHẨM',
    title:'Sản phẩm số',
    subtitle:'Năm sản phẩm số, trò chơi và công cụ quy trình.',
    body:[],
    stats:[],
    items:[
      { name:'MENNIVERSE', meta:'HỒ SƠ 3D', desc:'', url:'https://github.com/Khanh-glitch/Kh-nh-port' },
      { name:'APEX CHAOS', meta:'GAME TRÌNH DUYỆT', desc:'', url:'https://github.com/Khanh-glitch/APEX-CHAOS' },
      { name:'Alphabet Engine', meta:'MẪU THỬ GAME', desc:'', url:'https://github.com/Khanh-glitch/alphabet-engine' },
      { name:'EventFlow Pro', meta:'CÔNG CỤ SỰ KIỆN', desc:'' },
      { name:'MathPath', meta:'HỌC TOÁN TRỰC TUYẾN', desc:'', url:'https://github.com/Khanh-glitch/MathPath' },
    ],
    accent:'#5dffb0',
  },
  beacon: {
    id:'beacon',
    kicker:'LIÊN HỆ',
    title:'Kênh liên hệ',
    subtitle:'Các kênh liên hệ và hồ sơ trực tuyến.',
    body:[],
    stats:[],
    items:[
      { name:'mencan308@gmail.com', meta:'EMAIL', desc:'Kênh nhận việc và lời mời cộng tác.', url:'mailto:mencan308@gmail.com' },
      { name:'LinkedIn · Quoc Khanh Le', meta:'HỒ SƠ', desc:'Kinh nghiệm và học vấn đầy đủ.', url:'https://www.linkedin.com/in/quockhanh-le/' },
      { name:'GitHub · Khanh-glitch', meta:'MÃ NGUỒN', desc:'Mã nguồn các dự án công khai.', url:'https://github.com/Khanh-glitch' },
    ],
    accent:'#6aa8ff',
    action:{ label:'GỬI EMAIL', url:'mailto:mencan308@gmail.com' },
  },
}
