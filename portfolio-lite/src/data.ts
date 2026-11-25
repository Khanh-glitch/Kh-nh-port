import type { Song } from "./lib/audio";

export const CH = [
  { id: "music", no: "01", vi: "Âm nhạc", en: "Sound", color: "#c8ff2e" },
  { id: "events", no: "02", vi: "Sự kiện", en: "Live", color: "#ff5a1f" },
  { id: "games", no: "03", vi: "Trò chơi", en: "Play", color: "#5b6bff" },
  { id: "video", no: "04", vi: "Video", en: "Cut", color: "#ff3d8b" },
] as const;

const minor = [0, 2, 3, 5, 7, 8, 10];
const dorian = [0, 2, 3, 5, 7, 9, 10];
const r = (s: string) => s.split("").map((c) => (c === "." ? 0 : c === "x" ? 1 : parseInt(c, 10)));

export type Track = {
  title: string; sub: string; year: string; role: string; key: string;
  tags: string[]; story: string; link?: string; links?: {label: string; url: string}[]; recording?: string; hue: string; song: Song;
};

export const TRACKS: Track[] = [
  { title: "Nếu Ngày Mai", sub: "Ca khúc phát hành · Hồ Đá Chà Gươm", year: "Phát hành", role: "Giọng hát", key: "Bản thu gốc", recording: "portfolio/films/ngay-mai.mp4", tags: ["âm nhạc", "hồ sơ"], hue: "#9fd8ff", story: "Phần giọng hát trong tác phẩm phát hành cùng Hồ Đá Chà Gươm. Nghe bản chính thức trên Spotify.", link: "https://open.spotify.com/track/2AkPSNohBGtrZMGeTtwV12", links: [{label: "Spotify", url: "https://open.spotify.com/track/2AkPSNohBGtrZMGeTtwV12"}, {label: "Lyric video", url: "https://www.youtube.com/watch?v=179btG24VE8"}], song: { bpm: 84, root: 57, scale: minor, wave: "triangle", cutoff: 500, swing: 0.28, pad: [0, 2, 4, 6],
      pattern: { kick: r("x.....x...x....."), snare: r("....x.......x..."), hat: r("x.x.x.x.x.x.x.xx"), bass: r("1.....1...5....3") } } },
  { title: "Mùa Hạ Thứ 18", sub: "Ca khúc sáng tác · reel", year: "Bản thu", role: "Sáng tác", key: "Bản thu gốc", recording: "reality/mua-ha-thu-18.mp3", tags: ["âm nhạc", "hồ sơ"], hue: "#ff5a1f", story: "Ca khúc sáng tác, với bản thu và video được quay tại UEH và chia sẻ dưới dạng reel.", link: "https://www.facebook.com/reel/848691413758411", links: [{label: "Xem reel", url: "https://www.facebook.com/reel/848691413758411"}], song: { bpm: 124, root: 54, scale: minor, wave: "sawtooth", cutoff: 700, swing: 0.05, pad: [0, 2, 4],
      pattern: { kick: r("x...x...x...x..."), snare: r("....x.......x..x"), hat: r("..x...x...x...x."), bass: r(".1.1.3.1.1.5.1.6") } } },
  { title: "Biểu diễn trực tiếp", sub: "Giọng hát · sân khấu", year: "Tuyển tập", role: "Biểu diễn trực tiếp", key: "Hình ảnh sân khấu", tags: ["âm nhạc", "hồ sơ"], hue: "#5b6bff", story: "Tuyển tập hình ảnh ghi lại phần biểu diễn trực tiếp, từ các khung cận cảnh đến những lần hát cùng tập thể.", song: { bpm: 100, root: 50, scale: dorian, wave: "square", cutoff: 420, swing: 0.15, pad: [0, 3, 5],
      pattern: { kick: r("x......xx.......") , snare: r("....x.......x.x."), hat: r("x.xxx.xxx.xxx.xx"), bass: r("1..1..5.3..1..7.") } } },
];

export type Cue = { t: number; time: string; title: string; body: string; zone: number; crowd: number; db: number };
// zones: 0 gate, 1 main stage, 2 river/drone, 3 bar/food, 4 underground stage, 5 exit
// Timeline và số liệu dưới đây chỉ là mô phỏng tương tác, không mô tả sự kiện thực.
export const CUES: Cue[] = [
  { t: 0, time: "15:30", title: "Mở cổng", body: "Bắt đầu một kịch bản minh họa: kiểm tra luồng vào và vị trí đón khách.", zone: 0, crowd: 0.12, db: 64 },
  { t: 0.18, time: "17:45", title: "Chuẩn bị", body: "Kiểm tra các vị trí vận hành và trao đổi trước giờ diễn.", zone: 1, crowd: 0.45, db: 92 },
  { t: 0.38, time: "20:00", title: "Lên sân khấu", body: "Theo dõi thứ tự nghệ sĩ, vị trí và cue liên lạc.", zone: 1, crowd: 1, db: 103 },
  { t: 0.58, time: "21:40", title: "Chuyển cảnh", body: "Một tình huống minh họa để quan sát dòng di chuyển.", zone: 2, crowd: 0.9, db: 58 },
  { t: 0.76, time: "23:15", title: "Phối hợp", body: "Các khu vực tiếp tục trao đổi thông tin trong mô phỏng.", zone: 4, crowd: 0.55, db: 98 },
  { t: 0.94, time: "02:00", title: "Kết thúc", body: "Khép lại kịch bản giả lập; các con số trên bản đồ không phải dữ liệu sự kiện thực.", zone: 5, crowd: 0.05, db: 40 },
];

export const EVENTS = [
  { name: "Một Chút Yêu Thương 3", meta: "Điều phối cánh sân khấu · cue · bộ đàm", year: "2026", url: "https://plo.vn/mot-chut-yeu-thuong-lan-3-thap-sang-niem-tin-cho-nan-nhan-tai-nan-giao-thong-post890553.html", secondUrl: "https://www.sggp.org.vn/mot-chut-yeu-thuong-xoa-diu-noi-dau-tai-nan-giao-thong-post832615.html" },
  { name: "GET DOWNTOWN", meta: "Hậu cần · xử lý rủi ro · hỗ trợ tiền sự kiện", year: "2023", url: "https://youth.ueh.edu.vn/tin-tuc/clb-giai-dieu-tre-live-concert-get-downtown-2023-sin/" },
  { name: "Bản Giao Hưởng Xanh", meta: "Điều phối cánh sân khấu · phối hợp cue", year: "2026", url: "https://nld.com.vn/ldld-tphcm-chinh-thuc-khai-mac-thang-cong-nhan-2026-196260428195216262.htm" },
];

export const SHOTS = [
  { src: "./img/shot-1.jpg", project: "China Town", label: "NHÓM / VOICE-OVER", len: 0.36, color: "#ff3d8b" },
  { src: "./img/shot-2.jpg", project: "Biểu diễn trực tiếp", label: "SÂN KHẤU / GIỌNG HÁT", len: 0.3, color: "#ffb21f" },
  { src: "./img/shot-3.jpg", project: "Que Quá Quao", label: "KỊCH BẢN / DỰNG", len: 0.34, color: "#5b6bff" },
];

export const VIDEOS = [
  { name: "China Town", kind: "Phim quảng bá điểm đến", note: "Dự án nhóm: dẫn nhóm, viết lời bình, lồng tiếng và diễn trước máy quay.", stat: ["Trưởng nhóm", "Voice-over"], url: "https://drive.google.com/file/d/1Q8fq-i-Of1jMqeuFCPNCpLhZTatq4j4h/view" },
  { name: "Biểu diễn trực tiếp", kind: "Tuyển tập ảnh sân khấu", note: "Hình ảnh ghi lại phần biểu diễn trực tiếp và giọng hát.", stat: ["Sân khấu", "Giọng hát"], url: "" },
  { name: "Que Quá Quao", kind: "Kênh video", note: "Chọn đề, viết kịch bản, dựng, lồng tiếng, đăng bài và vận hành kênh.", stat: ["Kịch bản", "Dựng video"], url: "https://www.tiktok.com/@quequaquao" },
];

// Selected work is shared by the standalone 2D page and the cockpit texture.
// Roles and outcomes come from the existing cockpit portfolio records.
export const SELECTED_WORK = [
  { id:'que', category:'NỘI DUNG · VIDEO', title:'Que Quá Quao', image:'que-qua-quao.webp', role:'Kịch bản · Dựng · Lồng tiếng · Vận hành', detail:'Tự chọn đề, viết kịch bản, dựng và duy trì kênh video.', result:'1,1 triệu lượt xem cho một video · hơn 4.000 người theo dõi (theo chủ kênh)', label:'Xem kênh TikTok', url:'https://www.tiktok.com/@quequaquao', color:'#ff3d8b' },
  { id:'event', category:'SỰ KIỆN · 2026', title:'Một Chút Yêu Thương 3', image:'mot-chut-yeu-thuong-3.webp', role:'Điều phối cánh sân khấu · Cue · Bộ đàm', detail:'Điều phối cánh phải: theo dõi các tiết mục sẵn sàng, phối hợp cánh trái, đạo diễn, đại diện nghệ sĩ và kỹ thuật.', result:'Đêm diễn tại Nhà hát Bến Thành · 08.01.2026', label:'Báo về chương trình', url:'https://plo.vn/mot-chut-yeu-thuong-lan-3-thap-sang-niem-tin-cho-nan-nhan-tai-nan-giao-thong-post890553.html', color:'#ff5a1f' },
  { id:'apex', category:'GAME · PLAYABLE', title:'APEX CHAOS', image:'apex-chaos.webp', role:'Định hướng · Thiết kế trải nghiệm', detail:'Thiết kế đấu trường, kiểm thử và tinh chỉnh vòng lặp chiến đấu.', result:'5 đấu trường · 3 chế độ chơi · chơi trên trình duyệt', label:'Chơi APEX CHAOS', url:'https://apex-chaos.pages.dev/', color:'#5b6bff' },
  { id:'mathpath', category:'SẢN PHẨM SỐ · GIÁO DỤC', title:'MathPath', image:'mathpath.webp', role:'Thiết kế học tập · Phát triển web', detail:'Thiết kế lộ trình, Living Board và cơ chế mastery; xây dựng chấm điểm phía server.', result:'7 chặng học · lộ trình tương tác', label:'Mở MathPath', url:'https://mathpath.mencan308.workers.dev/', color:'#c8ff2e' },
  { id:'music', category:'ÂM NHẠC · PHÁT HÀNH', title:'Nếu Ngày Mai', image:'neu-ngay-mai.webp', role:'Giọng hát', detail:'Thu giọng cho ca khúc phát hành cùng Hồ Đá Chà Gươm.', result:'Bản phát hành trên Spotify và lyric video', label:'Nghe trên Spotify', url:'https://open.spotify.com/track/2AkPSNohBGtrZMGeTtwV12', color:'#9fd8ff' },
  { id:'china', category:'PHIM · DỰ ÁN NHÓM', title:'China Town', image:'china-town.webp', role:'Trưởng nhóm · Voice-over · Diễn xuất', detail:'Điều phối nhóm, viết lời bình, lồng tiếng và diễn trước máy quay.', result:'Điểm cao nhất học phần (theo thông tin dự án)', label:'Xem video gốc', url:'https://drive.google.com/file/d/1Q8fq-i-Of1jMqeuFCPNCpLhZTatq4j4h/view', color:'#ff3d8b' },
  { id:'prompt', category:'GAME JAM · DỰ ÁN NHÓM', title:'Prompt To Play', image:'prompt-to-play-vnggames.webp', role:'Thiết kế màn chơi · Âm thanh · Trình bày', detail:'Cùng nhóm CoravaMaris xây dựng nguyên mẫu puzzle-RPG trong 24 giờ.', result:'Top 26 cuộc thi (theo thông tin dự án)', label:'Xem tư liệu dự thi', url:'https://drive.google.com/drive/folders/1QckgPv5lkzGzJa_-qmg2vfUOUdAVaPMy', color:'#a6aaff' },
  { id:'eventflow', category:'SẢN PHẨM SỐ · Ý TƯỞNG', title:'EventFlow', image:'', role:'Ý tưởng sản phẩm · Thiết kế quy trình', detail:'Phác thảo quy trình từ brief đến nhu cầu sản xuất, BOQ và báo giá.', result:'Dự án quy trình sự kiện · chưa có liên kết công khai', label:'', url:'', color:'#ffb66c' },
] as const;


// One project index for both the standalone page and the cockpit CanvasTexture.
export const PROJECT_CHANNELS = [
  { id: 'music', number: '01', title: 'Âm nhạc', color: '#c8ff2e', ids: ['music'] },
  { id: 'events', number: '02', title: 'Sự kiện', color: '#ff5a1f', ids: ['event'] },
  { id: 'games', number: '03', title: 'Game & số', color: '#3947c4', ids: ['apex', 'mathpath', 'prompt', 'eventflow'] },
  { id: 'video', number: '04', title: 'Nội dung & phim', color: '#ff3d8b', ids: ['que', 'china'] },
] as const;
export const PROJECT_SOURCE_NOTES: Record<string, string> = {
  event: 'Bài báo nói về chương trình, không xác nhận phần tham gia cá nhân.',
  china: 'Tư liệu Google Drive có thể yêu cầu quyền truy cập.',
  prompt: 'Tư liệu Google Drive có thể yêu cầu quyền truy cập.',
};
export const PROJECT_ORDER: readonly string[] = PROJECT_CHANNELS.flatMap(channel => [...channel.ids]);
