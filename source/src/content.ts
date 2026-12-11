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
  | 'ragnarok' | 'heroes' | 'ripple' | 'cinema' | 'stage' | 'products' | 'beacon' | 'vng'

export interface PanelItem {
  projectId?: string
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
  role: 'UX Creator · Game Product · Video Editor',
  email: 'mencan308@gmail.com',
  phone: '+84 328 494 207',
  city: 'TP. Hồ Chí Minh, Việt Nam',
}
/** What each landmark actually holds. The island index in the HUD reads this,
 *  so the index and the panels can never drift into two different sets of
 *  numbers. Keys are exhibit ids from layout.ts. */
export const ISLAND_FACTS: Record<string, string> = {
  station: '3 góc nhìn · bản đồ trải nghiệm',
  orb: '28 ảnh biểu diễn',
  piano: '2 bài hát',
  rubik: 'UEH · 2023–2026',
  robot: '4 bệ máy game',
  stage: '3 chương trình',
  cinema: '8 phim · 2 trailer tuyển chọn',
  products: '5 sản phẩm',
  beacon: '3 kênh · 6 mạng xã hội',
}

export const PANELS: Record<PanelId, PanelContent> = {
  about: {
    id:'about',
    kicker:'HỒ SƠ',
    title:'LÊ QUỐC KHÁNH',
    subtitle:'UX Creator · Game Product · Video Editor',
    body:[
      'Kết nối ý tưởng, hình ảnh và tương tác thành những dự án có thể xem, chơi và khám phá.',
      'Từ Que Quá Quao đến RIPPLE, từ trailer Heroes Assemble đến Một Chút Yêu Thương: mỗi dự án là một cách thử nghiệm nhịp kể chuyện, phản hồi và sự tham gia của người xem.',
      'Đã tốt nghiệp UEH ngành Quản trị dịch vụ sự kiện và giải trí. Hiện là nhân sự theo dự án tại Sen Việt.',
      'Cockpit là hồ sơ tuyển dụng đầy đủ. Hòn đảo này là phần khám phá thêm: chọn Robot để xem game, Cinema để xem phim, hoặc ghé khu sản phẩm để tiếp tục tìm hiểu.',
    ],
    stats:[
      { k:'Góc nhìn chính', v:'UX Creator' },
      { k:'Học vấn', v:'UEH' },
      { k:'Thực hành', v:'Sen Việt' },
    ],
    items:[
      { name:'UX Creator', meta:'NỘI DUNG · TƯƠNG TÁC · TRẢI NGHIỆM', desc:'Que Quá Quao → RIPPLE → Heroes Assemble Cinematic Trailer → Một Chút Yêu Thương.' },
      { name:'Game Product', meta:'GAMEPLAY · HỆ THỐNG · PHẢN HỒI', desc:'RIPPLE → Heroes Assemble → RAGNAROK: The Last Island → Apex Chaos.' },
      { name:'Video Editor', meta:'TRAILER · CONCEPT FILM · STORYTELLING', desc:'Heroes Assemble và SCAMMAZE Cinematic Trailer, VEINORA, BigBass Splash Ads và Thanh Âm Của Hòa Bình.' },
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
    subtitle:'Đã tốt nghiệp UEH ngành quản trị dịch vụ sự kiện và giải trí; hiện là nhân sự theo dự án tại Sen Việt.',
    body:[],
    stats:[
      { k:'Bắt đầu học', v:'2023' },
      { k:'Tình trạng', v:'Đã tốt nghiệp' },
      { k:'Trường', v:'UEH' },
    ],
    items:[
      { name:'UEH · Quản trị dịch vụ sự kiện & giải trí', meta:'ĐÃ TỐT NGHIỆP', desc:'Đại học Kinh tế TP. Hồ Chí Minh.' },
      { name:'Sen Việt · Nhân sự theo dự án', meta:'SẢN XUẤT SỰ KIỆN', desc:'Điều phối cánh sân khấu và phối hợp các bộ phận hiện trường.' },
      { name:'Khóa luận · AI & hình ảnh quảng bá', meta:'NGHIÊN CỨU', desc:'' },
    ],
    accent:'#4dd8ff',
  },
  robot: {
    id:'robot',
    kicker:'BỆ MÁY GAME',
    title:'Game & cuộc thi',
    subtitle:'Bốn thế giới game bên Colossus và bài dự thi Prompt To Play (VNGGames).',
    body:[],
    stats:[
      { k:'Bệ mô hình', v:'04' },
    ],
    items:[
      { name:'APEX CHAOS', meta:'BẢN CHƠI', desc:'', url:'https://realbae.itch.io/apex-chaos' },
      { name:'Ragnarok: The Last Island', meta:'HỒ SƠ', desc:'', url:'https://github.com/Khanh-glitch/RAGNAROK-THE-LAST-ISLAND' },
      { name:'HEROES ASSEMBLE', meta:'HỒ SƠ', desc:'Mô hình Khan trích trực tiếp từ game.', url:'https://github.com/Khanh-glitch/HEROES-ASSEMBLE-SHOWCASE' },
      { name:'RIPPLE', meta:'CHƠI TRÊN WEB', desc:'Vịt cao su và vòng sóng trên mặt nước.', url:'https://ripple-five-xi.vercel.app/' },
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
      { name:'Hồ sơ dự án', meta:'GITHUB', desc:'', url:'https://github.com/Khanh-glitch/APEX-CHAOS-SHOWCASE' },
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
      { name:'Hồ sơ dự án', meta:'GITHUB', desc:'', url:'https://github.com/Khanh-glitch/RAGNAROK-THE-LAST-ISLAND' },
    ],
    accent:'#5dffb0',
    action:{ label:'XEM HỒ SƠ', url:'https://github.com/Khanh-glitch/RAGNAROK-THE-LAST-ISLAND' },
  },
  heroes: {
    id:'heroes',
    kicker:'BỆ MÁY · 03',
    title:'HEROES ASSEMBLE',
    subtitle:'Thành Cát Tư Hãn trong thế đứng chiến đấu, cầm cung và mang loan đao từ bản game.',
    body:[],
    stats:[],
    items:[
      { name:'Hồ sơ dự án', meta:'TRAILER & HỆ THỐNG', desc:'Ảnh, trailer và phần giới thiệu trò chơi.', url:'https://github.com/Khanh-glitch/HEROES-ASSEMBLE-SHOWCASE' },
    ],
    accent:'#62ead4',
    action:{ label:'XEM HEROES ASSEMBLE', url:'https://github.com/Khanh-glitch/HEROES-ASSEMBLE-SHOWCASE' },
  },
  ripple: {
    id:'ripple',
    kicker:'BỆ MÁY · 04',
    title:'RIPPLE',
    subtitle:'Vịt cao su nguyên mẫu từ game. Chạm vào mô hình để thấy vòng sóng lan trên mặt nước.',
    body:[],
    stats:[],
    items:[
      { name:'Chơi ngay', meta:'BẢN WEB', desc:'Thả vật, tạo sóng và điều khiển những gì nổi trên mặt nước.', url:'https://ripple-five-xi.vercel.app/' },
    ],
    accent:'#fbd563',
    action:{ label:'CHƠI RIPPLE', url:'https://ripple-five-xi.vercel.app/' },
  },
  cinema: {
    id:'cinema',
    kicker:'RẠP PHIM',
    title:'Phim & nội dung',
    subtitle:'Hai trailer gameplay tuyển chọn, cùng sáu phim ngắn, phim tài liệu và nội dung xã hội.',
    body:[],
    stats:[],
    items:[
      { name:'Heroes Assemble · Cinematic Game Trailer (Final)', meta:'01 · TRAILER TUYỂN CHỌN', desc:'' },
      { name:'SCAMMAZE · Cinematic Gameplay Trailer', meta:'02 · TRAILER TUYỂN CHỌN', desc:'' },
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
      { name:'MENNIVERSE', meta:'TRẢI NGHIỆM TRỰC TIẾP · PAGES.DEV', desc:'', url:'https://menniverse.pages.dev/' },
      { name:'APEX CHAOS', meta:'CHƠI TRỰC TIẾP · PAGES.DEV', desc:'', url:'https://apex-chaos.pages.dev/' },
      { name:'Ragnarok: The Last Island', meta:'HỒ SƠ CÔNG KHAI', desc:'', url:'https://github.com/Khanh-glitch/RAGNAROK-THE-LAST-ISLAND' },
      { name:'EventFlow Pro', meta:'CÔNG CỤ SỰ KIỆN', desc:'' },
      { name:'MathPath', meta:'HỌC TOÁN TRỰC TUYẾN', desc:'', url:'https://mathpath.mencan308.workers.dev/' },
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

// project-catalog:generated:start
// Generated by scripts/sync-project-catalog.mjs; edit the authored cockpit data.
export const ISLAND_PROJECTS = [
  {
    "id": "heroes-assemble-cinematic",
    "name": "HEROES ASSEMBLE Cinematic Trailer",
    "section": "film-content",
    "role": "Dựng trailer · Định hướng sáng tạo",
    "summary": "Trailer cinematic của Heroes Assemble.",
    "points": [],
    "outcome": "",
    "image": "editing-heroes-cover.webp",
    "source": "https://drive.google.com/file/d/1UkDh5z0odHn56SxOVeIFSeN4emRhJ8Vx/view",
    "target": "",
    "links": [],
    "missing": false
  },
  {
    "id": "ripple",
    "name": "RIPPLE",
    "section": "games-interactive",
    "role": "Thiết kế trải nghiệm · Phản hồi vật lý · Sản xuất hình và âm",
    "summary": "Người chơi chọn nơi thả vật, đọc gợn sóng và dùng hệ quả của mỗi lần chạm để quyết định lượt tiếp theo.",
    "points": [
      "Lúc thả, vật bắt đầu rơi từ đúng vị trí đã thấy khi giữ để thao tác có thể dự đoán.",
      "Giữ chuyển động mặt nước và những lớp âm nhỏ để người chơi nghe, thấy được hệ quả.",
      "Tách trải nghiệm giữ–căn–thả khỏi phần trang trí: người chơi phải hiểu thao tác ngay lượt đầu."
    ],
    "outcome": "",
    "image": "deck-ripple.webp",
    "source": "https://github.com/Khanh-glitch/RIPPLE/blob/main/README.md",
    "target": "https://ripple-five-xi.vercel.app/",
    "links": [],
    "missing": false
  },
  {
    "id": "mot-chut-yeu-thuong-3",
    "name": "Một Chút Yêu Thương 3",
    "section": "live-production",
    "role": "Điều phối cánh sân khấu · Theo dõi cue · Bộ đàm",
    "summary": "Đêm diễn tại Nhà hát Bến Thành, 08.01.2026. Giữ cánh gà suốt chương trình: nghệ sĩ sẵn sàng, thứ tự ra vào, vị trí trên sân khấu và cue báo qua bộ đàm.",
    "points": [
      "Theo dõi nghệ sĩ sẵn sàng cho tiết mục kế tiếp",
      "Báo cue cho kỹ thuật và stage manager qua bộ đàm",
      "Giữ vị trí biểu diễn đúng như đã tập"
    ],
    "outcome": "Giữ cue toàn bộ tiết mục; chương trình trao 500 suất × 2 triệu và 2.000 mũ bảo hiểm.",
    "image": "mot-chut-yeu-thuong-3.webp",
    "source": "https://plo.vn/mot-chut-yeu-thuong-lan-3-thap-sang-niem-tin-cho-nan-nhan-tai-nan-giao-thong-post890553.html",
    "target": "",
    "links": [
      {
        "label": "Báo Pháp Luật TP.HCM",
        "url": "https://plo.vn/mot-chut-yeu-thuong-lan-3-thap-sang-niem-tin-cho-nan-nhan-tai-nan-giao-thong-post890553.html",
        "kind": "event_context"
      },
      {
        "label": "Báo SGGP",
        "url": "https://www.sggp.org.vn/mot-chut-yeu-thuong-xoa-diu-noi-dau-tai-nan-giao-thong-post832615.html",
        "kind": "event_context"
      }
    ],
    "missing": false
  },
  {
    "id": "que-qua-quao",
    "name": "Que Quá Quao",
    "section": "film-content",
    "role": "Kịch bản · Dựng video · Lồng tiếng · Vận hành kênh",
    "summary": "Kênh TikTok 2026, một người giữ trọn vòng: chọn đề, viết kịch bản, dựng, lồng tiếng, đăng bài, giữ nhịp ra video. Không có ê-kíp phía sau.",
    "points": [
      "Viết kịch bản và lên lịch đăng video",
      "Dựng video, thu và xử lý giọng",
      "Đăng bài, trả lời bình luận, giữ nhịp ra video"
    ],
    "outcome": "Một video đạt 1,1 triệu lượt xem; kênh đã vượt 4.000 người theo dõi.",
    "image": "que-qua-quao.webp",
    "source": "https://www.tiktok.com/@quequaquao/video/7530989283956559122",
    "target": "",
    "links": [
      {
        "label": "Kênh TikTok",
        "url": "https://www.tiktok.com/@quequaquao",
        "kind": "profile"
      },
      {
        "label": "Video nổi bật",
        "url": "https://www.tiktok.com/@quequaquao/video/7530989283956559122",
        "kind": "original"
      }
    ],
    "missing": false
  },
  {
    "id": "heroes-assemble",
    "name": "Heroes Assemble",
    "section": "games-interactive",
    "role": "Định hướng sáng tạo · Thiết kế chiến đấu · Dựng cinematic",
    "summary": "Game đối kháng trên trình duyệt. Mỗi đấu sĩ có bộ chiêu, vai trò và cách thay đổi nhịp trận riêng.",
    "points": [
      "Thiết kế chuỗi đánh xác nhận đòn trúng để mở cửa sổ dùng tuyệt kỹ.",
      "Dựng góc máy và hiệu ứng để cú ra chiêu đọc được mà không tách rời trận đấu.",
      "Thử lại các nhịp đánh, góc quay và khả năng nhìn rõ hiệu ứng trên từng cảnh."
    ],
    "outcome": "",
    "image": "heroes-gameplay-v2.webp",
    "source": "https://drive.google.com/file/d/1UkDh5z0odHn56SxOVeIFSeN4emRhJ8Vx/view",
    "target": "",
    "links": [],
    "missing": false
  },
  {
    "id": "apex-chaos",
    "name": "APEX CHAOS",
    "section": "games-interactive",
    "role": "Định hướng · Thiết kế trải nghiệm",
    "summary": "Đấu trường 2D chạy thẳng trên trình duyệt: nhiều đấu sĩ, vũ khí nhặt trên sân, năm đấu trường, ba cách chơi — đấu với máy, đấu tại chỗ, sinh tồn theo đợt.",
    "points": [
      "Thiết kế 5 đấu trường và 3 chế độ chơi",
      "Viết yêu cầu, kiểm thử, chỉnh vòng lặp chiến đấu",
      "Duy trì và cập nhật các bản phát hành"
    ],
    "outcome": "Bản công khai trên itch.io — mở là chơi, không cần cài, không cần tài khoản.",
    "image": "deck-apex.webp",
    "source": "https://github.com/Khanh-glitch/APEX-CHAOS-SHOWCASE",
    "target": "https://apex-chaos.pages.dev/",
    "links": [
      {
        "label": "Chơi APEX CHAOS",
        "url": "https://apex-chaos.pages.dev/",
        "kind": "playable_link"
      },
      {
        "label": "Chơi APEX CHAOS",
        "url": "https://realbae.itch.io/apex-chaos",
        "kind": "play"
      },
      {
        "label": "Hồ sơ APEX CHAOS",
        "url": "https://github.com/Khanh-glitch/APEX-CHAOS-SHOWCASE",
        "kind": "showcase"
      }
    ],
    "missing": false
  },
  {
    "id": "ragnarok-the-last-island",
    "name": "Ragnarok: The Last Island",
    "section": "games-interactive",
    "role": "Định hướng sáng tạo · Thiết kế hệ thống",
    "summary": "Ragnarok: The Last Island là trải nghiệm sinh tồn có quy luật: khám phá, thu thập, chế tạo, chiến đấu và tiến trình dài hạn. Phần thiết kế gồm vòng lặp sinh tồn, các hệ thống và những vòng thử nghiệm.",
    "points": [
      "Định hướng vòng lặp sinh tồn và các hệ thống",
      "Thiết kế và thử nghiệm các vòng chơi sinh tồn"
    ],
    "outcome": "Đang phát triển. Video gameplay và hồ sơ thiết kế có thể xem trong MENNIVERSE.",
    "image": "ragnarok-gameplay-v2.webp",
    "source": "https://github.com/Khanh-glitch/RAGNAROK-THE-LAST-ISLAND",
    "target": "",
    "links": [
      {
        "label": "Hồ sơ Ragnarok: The Last Island",
        "url": "https://github.com/Khanh-glitch/RAGNAROK-THE-LAST-ISLAND",
        "kind": "showcase"
      }
    ],
    "missing": false
  },
  {
    "id": "prompt-to-play-vnggames",
    "name": "Prompt To Play · VNGGames",
    "section": "games-interactive",
    "role": "Âm thanh · Trình bày ý tưởng · Thiết kế màn chơi",
    "summary": "Bài dự thi Prompt To Play của VNGGames (dự án nhóm CoravaMaris): thiết kế màn chơi, xử lý âm thanh và trình bày nguyên mẫu puzzle-RPG hoàn chỉnh trong 24 giờ.",
    "points": [
      "Thiết kế màn chơi và nhịp giải đố puzzle-RPG",
      "Phụ trách âm thanh cho nguyên mẫu dự thi",
      "Xây dựng slide và trực tiếp trình bày ý tưởng"
    ],
    "outcome": "Hoàn thành nguyên mẫu chơi được trong 24 giờ, đạt Top 26 cuộc thi.",
    "image": "prompt-to-play-vnggames.webp",
    "source": "https://drive.google.com/drive/folders/1QckgPv5lkzGzJa_-qmg2vfUOUdAVaPMy",
    "target": "",
    "links": [
      {
        "label": "Tư liệu dự thi",
        "url": "https://drive.google.com/drive/folders/1QckgPv5lkzGzJa_-qmg2vfUOUdAVaPMy",
        "kind": "original"
      }
    ],
    "missing": false
  },
  {
    "id": "scammaze-cinematic",
    "name": "SCAMMAZE Cinematic Trailer",
    "section": "film-content",
    "role": "Trailer giới thiệu",
    "summary": "Trailer gameplay của SCAMMAZE.",
    "points": [],
    "outcome": "",
    "image": "editing-scammaze-cover.webp",
    "source": "https://drive.google.com/file/d/1DwwedjkDo5SOYvS_CAh1V-DJAe8lssAX/view",
    "target": "",
    "links": [],
    "missing": false
  },
  {
    "id": "china-town",
    "name": "China Town",
    "section": "film-content",
    "role": "Trưởng nhóm · Voice-over · Diễn xuất",
    "summary": "Phim quảng bá điểm đến sản xuất theo nhóm: dẫn nhóm, viết lời bình, lồng tiếng và diễn trước máy quay.",
    "points": [
      "Điều phối nhóm và giữ tiến độ sản phẩm",
      "Lồng tiếng và diễn trước máy quay"
    ],
    "outcome": "Điểm cao nhất học phần; video được vài nghìn lượt xem trên Facebook.",
    "image": "china-town.webp",
    "source": "https://drive.google.com/file/d/1Q8fq-i-Of1jMqeuFCPNCpLhZTatq4j4h/view",
    "target": "",
    "links": [
      {
        "label": "Xem video gốc",
        "url": "https://drive.google.com/file/d/1Q8fq-i-Of1jMqeuFCPNCpLhZTatq4j4h/view",
        "kind": "original"
      }
    ],
    "missing": false
  },
  {
    "id": "crowd-effect-experiment",
    "name": "Crowd Effect Experiment",
    "section": "film-content",
    "role": "Ý tưởng · Kịch bản · Thử nghiệm · Voice-over · Lên hình",
    "summary": "Một thử nghiệm về hành vi đám đông, kể bằng hình ảnh và giọng nói; phần việc trải từ ý tưởng, kịch bản, thiết kế thử nghiệm đến phần thể hiện.",
    "points": [
      "Viết ý tưởng và kịch bản",
      "Thiết kế thử nghiệm",
      "Lồng tiếng và lên hình"
    ],
    "outcome": "",
    "image": "crowd-effect-frame.png",
    "source": "https://drive.google.com/file/d/1O5hcaN86PB4KGd9Sb476Mdahqgv6W-bY/view",
    "target": "",
    "links": [
      {
        "label": "Video nguyên bản",
        "url": "https://drive.google.com/file/d/1O5hcaN86PB4KGd9Sb476Mdahqgv6W-bY/view",
        "kind": "original"
      }
    ],
    "missing": false
  },
  {
    "id": "war-remnants-documentary",
    "name": "War Remnants Documentary",
    "section": "film-content",
    "role": "Trưởng nhóm · Biên tập video",
    "summary": "Dự án tư liệu thực hiện tại Bảo tàng Chứng tích Chiến tranh: dẫn nhóm sản xuất và biên tập video.",
    "points": [
      "Dẫn nhóm sản xuất",
      "Biên tập video"
    ],
    "outcome": "",
    "image": "thanh-am-frame.png",
    "source": "https://drive.google.com/file/d/1sR4CaGBWVUNnmaIQK-gWbmYP_0W4KDko/view",
    "target": "",
    "links": [
      {
        "label": "Video nguyên bản",
        "url": "https://drive.google.com/file/d/1sR4CaGBWVUNnmaIQK-gWbmYP_0W4KDko/view",
        "kind": "original"
      }
    ],
    "missing": false
  },
  {
    "id": "veinora-interior-film",
    "name": "VEINORA Interior Film",
    "section": "film-content",
    "role": "Biên tập video",
    "summary": "Video giới thiệu một concept thiết kế nội thất. Phần biên tập tập trung vào nhịp dựng và cách truyền đạt ý tưởng không gian.",
    "points": [
      "Biên tập video giới thiệu concept"
    ],
    "outcome": "",
    "image": "",
    "source": "https://drive.google.com/file/d/1EbOndbX6Dd3Sd7Z_jm9yjuQPM8YKiyYH/view",
    "target": "",
    "links": [
      {
        "label": "Video nguyên bản",
        "url": "https://drive.google.com/file/d/1EbOndbX6Dd3Sd7Z_jm9yjuQPM8YKiyYH/view",
        "kind": "original"
      }
    ],
    "missing": false
  },
  {
    "id": "motivational-voiceover",
    "name": "Motivational Voice-over",
    "section": "film-content",
    "role": "Voice-over",
    "summary": "Mẫu voice-over theo hướng truyền cảm hứng, thể hiện nhịp điệu và năng lượng giọng kể.",
    "points": [
      "Đọc voice-over"
    ],
    "outcome": "",
    "image": "",
    "source": "https://drive.google.com/file/d/1cvvIfw154wCIpcGK_S4fpzkUlRDmplkb/view",
    "target": "",
    "links": [
      {
        "label": "Nghe bản gốc",
        "url": "https://drive.google.com/file/d/1cvvIfw154wCIpcGK_S4fpzkUlRDmplkb/view",
        "kind": "original"
      }
    ],
    "missing": false
  },
  {
    "id": "historical-voiceover",
    "name": "Historical Voice-over",
    "section": "film-content",
    "role": "Voice-over",
    "summary": "Mẫu voice-over mang sắc thái tư liệu, phóng sự và lịch sử.",
    "points": [
      "Đọc voice-over"
    ],
    "outcome": "",
    "image": "",
    "source": "https://drive.google.com/file/d/1uKsSNLJGACpJOpttvteuexWEZr-Oj8NH/view",
    "target": "",
    "links": [
      {
        "label": "Nghe bản gốc",
        "url": "https://drive.google.com/file/d/1uKsSNLJGACpJOpttvteuexWEZr-Oj8NH/view",
        "kind": "original"
      }
    ],
    "missing": false
  },
  {
    "id": "thanh-am-cua-hoa-binh",
    "name": "THANH ÂM CỦA HÒA BÌNH - Storytelling Vlog",
    "section": "film-content",
    "role": "Trưởng nhóm · Biên tập video",
    "summary": "",
    "points": [],
    "outcome": "",
    "image": "thanh-am-frame.png",
    "source": "https://drive.google.com/file/d/1sR4CaGBWVUNnmaIQK-gWbmYP_0W4KDko/view",
    "target": "",
    "links": [],
    "missing": false
  },
  {
    "id": "get-downtown-2023",
    "name": "GET DOWNTOWN 2023",
    "section": "live-production",
    "role": "Hậu cần · Xử lý rủi ro · Hỗ trợ tiền sự kiện",
    "summary": "GET DOWNTOWN 2023 là live concert do câu lạc bộ tổ chức theo mô hình tập thể. Trong đó: hậu cần, xử lý rủi ro và các đầu việc tiền sự kiện.",
    "points": [
      "Hỗ trợ hậu cần và các đầu việc trước show",
      "Phối hợp xử lý rủi ro phát sinh"
    ],
    "outcome": "",
    "image": "get-downtown-2023.png",
    "source": "https://youth.ueh.edu.vn/tin-tuc/clb-giai-dieu-tre-live-concert-get-downtown-2023-sin/",
    "target": "",
    "links": [
      {
        "label": "UEH Youth — Tổng kết chương trình",
        "url": "https://youth.ueh.edu.vn/tin-tuc/clb-giai-dieu-tre-live-concert-get-downtown-2023-sin/",
        "kind": "event_context"
      }
    ],
    "missing": false
  },
  {
    "id": "ban-giao-huong-xanh",
    "name": "Bản Giao Hưởng Xanh",
    "section": "live-production",
    "role": "Điều phối cánh sân khấu · Phối hợp cue",
    "summary": "Bản Giao Hưởng Xanh là chương trình nhiều lớp vận hành. Điều phối cánh sân khấu: hoạt động biểu diễn, thứ tự nghệ sĩ và cue qua bộ đàm.",
    "points": [
      "Theo dõi lượt ra vào và chuẩn bị tiết mục",
      "Hỗ trợ vị trí và phối hợp qua bộ đàm"
    ],
    "outcome": "",
    "image": "ban-giao-huong-xanh-context.jpg",
    "source": "https://nld.com.vn/ldld-tphcm-chinh-thuc-khai-mac-thang-cong-nhan-2026-196260428195216262.htm",
    "target": "",
    "links": [
      {
        "label": "Báo Người Lao Động",
        "url": "https://nld.com.vn/ldld-tphcm-chinh-thuc-khai-mac-thang-cong-nhan-2026-196260428195216262.htm",
        "kind": "event_context"
      }
    ],
    "missing": false
  },
  {
    "id": "neu-ngay-mai",
    "name": "Nếu Ngày Mai",
    "section": "music-performance",
    "role": "Giọng hát",
    "summary": "Phần giọng hát trong tác phẩm phát hành cùng Hồ Đá Chà Gươm. Bản chính thức có trên Spotify và kèm lyric video.",
    "points": [
      "Thu giọng hát cho bản phát hành"
    ],
    "outcome": "Có mặt trên Spotify và lyric video chính thức.",
    "image": "neu-ngay-mai.webp",
    "source": "https://open.spotify.com/track/2AkPSNohBGtrZMGeTtwV12",
    "target": "",
    "links": [
      {
        "label": "Spotify",
        "url": "https://open.spotify.com/track/2AkPSNohBGtrZMGeTtwV12",
        "kind": "listen"
      },
      {
        "label": "Official lyric video",
        "url": "https://www.youtube.com/watch?v=179btG24VE8",
        "kind": "watch"
      }
    ],
    "missing": false
  },
  {
    "id": "mua-ha-thu-18",
    "name": "Mùa Hạ Thứ 18",
    "section": "music-performance",
    "role": "Sáng tác",
    "summary": "“Mùa Hạ Thứ 18” là ca khúc sáng tác. Bản thu và video được quay tại UEH, chia sẻ dưới dạng reel.",
    "points": [
      "Sáng tác ca khúc"
    ],
    "outcome": "",
    "image": "mua-ha-frame.png",
    "source": "https://www.facebook.com/reel/848691413758411",
    "target": "",
    "links": [
      {
        "label": "Reel gốc",
        "url": "https://www.facebook.com/reel/848691413758411",
        "kind": "original"
      }
    ],
    "missing": false
  },
  {
    "id": "live-performance",
    "name": "Biểu diễn trực tiếp",
    "section": "music-performance",
    "role": "Biểu diễn trực tiếp · Giọng hát",
    "summary": "Tuyển tập ảnh ghi lại phần biểu diễn trực tiếp, từ những khung cận cảnh đến các lần hát cùng tập thể.",
    "points": [
      "Biểu diễn trực tiếp"
    ],
    "outcome": "",
    "image": "live-performance.webp",
    "source": "",
    "target": "",
    "links": [],
    "missing": false
  },
  {
    "id": "mathpath",
    "name": "MathPath",
    "section": "digital-products",
    "role": "Thiết kế lộ trình học · Phát triển sản phẩm web",
    "summary": "Học Toán theo từng chặng với Living Board, cơ chế mastery và chấm điểm tự động phía server sau mỗi bước luyện tập.",
    "points": [
      "Thiết kế 7 chặng học và Living Board",
      "Làm cơ chế mastery và chấm điểm phía server",
      "Kiểm thử và tinh chỉnh trải nghiệm học"
    ],
    "outcome": "Hoàn thiện 7 chặng học, Living Board và hệ thống chấm điểm phía server.",
    "image": "mathpath.webp",
    "source": "https://mathpath.mencan308.workers.dev/",
    "target": "",
    "links": [
      {
        "label": "Mở MathPath",
        "url": "https://mathpath.mencan308.workers.dev/",
        "kind": "playable_link"
      }
    ],
    "missing": false
  },
  {
    "id": "eventflow",
    "name": "EventFlow",
    "section": "digital-products",
    "role": "Ý tưởng sản phẩm · Thiết kế quy trình",
    "summary": "EventFlow đưa brief sự kiện thành nhu cầu sản xuất, BOQ, định giá có kiểm soát và bước rà soát trước bàn giao.",
    "points": [
      "Xây dựng mô hình quy trình và nhu cầu người dùng",
      "Phát triển và thử nghiệm trên quy trình sự kiện thực tế"
    ],
    "outcome": "Ứng dụng trực tiếp vào quy trình lập BOQ và báo giá sự kiện.",
    "image": "",
    "source": "",
    "target": "",
    "links": [],
    "missing": false
  },
  {
    "id": "ai-event-visual-research",
    "name": "Nghiên cứu AI & hình ảnh quảng bá sự kiện",
    "section": "research-experiments",
    "role": "Nghiên cứu học thuật · Phân tích định tính",
    "summary": "Đề tài khóa luận đang triển khai: so sánh cách người làm sản xuất và người tham dự đánh giá hình ảnh quảng bá sự kiện do AI tạo sinh, tại TP.HCM; phần việc gồm câu hỏi nghiên cứu, thiết kế và hướng so sánh.",
    "points": [
      "Xác định câu hỏi và thiết kế nghiên cứu",
      "Xây dựng hướng so sánh giữa nhóm sản xuất và khán giả"
    ],
    "outcome": "",
    "image": "",
    "source": "",
    "target": "",
    "links": [],
    "missing": false
  },
  {
    "id": "advanced-math-tutoring",
    "name": "Advanced Mathematics Tutoring",
    "section": "research-experiments",
    "role": "Gia sư Toán cao cấp 1:1",
    "summary": "Hỗ trợ một người học Toán cao cấp theo hình thức 1:1, củng cố kiến thức nền và bám mục tiêu môn học đã đặt ra.",
    "points": [
      "Hỗ trợ một học viên theo tiến độ riêng"
    ],
    "outcome": "Người học đạt mục tiêu môn học đã đặt ra.",
    "image": "",
    "source": "",
    "target": "",
    "links": [],
    "missing": false
  },
  {
    "id": "bigbass-splash-ads",
    "name": "BigBass Splash Ads",
    "section": "film-content",
    "role": "",
    "summary": "Tư liệu dự án sẽ được bổ sung.",
    "points": [],
    "outcome": "",
    "image": "",
    "source": "",
    "target": "",
    "links": [],
    "missing": false
  }
]
export type IslandProject = typeof ISLAND_PROJECTS[number]
const zoneFor: Record<string, PanelId> = {
 'games-interactive':'robot', 'film-content':'cinema', 'music-performance':'piano',
 'live-production':'stage', 'digital-products':'products', 'research-experiments':'rubik',
}
export const PROJECT_ZONE = Object.fromEntries(ISLAND_PROJECTS.map(p=>[p.id,p.id==='live-performance'?'orb':p.id==='prompt-to-play-vnggames'?'vng':zoneFor[p.section]||'products'])) as Record<string,PanelId>
for(const zone of ['robot','cinema','piano','stage','products','rubik','vng','orb'] as PanelId[]){
 const rows=ISLAND_PROJECTS.filter(p=>PROJECT_ZONE[p.id]===zone).map(p=>({projectId:p.id,name:p.name,meta:p.role||'HỒ SƠ DỰ ÁN',desc:p.summary}))
 const references=PANELS[zone].items.filter(old=>zone==='products'?old.name==='MENNIVERSE':zone==='orb'?old.name==='Kho ảnh biểu diễn':false)
 PANELS[zone].items=[...rows,...references]
}
for(const id of ['apex','ragnarok','heroes','ripple'] as PanelId[]){
 const key=({apex:'apex-chaos',ragnarok:'ragnarok-the-last-island',heroes:'heroes-assemble',ripple:'ripple'} as Record<string,string>)[id]
 const p=ISLAND_PROJECTS.find(p=>p.id===key)
 if(p){PANELS[id].title=p.name;PANELS[id].subtitle=p.role;PANELS[id].body=[p.summary,...p.points].filter(Boolean);PANELS[id].items=[{name:p.name,meta:p.role,desc:p.summary,projectId:p.id}]}
}
PANELS.about.items.push(...ISLAND_PROJECTS.map(p=>({projectId:p.id,name:p.name,meta:p.role||'HỒ SƠ DỰ ÁN',desc:p.summary})))
// Counts describe canonical projects, not duplicated external reference rows.
for(const zone of ['robot','cinema','piano','stage','products','rubik'] as PanelId[]){
 const count=ISLAND_PROJECTS.filter(p=>PROJECT_ZONE[p.id]===zone).length
 ISLAND_FACTS[zone]=count+' dự án · vai trò & tư liệu'
 if(zone==='cinema'||zone==='products')PANELS[zone].subtitle=count+' dự án trong danh mục · chọn để đọc vai trò, đóng góp và tư liệu.'
}
ISLAND_FACTS.station=ISLAND_PROJECTS.length+' dự án · một danh mục thống nhất'
// project-catalog:generated:end
