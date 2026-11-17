/**
 * Portfolio source of truth. Only real owner, user-confirmed project names,
 * and repo-verified external links. No fictional studio customers, counts,
 * jobs, schools, awards, response SLAs or contact addresses.
 * STATUS "source" = original verified GitHub repository;
 * STATUS "brief" = project supplied by portfolio owner, evidence pending.
 */
export type PanelId =
  | 'about' | 'orb' | 'piano' | 'rubik' | 'robot' | 'apex'
  | 'ragnarok' | 'cinema' | 'stage' | 'products' | 'beacon' | 'vng'

export interface PanelItem {
  name: string
  meta: string
  desc: string
  url?: string
  evidence?: 'source' | 'private' | 'cv' | 'brief' | 'pending'
  kind?: 'game' | 'web' | 'music' | 'video' | 'social' | 'competition' | 'skill' | 'contact'
  visual?: { src: string; alt: string; caption: string }
}
export interface PanelContent {
  id: PanelId
  kicker: string
  title: string
  subtitle: string
  body: string[]
  stats: { k: string; v: string }[]
  items: PanelItem[]
  tags: string[]
  accent: string
  action?: { label: string; url: string }
  slotNote?: string
}
export const STUDIO = {
  name: 'LÊ QUỐC KHÁNH',
  tagline: 'Creative Producer · Interactive Creator',
  person: 'LÊ QUỐC KHÁNH',
  role: 'Creative Producer · Interactive Creator',
  // Contact from owner CV; never substitute a fictional studio inbox.
  email: 'mencan308@gmail.com',
  phone: '+84 328 494 207',
  city: 'TP. Hồ Chí Minh, Việt Nam',
}
export const PANELS: Record<PanelId, PanelContent> = {
  about: {
    id: 'about',
    kicker: 'HỒ SƠ NGƯỜI SÁNG TẠO',
    title: 'LÊ QUỐC KHÁNH',
    subtitle: 'Sản xuất sáng tạo · Nội dung · Sự kiện · Game · Sản phẩm số',
    body: [
      'Từ cánh sân khấu và phòng dựng đến game và sản phẩm số, tôi biến ý tưởng thành trải nghiệm mà người khác có thể xem, nghe, chơi và sử dụng — với AI là một cộng sự trong quá trình thực hiện.',
      'Mỗi không gian của ORBITA mở ra một phần công việc: chương trình biểu diễn, phim, bản nhạc, thế giới trò chơi và sản phẩm số.',
    ],
    stats: [
      { k:'Hình thức xây dựng', v:'AI-assisted' },
      { k:'Trưng bày', v:'Interactive 3D' },
      { k:'Phạm vi', v:'Event · Film · Digital' },
    ],
    items: [
      { name:'ORBITA · 3D Portfolio',meta:'EXPERIENCE',desc:'Không gian 3D có buồng lái vũ trụ, đảo và các khu trưng bày dự án.',url:'https://github.com/Khanh-glitch/Kh-nh-port',evidence:'source',kind:'web' },
      { name:'EventFlow Pro',meta:'WORKFLOW PROTOTYPE',desc:'Prototype hỗ trợ quy trình sự kiện từ brief, nhu cầu sản xuất và BOQ đến báo giá, proposal.',evidence:'private',kind:'web' },
      { name:'APEX CHAOS',meta:'BROWSER GAME',desc:'Game đấu trường trình duyệt, bộ engine và tài sản game riêng.',url:'https://github.com/Khanh-glitch/APEX-CHAOS',evidence:'source',kind:'game' },
    ],
    tags:['Vibecoding','AI-assisted','Interactive 3D','Creative systems'], accent:'#8fb4ff',
  },
  orb: {
    id:'orb',
    kicker:'LIVE PERFORMANCE · PHOTO GALLERY',
    title:'Performance Gallery',
    subtitle:'Ảnh biểu diễn trực tiếp, chân dung sân khấu và khoảnh khắc cùng tập thể.',
    body:[
      'Tám khung ảnh thật được trưng bày theo vòng cung quanh khối cầu trung tâm. Hãy đến gần từng khung và mở ảnh gốc để xem toàn cảnh.',
      'Bộ ảnh mở rộng gồm 28 tấm trong kho ảnh do tôi cung cấp. Các ảnh không gắn tên show, thời điểm hoặc thành tích khi chưa có dữ liệu xác minh.',
    ],
    stats:[{k:'Ảnh trưng bày',v:'8'},{k:'Kho ảnh gốc',v:'28'},{k:'Trọng tâm',v:'Live vocals'}],
    items:[
      {name:'Khoảnh khắc biểu diễn',meta:'FEATURED STAGE PORTRAIT',desc:'Ảnh chân dung sân khấu NHP_0440; một trong tám ảnh triển lãm quanh Orb.',evidence:'brief',kind:'music',visual:{src:'/assets/immersive/portfolio/live_performance_NHP_0440.webp',alt:'Ảnh biểu diễn trực tiếp NHP_0440',caption:'Tư liệu ảnh do chủ portfolio cung cấp'}},
      {name:'Bộ ảnh Performance (28 tấm)',meta:'FULL PHOTO ARCHIVE',desc:'Bộ ảnh sân khấu và biểu diễn mở rộng trong thư mục nguồn; mở ảnh gốc để xem kích thước đầy đủ.',url:'https://drive.google.com/drive/folders/19cJ47NU8SisT4vmFpjh_S8kPbWsJtXuu',evidence:'brief',kind:'music'},
    ],
    tags:['Live vocals','Stage portraits','Performance photography'],accent:'#b66bff',
    action:{label:'XEM KHO ẢNH GỐC',url:'https://drive.google.com/drive/folders/19cJ47NU8SisT4vmFpjh_S8kPbWsJtXuu'},
  },
  piano: {
    id:'piano',
    kicker:'MUSIC · COMPOSITION · VOCALS',
    title:'Music & Recordings',
    subtitle:'Những bản thu âm, sáng tác và phần đóng góp giọng hát của tôi.',
    body:[
      'Mùa Hạ Thứ 18 là tác phẩm tôi sáng tác. Trong Nếu ngày mai của Hồ Đá Chà Gươm, tôi tham gia với vai trò giọng hát.',
      'Nghe những bản ghi hoàn chỉnh trong không gian âm nhạc; cây piano 3D là nhạc cụ tương tác riêng của đảo.',
    ],
    stats:[{k:'Sáng tác',v:'Mùa Hạ'},{k:'Giọng hát',v:'Nếu ngày mai'},{k:'Trình bày',v:'Original media'}],
    items:[
      {name:'Mùa Hạ Thứ 18',meta:'ORIGINAL COMPOSITION',desc:'Sáng tác của Lê Quốc Khánh. Có bản thu âm gốc và video không gian UEH trên đảo.',url:'https://www.facebook.com/reel/848691413758411',evidence:'brief',kind:'music'},
      {name:'Nếu ngày mai',meta:'VOCAL PERFORMANCE',desc:'Giọng hát cùng Hồ Đá Chà Gươm; nghe bản phát hành hoặc xem lyric video chính thức.',url:'https://www.youtube.com/watch?v=179btG24VE8',evidence:'source',kind:'music'},
      {name:'Nếu ngày mai · Spotify',meta:'OFFICIAL RELEASE',desc:'Liên kết nghe tác phẩm trên Spotify.',url:'https://open.spotify.com/track/2AkPSNohBGtrZMGeTtwV12',evidence:'source',kind:'music'},
    ],
    tags:['Composition','Vocal','Original audio','Performance'],accent:'#ffd27a',
  },
  rubik: {
    id:'rubik',
    kicker:'EDUCATION · EVENT PRACTICE · RESEARCH',
    title:'Capability Cube',
    subtitle:'Từ học vấn UEH, thực tập sản xuất sự kiện đến game, AI và sản phẩm số.',
    body:[
      'Tôi học Quản trị dịch vụ sự kiện và giải trí tại UEH trong giai đoạn 2023–2026 (dự kiến hoàn thành theo CV tháng 10/2026), song song thực hành sản xuất sự kiện và nghiên cứu.',
      'Mỗi mặt Rubik là một hướng thực hành: tổ chức hiện trường, nghiên cứu, thiết kế game và phát triển sản phẩm. Những năng lực này bổ trợ nhau trong dự án thực tế.',
    ],
    stats:[{k:'Học vấn',v:'UEH'},{k:'Giai đoạn theo CV',v:'2023–26'},{k:'Hướng',v:'Event · AI'}],
    items:[
      {name:'UEH · Quản trị dịch vụ sự kiện và giải trí',meta:'EDUCATION / CV',desc:'Đại học Kinh tế TP. Hồ Chí Minh, giai đoạn học 2023–2026 (dự kiến hoàn thành theo CV tháng 10/2026). Không khẳng định đã tốt nghiệp.',evidence:'cv',kind:'skill'},
      {name:'Thực tập sản xuất sự kiện · Sen Việt',meta:'EXPERIENCE / CV',desc:'Event Production Intern tại Sen Viet Communication Investment Company Limited; hỗ trợ lập kế hoạch, triển khai hiện trường, phối hợp các nhóm sản xuất, thiết kế và truyền thông. Theo CV cá nhân.',evidence:'cv',kind:'skill'},
      {name:'Khóa luận: Hình ảnh quảng bá sự kiện có AI tạo sinh',meta:'ACADEMIC RESEARCH',desc:'Đánh giá nội dung thị giác quảng bá sự kiện có sự tham gia của AI tạo sinh: so sánh nhóm phía sản xuất và người tham dự tại TP. Hồ Chí Minh. Tài liệu khóa luận đề ngày 26/10/2026.',evidence:'cv',kind:'skill'},
      {name:'Interactive Web / 3D',meta:'PORTFOLIO SOURCE',desc:'ORBITA với trải nghiệm buồng lái, đảo 3D, HUD và không gian khám phá dự án.',url:'https://github.com/Khanh-glitch/Kh-nh-port',evidence:'source',kind:'skill'},
      {name:'Game Design & Iteration',meta:'PORTFOLIO SOURCE',desc:'Các vòng thiết kế gameplay, xây dựng prototype, thử nghiệm tương tác và cải thiện UX trong các game cá nhân.',url:'https://github.com/Khanh-glitch/APEX-CHAOS',evidence:'source',kind:'skill'},
    ],
    tags:['UEH','Event production','Research','Vibecoding','Game design'],accent:'#4dd8ff',
  },
  robot: {
    id:'robot',
    kicker:'GAME PORTFOLIO · VNG GAMES PROMPT TO PLAY',
    title:'Colossus Game Lab',
    subtitle:'Các thế giới game và bài dự thi được kể bằng mô hình 3D, gameplay và mã nguồn thật.',
    body:[
      'Hai bệ Colossus trình diễn NEWBOT từ APEX CHAOS và thế giới Ragnarok dưới dạng mô hình 3D; các liên kết đưa người xem tới game và mã nguồn thực tế.',
      'Tại khu Prompt To Play, tôi giới thiệu bài dự thi Puzzle-RPG thực hiện trong 24 giờ. Kết quả Top 26 được ghi trong CV cá nhân.',
    ],
    stats:[{k:'Game',v:'APEX'},{k:'Game',v:'Ragnarok'},{k:'Cuộc thi / CV',v:'Top 26'}],
    items:[
      {name:'APEX CHAOS',meta:'BROWSER ARENA',desc:'Game đấu trường trình duyệt với nhân vật, kỹ năng và giao tranh; có bản chơi HTML5.',url:'https://realbae.itch.io/apex-chaos',evidence:'source',kind:'game'},
      {name:'Ragnarok · Soul of Hero',meta:'PIXEL SURVIVAL RPG',desc:'Game sinh tồn đang phát triển, các hệ thống gameplay và VFX triển khai theo workstreams.',url:'https://github.com/Khanh-glitch/Soul-of-Hero',evidence:'source',kind:'game'},
      {name:'Alphabet Engine',meta:'SYSTEMIC WORD COMBAT',desc:'Prototype roguelite chữ cái kết hợp thành từ và tạo ra vũ khí vật lý.',url:'https://github.com/Khanh-glitch/alphabet-engine',evidence:'source',kind:'game'},
      {name:'VNGGames Prompt To Play 2026',meta:'TOP 26 · THEO CV',desc:'CV cá nhân ghi Top 26; xây dựng prototype puzzle-RPG có pathfinding và nhiều cơ chế giải đố trong 24 giờ. Chưa có bằng chứng chính thức của BTC liên kết tại đây.',evidence:'cv',kind:'competition'},
    ],
    tags:['Game design','Prompt to Play 2026','Browser game','Pixel art'],accent:'#ff8a3d',
  },
  apex: {
    id:'apex',
    kicker:'GAME · BROWSER ARENA',
    title:'APEX CHAOS',
    subtitle:'Game đấu trường trình duyệt với engine và bộ tài sản riêng.',
    body:[
      'APEX CHAOS là game đấu trường trên trình duyệt, với nhân vật, cơ chế chiến đấu và bộ tài sản riêng. NEWBOT xuất hiện trên bệ Colossus như một phần trưng bày 3D.',
      'Có thể mở bản chơi HTML5 công khai trên itch.io, hoặc xem mã nguồn và quá trình phát triển trên GitHub.',
    ],
    stats:[{k:'Nền tảng',v:'Browser'},{k:'Nhánh',v:'Game'},{k:'Tài liệu',v:'Source'}],
    items:[
      {name:'Chơi APEX CHAOS',meta:'HTML5 GAME · ITCH.IO',desc:'Mở bản game HTML5 công khai để trải nghiệm trực tiếp.',url:'https://realbae.itch.io/apex-chaos',evidence:'source',kind:'game'},
      {name:'APEX CHAOS · Mã nguồn',meta:'REPOSITORY',desc:'Engine, giao diện và asset game trên GitHub.',url:'https://github.com/Khanh-glitch/APEX-CHAOS',evidence:'source',kind:'game'},
      {name:'NEWBOT',meta:'GAME CHARACTER',desc:'Robot chiến đấu được tái hiện tại khu Colossus; thao tác với bệ để xem bản trình diễn.',evidence:'brief',kind:'game'},
    ],
    tags:['Game','NEWBOT','AI-assisted iteration'],accent:'#ff941f',
    action:{label:'CHƠI APEX CHAOS',url:'https://realbae.itch.io/apex-chaos'},
  },
  ragnarok: {
    id:'ragnarok',
    kicker:'GAME · PIXEL SURVIVAL · IN DEVELOPMENT',
    title:'Ragnarok: The Last Island',
    subtitle:'Thế giới RPG sinh tồn pixel đang được phát triển.',
    body:[
      'Ragnarok: The Last Island là game RPG sinh tồn pixel đang phát triển, kết hợp khám phá, tài nguyên, hệ thống chiến đấu, thời tiết và chu kỳ thế giới.',
      'Colossus tái hiện một lát cắt thế giới dưới dạng 3D; repository Soul-of-Hero lưu tiến trình xây dựng hệ thống gameplay và VFX.',
    ],
    stats:[{k:'Thể loại',v:'Survival RPG'},{k:'Phong cách',v:'Pixel art'},{k:'Trạng thái',v:'Development'}],
    items:[
      {name:'Soul-of-Hero',meta:'REPOSITORY',desc:'Mã nguồn và lịch sử triển khai game trên GitHub.',url:'https://github.com/Khanh-glitch/Soul-of-Hero',evidence:'source',kind:'game'},
      {name:'Gameplay & VFX',meta:'R&D',desc:'Các cơ chế sống còn, bản đồ, boss và hiệu ứng đang được thử nghiệm, so sánh và nghiệm thu.',evidence:'brief',kind:'game'},
    ],
    tags:['Godot','Pixel art','Survival','World systems'],accent:'#5dffb0',
    action:{label:'XEM SOURCE SOUL OF HERO',url:'https://github.com/Khanh-glitch/Soul-of-Hero'},
  },
  cinema: {
    id:'cinema',
    kicker:'FILM · CONTENT · VOICE · EDITING',
    title:'Film & Social Works',
    subtitle:'Xem video gốc, sau đó tìm hiểu vai trò của tôi trong mỗi tác phẩm.',
    body:[
      'Mini Cinema quy tụ các video học phần và dự án nội dung số. Người xem có thể phát video gốc ngay tại rạp và tìm tới nguồn phát hành.',
      'Vai trò thay đổi theo tác phẩm: trưởng nhóm, xây dựng ý tưởng, giọng đọc, diễn xuất trước ống kính hoặc biên tập hậu kỳ.',
    ],
    stats:[{k:'Phương tiện',v:'Original video'},{k:'Kỹ năng',v:'Editing · VO'},{k:'Nền tảng',v:'Film · Social'}],
    items:[
      {name:'China Town',meta:'TRAVEL FILM / COURSE PROJECT',desc:'Video trải nghiệm Chinatown Việt Nam; vai trò: trưởng nhóm, giọng đọc và xuất hiện trước máy quay.',url:'https://drive.google.com/file/d/1Q8fq-i-Of1jMqeuFCPNCpLhZTatq4j4h/view',evidence:'brief',kind:'video'},
      {name:'Crowd Effect Experiment',meta:'STUDENT FILM / EXPERIMENT',desc:'Ý tưởng, kịch bản, thiết kế thử nghiệm, voice-over và xuất hiện trước ống kính.',url:'https://drive.google.com/file/d/1O5hcaN86PB4KGd9Sb476Mdahqgv6W-bY/view',evidence:'brief',kind:'video'},
      {name:'War Remnants Documentary · Thanh Âm Của Hòa Bình',meta:'DOCUMENTARY / COURSE PROJECT',desc:'Trưởng nhóm và biên tập video cho dự án tài liệu học phần.',url:'https://drive.google.com/file/d/1sR4CaGBWVUNnmaIQK-gWbmYP_0W4KDko/view',evidence:'brief',kind:'video'},
      {name:'CoravaMaris',meta:'TEAM PROJECT',desc:'Dự án nhóm với đóng góp về âm thanh, trình bày ý tưởng và thiết kế màn chơi.',evidence:'source',kind:'video'},
    ],
    tags:['Film','Post-production','Voice-over','Social'],accent:'#ff4d4d',
  },
  vng: {
    id:'vng',
    kicker:'VNGGAMES · PROMPT TO PLAY 2026',
    title:'Prompt To Play',
    subtitle:'Bài dự thi game jam: prototype puzzle-RPG trong 24 giờ.',
    body:[
      'Prompt To Play 2026 là cuộc thi của VNGGames mà tôi tham gia với một nguyên mẫu Puzzle-RPG thực hiện trong 24 giờ, kết hợp tìm đường và nhiều cơ chế giải đố.',
      'Khu trưng bày giới thiệu tác phẩm, cách tiếp cận gameplay và trải nghiệm game jam. Thành tích Top 26 được ghi theo CV cá nhân.',
    ],
    stats:[{k:'Cuộc thi',v:'VNGGames'},{k:'Thời gian / CV',v:'24 giờ'},{k:'Kết quả / CV',v:'Top 26'}],
    items:[
      {name:'Prompt To Play 2026',meta:'VNGGAMES · GAME JAM',desc:'Bài dự thi Puzzle-RPG thực hiện trong 24 giờ; kết quả Top 26 ghi theo CV cá nhân.',evidence:'cv',kind:'competition',visual:{src:'/01_ai_prompt_to_play.jpg',alt:'Ảnh nhóm thảo luận quanh bàn máy tính trong kho tư liệu Prompt to Play',caption:'Ảnh tư liệu đã có trong portfolio · không thay thế xác nhận thứ hạng từ BTC'}},
      {name:'Puzzle-RPG prototype',meta:'24-HOUR GAME',desc:'Bài dự thi kết hợp tìm đường (pathfinding) và các cơ chế giải đố; mã nguồn/video gameplay của bài nộp cần được bổ sung đúng bản.',evidence:'cv',kind:'game'},
      {name:'Quy trình & tư liệu dự thi',meta:'CASE STUDY / GALLERY',desc:'Bốn slide tại khu trưng bày giới thiệu cuộc thi, nguyên mẫu Puzzle-RPG, quá trình thực hiện và tư liệu dự án.',evidence:'brief',kind:'competition'},
    ],
    tags:['VNGGames','Prompt To Play 2026','Puzzle-RPG','Game Jam'],accent:'#e65a26',
  },
  stage: {
    id:'stage',
    kicker:'LIVE SHOW · INTERACTIVE CASE STUDY',
    title:'Main Stage',
    subtitle:'Khám phá các chương trình đã được đối chiếu tư liệu qua bàn FOH 3D.',
    body:[
      'Main Stage tái hiện ba chương trình biểu diễn có thật. Chọn sự kiện tại FOH để xem tư liệu, chuyển scene và khám phá công việc phía sau sân khấu.',
      'Mỗi case phân biệt rõ phạm vi tôi tham gia, kết quả chung của chương trình và nguồn thông tin được công bố.',
    ],
    stats:[{k:'Trình diễn',v:'3D FOH'},{k:'Tư liệu',v:'Verified'},{k:'Nguồn',v:'Show cases'}],
    items:[
      {name:'GET DOWNTOWN 2023: |SI:N|',meta:'CASE STUDY',desc:'Hồ sơ tại FOH gồm footage và ảnh tư liệu chính thức về chương trình tại UEH.',evidence:'source'},
      {name:'MỘT CHÚT YÊU THƯƠNG 3',meta:'CASE STUDY',desc:'Tư liệu chương trình và phần hỗ trợ cộng đồng, có nguồn độc lập trong kho case study.',evidence:'source'},
      {name:'BẢN GIAO HƯỞNG XANH',meta:'CASE STUDY',desc:'Tư liệu chương trình nghệ thuật với nguồn và quyền sử dụng được chú thích trong khu FOH.',evidence:'source'},
    ],
    tags:['Show case studies','Stage production','Video evidence','FOH'],
    accent:'#ff3dcb',
  },
  products: {
    id:'products',
    kicker:'WEB · PLATFORMS · CREATIVE TOOLS',
    title:'Product Lab',
    subtitle:'Các sản phẩm web và nền tảng thật — từ công cụ sản xuất đến trải nghiệm học tập.',
    body:[
      'Năm màn hình hologram giới thiệu các dự án thật: EventFlow Pro, MathPath, ORBITA, Alphabet Engine và APEX CHAOS.',
      'EventFlow Pro trình diễn quy trình tổ chức sự kiện dưới dạng prototype; MathPath xây dựng hành trình học tập tương tác; ORBITA chính là triển lãm 3D đang trải nghiệm.',
    ],
    stats:[{k:'Dự án',v:'EventFlow'},{k:'Ứng dụng',v:'MathPath'},{k:'Trải nghiệm',v:'ORBITA'}],
    items:[
      {name:'EventFlow Pro',meta:'EVENT AGENCY WORKSPACE',desc:'Demo workflow brief → nhu cầu sản xuất → BOQ → quote → proposal PDF, cần tích hợp để vận hành production.',evidence:'private',kind:'web'},
      {name:'MathPath',meta:'LEARNING PLATFORM',desc:'Không gian học Toán cho Kinh tế và Quản trị, Living Board, bài luyện tập và tiến trình học.',evidence:'private',kind:'web'},
      {name:'ORBITA Portfolio',meta:'3D EXPERIENCE',desc:'Portfolio WebGL có phi thuyền mở đầu và thế giới 3D tương tác, là chính trải nghiệm đang xem.',url:'https://github.com/Khanh-glitch/Kh-nh-port',evidence:'source',kind:'web'},
      {name:'Alphabet Engine',meta:'SYSTEMIC GAME ENGINE',desc:'Prototype trò chơi chữ trở thành vũ khí và tạo hệ thống chiến đấu phản ứng dây chuyền.',url:'https://github.com/Khanh-glitch/alphabet-engine',evidence:'source',kind:'game'},
      {name:'APEX CHAOS',meta:'BROWSER GAME',desc:'Game đấu trường trình duyệt; màn hình hologram là cổng dẫn tới hồ sơ và mã nguồn game, không phải ảnh chụp ứng dụng giả.',url:'https://github.com/Khanh-glitch/APEX-CHAOS',evidence:'source',kind:'game'},
    ],
    tags:['EventFlow','Next.js','React','WebGL','Systems'],accent:'#5dffb0',
  },
  beacon: {
    id:'beacon',
    kicker:'CONTACT · COLLABORATION',
    title:'Signal Beacon',
    subtitle:'Kết nối để trao đổi cơ hội tuyển dụng, sản phẩm hoặc dự án.',
    body:[
      'Hiệu ứng phát tín hiệu ở Beacon là tương tác 3D. Để gửi lời nhắn thật, hãy chọn Email hoặc một kênh cá nhân đã xác minh bên dưới.',
      'Khám phá các dự án công khai trên GitHub hoặc kết nối trực tiếp qua Email và LinkedIn để trao đổi cơ hội cộng tác.',
    ],
    stats:[{k:'Email',v:'Direct'},{k:'Kết nối',v:'LinkedIn'},{k:'Dự án',v:'GitHub'}],
    items:[
      {name:'Email · LÊ QUỐC KHÁNH',meta:'CONTACT / CV',desc:'mencan308@gmail.com',url:'mailto:mencan308@gmail.com',evidence:'cv',kind:'contact'},
      {name:'LinkedIn · Quoc Khanh Le',meta:'PROFILE / CV',desc:'Hồ sơ LinkedIn được ghi trong CV của chủ sở hữu.',url:'https://www.linkedin.com/in/quockhanh-le/',evidence:'cv',kind:'contact'},
      {name:'GitHub · Khanh-glitch',meta:'OPEN SOURCE PROFILE',desc:'Các mã nguồn và dự án có quyền truy cập công khai.',url:'https://github.com/Khanh-glitch',evidence:'source',kind:'contact'},
    ],
    tags:['Work','Collaboration','Email','LinkedIn','GitHub'],accent:'#6aa8ff',
    action:{label:'LIÊN HỆ QUA EMAIL',url:'mailto:mencan308@gmail.com'},
  },
}
