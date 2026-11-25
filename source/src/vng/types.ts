export type StudioTheme = 'studio-dark' | 'gallery-warm' | 'cyber-neon';

export type ProjectorSlideId = number;

export interface ProjectorSlideInfo {
  id: ProjectorSlideId;
  file: string;
  title: string;
  subtitle: string;
  accentHex: string;
}

export const VNG_PHOTO_FILES: readonly string[] = [
  '5dm43165.jpg', '5dm43166.jpg', '5dm43321.jpg', '5dm43322.jpg',
  'imj_0055.jpg', 'imj_0056.jpg', 'imj_0057.jpg', 'imj_0060.jpg', 'imj_0061.jpg',
  'imj_0672.jpg', 'imj_1206.jpg', 'imj_1207.jpg', 'imj_1208.jpg', 'imj_1209.jpg',
  'imj_1897.jpg', 'imj_1898.jpg', 'imj_1899.jpg', 'imj_1900.jpg', 'imj_1901.jpg',
  'imj_1902.jpg', 'imj_1903.jpg', 'imj_2207.jpg', 'imj_2208.jpg', 'imj_2383.jpg',
  'imj_2384.jpg', 'imj_2532.jpg', 'imj_2552.jpg', 'imj_2553.jpg', 'imj_2554.jpg',
  'imj_2944.jpg', 'imj_2945.jpg', 'imj_3165.jpg', 'imj_3167.jpg', 'imj_3168.jpg',
  'imj_3170.jpg', 'imj_3171.jpg', 'imj_3583.jpg', 'imj_3584.jpg', 'imj_3617.jpg',
  'imj_3618.jpg', 'imj_3619.jpg', 'imj_3620.jpg', 'imj_3621.jpg', 'imj_3622.jpg',
  'imj_3626.jpg', 'imj_3627.jpg', 'imj_3628.jpg', 'imj_3882.jpg', 'imj_3883.jpg',
  'imj_3884.jpg', 'imj_3885.jpg', 'imj_3886.jpg', 'imj_4025.jpg', 'imj_4026.jpg',
  'imj_4027.jpg', 'imj_4028.jpg', 'imj_4029.jpg', 'imj_4030.jpg', 'imj_4035.jpg',
  'imj_4102.jpg', 'imj_4103.jpg', 'imj_4106.jpg', 'imj_4107.jpg', 'imj_4108.jpg',
  'imj_4109.jpg',
  'khoi0026.jpg', 'khoi0027.jpg', 'khoi0028.jpg', 'khoi0029.jpg', 'khoi0030.jpg',
  'khoi0031.jpg', 'khoi0032.jpg', 'khoi0033.jpg', 'khoi0034.jpg', 'khoi0035.jpg',
  'khoi0036.jpg', 'khoi0037.jpg', 'khoi0038.jpg', 'khoi0039.jpg', 'khoi0040.jpg',
  'khoi0041.jpg', 'khoi0042.jpg', 'khoi0043.jpg', 'khoi0044.jpg', 'khoi0045.jpg',
  'khoi0046.jpg', 'khoi0047.jpg', 'khoi0048.jpg', 'khoi0049.jpg', 'khoi0050.jpg',
  'khoi0051.jpg', 'khoi0052.jpg', 'khoi0053.jpg', 'khoi0054.jpg', 'khoi0055.jpg',
  'khoi0056.jpg', 'khoi0057.jpg', 'khoi0063.jpg', 'khoi0064.jpg', 'khoi0065.jpg',
  'khoi0066.jpg', 'khoi0067.jpg', 'khoi0068.jpg', 'khoi0069.jpg', 'khoi0070.jpg',
  'khoi0071.jpg', 'khoi0072.jpg', 'khoi0088.jpg', 'khoi0089.jpg', 'khoi0090.jpg',
  'khoi0091.jpg', 'khoi0156.jpg', 'khoi0157.jpg', 'khoi0164.jpg', 'khoi0165.jpg',
  'khoi0179.jpg', 'khoi0180.jpg', 'khoi0181.jpg', 'khoi0340.jpg', 'khoi0341.jpg',
  'khoi0342.jpg', 'khoi0343.jpg', 'khoi0344.jpg', 'khoi0345.jpg', 'khoi0346.jpg',
  'khoi0347.jpg', 'khoi0371.jpg', 'khoi0372.jpg', 'khoi0373.jpg', 'khoi0374.jpg',
  'khoi0663.jpg', 'khoi0664.jpg', 'khoi0665.jpg', 'khoi0666.jpg', 'khoi0667.jpg',
  'khoi0820.jpg', 'khoi0821.jpg', 'khoi0822.jpg', 'khoi0823.jpg', 'khoi0824.jpg',
  'khoi0825.jpg', 'khoi0826.jpg', 'khoi0827.jpg', 'khoi0828.jpg', 'khoi0829.jpg',
  'khoi1546.jpg', 'khoi1547.jpg', 'khoi1548.jpg', 'khoi1549.jpg', 'khoi1550.jpg',
  'khoi1551.jpg', 'khoi1552.jpg', 'khoi1553.jpg', 'khoi1554.jpg', 'khoi1557.jpg',
  'khoi1558.jpg', 'khoi3240.jpg', 'khoi3241.jpg', 'khoi3243.jpg', 'khoi3244.jpg',
  'khoi3245.jpg', 'khoi3247.jpg', 'khoi3272.jpg', 'khoi3273.jpg', 'khoi3344.jpg',
  'khoi3345.jpg', 'khoi3346.jpg', 'khoi3347.jpg', 'khoi3348.jpg', 'khoi3349.jpg',
  'khoi3350.jpg', 'khoi3351.jpg', 'khoi3352.jpg', 'khoi3353.jpg', 'khoi3354.jpg',
  'khoi3590.jpg', 'khoi3591.jpg',
];

const SLIDE_ACCENTS = ['#E65A26', '#F18D55', '#38BDF8', '#A78BFA'];

export const PROJECTOR_SLIDES: ProjectorSlideInfo[] = VNG_PHOTO_FILES.map((file, id) => ({
  id,
  file,
  title: `${String(id + 1).padStart(3, '0')} / ${VNG_PHOTO_FILES.length}`,
  subtitle: 'VNGGames 2026 · Prompt To Play',
  accentHex: SLIDE_ACCENTS[id % SLIDE_ACCENTS.length],
}));

export interface CameraPreset {
  id: string;
  label: string;
  shortLabel: string;
  position: [number, number, number];
  target: [number, number, number];
  description: string;
}

export interface SceneItemMeta {
  id: string;
  name: string;
  category: 'Hero' | 'Audio & Optics' | 'Workstation' | 'Gadgets' | 'Studio Props';
  description: string;
  specs: string[];
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  highlightColor?: string;
}

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'overview',
    label: 'Toàn Cảnh Studio',
    shortLabel: 'Overview',
    position: [7.6, 5.4, 9.2],
    target: [0, 1.05, 0],
    description: 'Góc nhìn tổng thể bàn studio với Logo VNG trung tâm, Máy trình chiếu 4K và toàn bộ bộ sưu tập đồ công nghệ.',
  },
  {
    id: 'vng-logo',
    label: 'Logo VNG (Hero)',
    shortLabel: 'VNG Logo',
    position: [0.3, 2.25, 3.65],
    target: [0, 1.35, -1.55],
    description: 'Tượng đài Logo VNG chế tác CNC theo vector chính thức (#E65A26) với lõi titan và viền phát sáng.',
  },
  {
    id: 'projector',
    label: 'Máy Trình Chiếu 4K',
    shortLabel: 'Projector',
    position: [-1.15, 1.95, 3.35],
    target: [-2.95, 0.45, 1.05],
    description: 'Máy chiếu Laser 4K với thấu kính đa lớp sapphire, vòng lấy nét khía CNC, khe tản nhiệt đồng và chùm tia chiếu thật.',
  },
  {
    id: 'screen',
    label: 'Màn Chiếu Laser',
    shortLabel: 'Screen',
    position: [0.55, 2.25, 3.15],
    target: [3.35, 1.48, -0.65],
    description: 'Màn chiếu khung kính cao cấp đón trọn luồng sáng laser từ máy chiếu.',
  },
  {
    id: 'workstation',
    label: 'Bàn Phím & Chuột Custom',
    shortLabel: 'Desk Setup',
    position: [1.65, 2.15, 4.35],
    target: [0.15, 0.25, 1.85],
    description: 'Bàn phím cơ nhôm custom 75%, chuột không dây, DAC âm thanh và ly sứ VNG.',
  },
  {
    id: 'gadgets',
    label: 'Turntable, Camera & Sách',
    shortLabel: 'Stuff Pile',
    position: [-1.95, 2.15, 4.1],
    target: [-4.15, 0.35, 0.95],
    description: 'Đĩa than Turntable, máy ảnh Rangefinder 35mm, sách VNG và chậu sen đá.',
  },
];
