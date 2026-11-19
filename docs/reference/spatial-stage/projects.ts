export interface StageProject {
  id: string;
  index: number;
  code: string;
  title: string;
  subtitle: string;
  client: string;
  location: string;
  year: string;
  category: string;
  attendance: string;
  imageSrc: string;
  position: { x: number; y: number };
  mood: {
    background: string;
    blob1: string;
    blob2: string;
    accent: string;
  };
  specs: {
    label: string;
    value: string;
  }[];
  summary: string;
  highlights: string[];
}

export const STAGE_PROJECTS: StageProject[] = [
  {
    id: 'neon-monolith-2025',
    index: 0,
    code: 'STAGE // 01',
    title: 'HYPERION LIVE ARENA',
    subtitle: 'Kinetic Laser & Volumetric Ring Scenography',
    client: 'Boiler Room x Soundwave Asia',
    location: 'Saigon Exhibition Center, HCMC',
    year: '2025',
    category: 'Concert Scenography & Laser Architecture',
    attendance: '18,500 Guests',
    imageSrc: '/projects/project-1.jpg',
    position: { x: -0.75, y: 0.12 },
    mood: {
      background: '#060c07',
      blob1: '#1c4f1d',
      blob2: '#4d7c0f',
      accent: '#CCFF00',
    },
    specs: [
      { label: 'KINETIC RINGS', value: '24 Motorized 3-Axis Truss' },
      { label: 'LASER OUTPUT', value: '36x 40W RGB Pure Diode' },
      { label: 'DMX UNIVERSE', value: '128 Universes / Timecode SMPTE' },
      { label: 'SPATIAL AUDIO', value: 'L-Acoustics L-ISA 360°' },
    ],
    summary:
      'Hệ thống sân khấu động học 360 độ với 24 vòng LED treo nâng hạ đồng bộ theo nhịp BPM thời gian thực, kết hợp ma trận 36 đầu laser công suất cao tạo nên kiến trúc ánh sáng cắt xuyên màn sương dày đặc.',
    highlights: [
      'Lập trình TouchDesigner + GrandMA3 đồng bộ hóa 60fps với beat nhạc live',
      'Thiết kế sàn phản chiếu chống trượt tăng gấp đôi chiều sâu thị giác không gian',
      'Đạt giải Best Live Stage Design tại Asia Experiential Awards 2025',
    ],
  },
  {
    id: 'mirror-void-exhibition',
    index: 1,
    code: 'STAGE // 02',
    title: 'ULTRAVIOLET MIRROR VOID',
    subtitle: 'Interactive Spatial Light & Water Reflection Pavilion',
    client: 'Mori Digital Art Biennale',
    location: 'Odaiba Waterfront, Tokyo',
    year: '2025',
    category: 'Immersive Exhibition & Visible Touch',
    attendance: '62,000 Visitors',
    imageSrc: '/projects/project-2.jpg',
    position: { x: 0.85, y: -0.15 },
    mood: {
      background: '#090514',
      blob1: '#3b0764',
      blob2: '#701a75',
      accent: '#E879F9',
    },
    specs: [
      { label: 'MONOLITHS', value: '9x 8m Micro-LED Glass Pillars' },
      { label: 'TRACKING', value: 'LiDAR + Depth Camera Mesh' },
      { label: 'SURFACE', value: '450m² Black Mirror Water Basin' },
      { label: 'INTERACTION', value: 'Real-time Fluid Shader Ripple' },
    ],
    summary:
      'Triển lãm nghệ thuật không gian đa giác quan nơi 9 cột màn hình kính phát sáng mọc lên từ mặt hồ gương đen tĩnh lặng. Mỗi bước chân và cử chỉ chạm của khán giả kích hoạt sóng shader lan tỏa khắp không gian.',
    highlights: [
      'Cảm biến LiDAR theo dõi chuyển động của 80 khán giả cùng lúc với độ trễ < 12ms',
      'Hệ thống âm thanh đa kênh biến đổi tần số dựa trên mật độ tương tác trong phòng',
      'Vận hành liên tục 45 ngày với hiệu suất trình diễn ổn định 99.98%',
    ],
  },
  {
    id: 'brutalist-solar-mapping',
    index: 2,
    code: 'STAGE // 03',
    title: 'SOLARIS MONUMENT MAPPING',
    subtitle: 'Architectural 3D Projection & Pyrotechnic Symphony',
    client: 'Hue Heritage Light Festival',
    location: 'Imperial Citadel Plaza, Hue',
    year: '2024',
    category: '3D Architectural Projection Mapping',
    attendance: '45,000 Spectators',
    imageSrc: '/projects/project-3.jpg',
    position: { x: -0.82, y: -0.18 },
    mood: {
      background: '#110804',
      blob1: '#7c2d12',
      blob2: '#9a3412',
      accent: '#FB923C',
    },
    specs: [
      { label: 'PROJECTION', value: '16x 40,000-Lumen 4K Laser' },
      { label: 'CANVAS AREA', value: '3,200m² Brutalist Facade' },
      { label: 'PYROTECHNICS', value: '64 Flame & Cold Spark Jets' },
      { label: 'RENDER ENGINE', value: 'Unreal Engine 5.4 + Disguise' },
    ],
    summary:
      'Biến mặt đứng công trình kiến trúc thành một tác phẩm điêu khắc ánh sáng vàng nóng chảy khổng lồ, kết hợp nghệ thuật thị giác thời gian thực và pháo hoa lạnh đồng bộ hóa theo giao hưởng điện tử.',
    highlights: [
      'Quét 3D Laser Point-Cloud toàn bộ công trình đạt độ chính xác từng milimet',
      'Hiệu ứng vật lý phá vỡ và tái cấu trúc bề mặt kiến trúc bằng ánh sáng',
      'Thu hút hơn 12 triệu lượt xem livestream và truyền thông quốc tế',
    ],
  },
  {
    id: 'kinetic-wave-runway',
    index: 3,
    code: 'STAGE // 04',
    title: 'ZERO-GRAVITY RUNWAY',
    subtitle: '200-Tube Kinetic Light Matrix for Avant-Garde Couture',
    client: 'CONG TRI x Vogue Runway',
    location: 'Thu Thiem Warehouse 04, HCMC',
    year: '2024',
    category: 'Fashion Show Kinetic Direction',
    attendance: '1,200 VIP Guests',
    imageSrc: '/projects/project-4.jpg',
    position: { x: 0.8, y: 0.16 },
    mood: {
      background: '#040b12',
      blob1: '#0e7490',
      blob2: '#1d4ed8',
      accent: '#38BDF8',
    },
    specs: [
      { label: 'KINETIC TUBES', value: '200x 3m Pixel LED Winches' },
      { label: 'CATWALK LENGTH', value: '68m Black Obsidian Glass' },
      { label: 'CHOREOGRAPHY', value: 'Custom Sine-Wave Kinematics' },
      { label: 'LIGHTING CRI', value: '98+ Studio Broadcast Grade' },
    ],
    summary:
      '200 thanh ánh sáng động học lơ lửng trên sàn diễn dài 68 mét, uốn lượn như những con sóng thủy ngân theo từng bước catwalk của người mẫu, tạo nên khung hình thời trang siêu thực.',
    highlights: [
      'Hệ thống tời tốc độ cao lập trình quỹ đạo sóng sin 3 chiều mượt mà không tiếng ồn',
      'Ánh sáng chuẩn điện ảnh tôn vinh từng đường cắt và chất liệu phản quang của bộ sưu tập',
      'Được bình chọn là Top 5 Runway Scenography ấn tượng nhất mùa diễn Thu/Đông',
    ],
  },
  {
    id: 'crimson-geodesic-dome',
    index: 4,
    code: 'STAGE // 05',
    title: 'INFERNO GEODESIC DOME',
    subtitle: '360° Full-Dome Strobe & Holographic Scenography',
    client: 'Epizode Electronic Sanctuary',
    location: 'Phu Quoc Island, Vietnam',
    year: '2024',
    category: 'Festival Stage & Holographic Mesh',
    attendance: '12,000 Ravers',
    imageSrc: '/projects/project-5.jpg',
    position: { x: -0.72, y: 0.14 },
    mood: {
      background: '#120407',
      blob1: '#881337',
      blob2: '#991b1b',
      accent: '#FB7185',
    },
    specs: [
      { label: 'DOME SPAN', value: '42m Geodesic Steel Structure' },
      { label: 'HOLO-GAUZE', value: '3 Layers 360° Pepper Ghost Mesh' },
      { label: 'STROBE ARRAY', value: '96x IP65 Kinetic Strobe Bars' },
      { label: 'ATMOSPHERE', value: '4x Industrial Cryo & Haze Turbines' },
    ],
    summary:
      'Không gian vòm trắc địa đường kính 42 mét bao phủ bởi 3 lớp lưới hologram đa tầng, biến toàn bộ mái vòm thành một thực thể thị giác sống động phản ứng tức thì với âm trầm sub-bass.',
    highlights: [
      'Hiệu ứng hình ảnh nổi 3D lơ lửng giữa không trung không cần kính chuyên dụng',
      'Hệ thống làm mát & khói lạnh Cryo tạo trải nghiệm khí hậu vi mô cho khán giả',
      'Trình diễn 72 giờ liên tục xuyên suốt lễ hội âm nhạc bên bờ biển',
    ],
  },
  {
    id: 'iridescent-ribbon-pavilion',
    index: 5,
    code: 'STAGE // 06',
    title: 'AETHER CHROME PAVILION',
    subtitle: 'Sculptural Holographic Ribbon & Spatial Sound Launch',
    client: 'Porsche Taycan Electric Era',
    location: 'Marina Bay Sands Waterfront, Singapore',
    year: '2025',
    category: 'Luxury Brand Experience & Spatial Sculpture',
    attendance: '3,500 Invited Guests',
    imageSrc: '/projects/project-6.jpg',
    position: { x: 0.72, y: -0.1 },
    mood: {
      background: '#050c0e',
      blob1: '#115e59',
      blob2: '#1e3a8a',
      accent: '#2DD4BF',
    },
    specs: [
      { label: 'SCULPTURE', value: '18m Dichroic & Carbon Ribbon' },
      { label: 'PROJECTION', value: '8x High-Contrast Laser Beams' },
      { label: 'REFLECTION', value: 'Zero-Edge Infinity Water Plinth' },
      { label: 'INTERACTION', value: 'Spatial Gesture Soundscape' },
    ],
    summary:
      'Tác phẩm điêu khắc dải lụa kim loại phản quang đa sắc lơ lửng trên mặt hồ vô cực tại vịnh Marina, kết hợp ánh sáng viền kiến trúc và âm thanh không gian tôn vinh kỷ nguyên xe điện tương lai.',
    highlights: [
      'Vật liệu màng lưỡng sắc (Dichroic) đổi màu tự nhiên theo góc nhìn và cường độ ánh sáng',
      'Thiết kế kết cấu chịu gió biển cấp 7 với hệ neo ngầm hoàn toàn vô hình',
      'Tạo nên hơn 40,000 bài đăng check-in tự nhiên trong 3 ngày ra mắt',
    ],
  },
];
