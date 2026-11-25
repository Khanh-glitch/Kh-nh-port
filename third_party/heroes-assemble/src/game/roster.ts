// Stable fighter IDs shared by all modes.
export const FIGHTERS = ['kaito', 'mihawk', 'transon', 'thienco', 'sasuke', 'garou', 'huyenvan', 'cuongnham', 'imu', 'naruto', 'bangvuc', 'quangtoc', 'kagetsu', 'bathien', 'thietquyen', 'kimquang', 'vocuc', 'tramvuong', 'linhhau', 'hoaluc', 'thachhoc', 'quanvu', 'missile', 'chienthan', 'nuvuong', 'odin', 'loki', 'thor', 'shiva', 'vishnu', 'brahma'] as const;
export type CharId = (typeof FIGHTERS)[number];
export type Party = { hero: CharId; companion: CharId };
export const DEFAULT_PARTY: Party = { hero: 'kaito', companion: 'mihawk' };

export type FighterInfo = {
  name: string; short: string; alias?: string; title: string; desc: string; hp: number; color: string;
};
export const FIGHTER_INFO: Record<CharId, FighterInfo> = {
  kaito: { name: 'Zoru', short: 'Zoru', alias: 'Kaito Arashi', title: 'Tam Kiếm Lưu', desc: 'Kiếm sĩ tốc độ, combo dày, nhảy đôi và linh kiếm.', hp: 270, color: '#71e2a5' },
  mihawk: { name: 'Leehawk', short: 'Leehawk', title: 'Hắc Kiếm Yoru', desc: 'Tầm chém rộng, kiếm khí tầm xa và phản kiếm.', hp: 250, color: '#ff4969' },
  transon: { name: 'Captain War', short: 'Captain War', alias: 'Trấn Sơn', title: 'Thuẫn Vệ Binh', desc: 'Ném thuẫn bật nảy, đỡ hoàn hảo, phản kích và trấn địa.', hp: 300, color: '#6bd9f9' },
  thienco: { name: 'Ironotic', short: 'Ironotic', alias: 'Thiên Cơ', title: 'Giáp Cơ Khí Mk.Ø', desc: 'Bay phản lực, tên lửa, pháo lòng bàn tay và quản lý nhiệt.', hp: 260, color: '#fbc168' },
  sasuke: { name: 'Saseke', short: 'Saseke', title: 'Nhẫn Giả Lục Đạo', desc: 'Chidori, hắc hỏa Amaterasu, hoán vị Amenotejikara và Susanoo.', hp: 255, color: '#a595ff' },
  garou: { name: 'Garuo', short: 'Garuo', title: 'Thợ Săn Anh Hùng', desc: 'Võ thuật Lưu Thủy, chuyển hướng đòn đánh và tiến hóa trong trận.', hp: 265, color: '#88ebef' },
  huyenvan: { name: 'Tatzumaki', short: 'Tatzumaki', alias: 'Huyền Vân', title: 'Tâm Vực Chủ', desc: 'Tâm lực nâng, ném và nghiền ép; giáp đá và lá chắn.', hp: 255, color: '#89efc5' },
  cuongnham: { name: 'Akaikai', short: 'Akaikai', alias: 'Cương Nham', title: 'Hỏa Nham Tướng Quân', desc: 'Đòn xuyên phá, dung nham phun trào và tích nhiệt bùng cháy.', hp: 290, color: '#ff865e' },
  imu: { name: 'Umi', short: 'Umi', alias: 'Hư Vương', title: 'Chúa Tể Hư Vô', desc: 'Nguyền rủa, vết nứt không gian, Ảnh Vệ, Lãnh Địa Hư Vô và Hư Bộ.', hp: 255, color: '#ff3bb0' },
  naruto: { name: 'Noruta', short: 'Noruta', title: 'Lục Đạo Cửu Vĩ', desc: 'Ảnh phân thân, hoán vị, Rasengan, Tiên Nhân và Cửu Vĩ.', hp: 275, color: '#ffac58' },
  bangvuc: { name: 'Kuzin', short: 'Kuzin', alias: 'Băng Vực', title: 'Lãnh Chúa Vĩnh Đông', desc: 'Quyền cước băng giá, vũ khí băng tức thời, băng hóa địa hình, tường – bẫy băng và đóng băng 3 cấp.', hp: 280, color: '#8fe3ff' },
  quangtoc: { name: 'Borsolino', short: 'Borsolino', alias: 'Quang Tốc', title: 'Tia Chớp Thờ Ơ', desc: 'Cước gia tốc, hóa ánh sáng, Quang Ấn dịch chuyển, phân thân quang học và tia laser hội tụ.', hp: 250, color: '#ffd94a' },
  kagetsu: { name: 'Madora', short: 'Madora', alias: 'Nguyệt Ảnh Vương', title: 'Huyền Thoại Nguyệt Nhãn', desc: 'Đọc chuyển động, Hư Ảnh phân thân, nguyên tố biến đổi và Thần Giáp Nguyệt Cương.', hp: 250, color: '#c58bff' },
  bathien: { name: 'Thonos', short: 'Thonos', title: 'Chinh Phục Giả Tinh Hà', desc: 'Quyền nặng, túm ném, đập đất; thao túng trọng lực hút–đẩy–nghiền; Tinh Hạch nuốt động năng, Sụp Đổ Tinh Hà.', hp: 320, color: '#8fa4ff' },
  thietquyen: { name: 'Garb', short: 'Garb', alias: 'Lão Hải Quyền', title: 'Huyền Thoại Quyền Hải Quân', desc: 'Chỉ dùng nắm đấm: liên hoàn quyền, bộc phát lao tới, giáng quyền từ trên cao, ném cầu sắt, sóng chấn địa và Bá Khí Thiết Quyền phá mọi phòng thủ.', hp: 300, color: '#6fb8ff' },
  kimquang: { name: 'Senguko', short: 'Senguko', alias: 'Đại Thống Soái', title: 'Thống Soái Kim Thân Pháp Tướng', desc: 'Chưởng lực kim quang, triệu hồi Pháp Tướng khổng lồ đánh đồng bộ, kiểm soát không gian, thiền định tụ quang và Đại Pháp Tướng.', hp: 290, color: '#ffcf5a' },
  vocuc: { name: 'Gojatoru', short: 'Gojatoru', title: 'Thiên Nhãn Vô Cực', desc: 'Thao túng khoảng cách, Tĩnh Giới bất khả xâm, Điểm Hội Tụ – Phân Kỳ, Giao Thoa Hỗn Nguyên và Vô Cực Nhận Thức Giới.', hp: 265, color: '#38e8ff' },
  tramvuong: { name: 'Sukana', short: 'Sukana', alias: 'Liệt Hồn', title: 'Quỷ Vương Đoạn Vật', desc: 'Quyền cước áp sát, đường cắt vô hình xuyên giáp, lưới trảm, hỏa thuật và lãnh địa Đoạn Giới.', hp: 265, color: '#ff3b22' },
  linhhau: { name: 'Sonkong', short: 'Sonkong', alias: 'Tề Thiên', title: 'Như Ý Biến Hóa Côn', desc: 'Chiến binh thần thoại tinh quái: trường côn biến đổi độ dài tức thời, chống côn bật nhảy, phân thân đa chiêu, biến hình né đòn và Cân Đẩu Vân.', hp: 260, color: '#ffcb3b' },
  hoaluc: { name: 'Kastel', short: 'Kastel', alias: 'Hỏa Lực', title: 'Chiến Binh Trừng Phạt', desc: 'Xạ thủ quân dụng: đổi súng ngắn – súng trường – shotgun ngay trong combo, trượt thấp bắn, lựu đạn, mìn, bom gây nhiễu và Ōgi hỏa lực áp đảo.', hp: 280, color: '#ffb02e' },
  thachhoc: { name: 'Zenku', short: 'Zenku', alias: 'Thạch Học', title: 'Thiên Tài Phát Minh', desc: 'Nhà khoa học chiến trường: gom Quặng – Dây Đồng – Hóa Chất, lắp ráp phát minh, đặt bẫy, tạo khói, phản ứng chuỗi và Lò Phản Ứng Chiến Trường.', hp: 245, color: '#3fe0c0' },
  quanvu: { name: 'Quan Vũ', short: 'Quan Vũ', alias: 'Vân Trường', title: 'Thanh Long Võ Thánh', desc: 'Đại đao uy áp: bổ đao chấn địa, quét ngang, lao đao xuyên trận, Phản Đao đối đầu; tích Uy Thế để mở Thanh Long Thức và triệu long ảnh.', hp: 290, color: '#2dffb0' },
  missile: { name: 'Missile President', short: 'Missile Pres.', alias: 'Tổng Thống Tên Lửa', title: 'Tổng Tư Lệnh Sân Khấu', desc: 'Hỏa lực tên lửa đa quỹ đạo, đầu đạn chùm, tháp phòng thủ, bệ phóng di động, mìn và không kích; tích Quyền Lực bằng diễn thuyết và chiếm sân khấu.', hp: 245, color: '#ff6a2a' },
  chienthan: { name: 'Lubo', short: 'Lubo', alias: 'Phụng Tiên', title: 'Chiến Thần Phương Thiên', desc: 'Chiến kích khổng lồ, Chiến Ý tích từ giao tranh cận chiến, Xích Thố xung trận – truy đuổi – giẫm nát, và trạng thái Chiến Thần.', hp: 310, color: '#ff6a2a' },
  nuvuong: { name: 'Hanquin', short: 'Hanquin', alias: 'Nữ Vương Mị Ảnh', title: 'Nữ Vương Hóa Thạch', desc: 'Cước pháp kiêu sa, Mị Lực, nụ hôn & ánh nhìn hóa đá lan từ điểm trúng, Vương Giới trái tim và tượng đá nứt vỡ.', hp: 255, color: '#ff5fb0' },
  odin: { name: 'Odin', short: 'Odin', alias: 'Allfather', title: 'Thần Vương Tiên Tri', desc: 'Con Mắt Tiên Tri nhìn thấu và phản đòn chiến thuật, thương thần Gungnir phóng xuyên mục tiêu rồi quay về, Cổ Ngữ Trận bẻ cong không gian và đôi quạ thần Huginn – Muninn.', hp: 275, color: '#5fd4ff' },
  loki: { name: 'Loki', short: 'Loki', alias: 'Huyễn Thần', title: 'Chúa Tể Ảo Ảnh', desc: 'Song dao Lævateinn, Phân Thân Ảo Ảnh đa hành vi, đánh tráo vị trí không gian, giả chiêu biến mất giữa combo, biến hình Huyễn Xà, bẫy ảo giác và Mê Cung Ảo Ảnh.', hp: 250, color: '#2ef296' },
  thor: { name: 'Thor', short: 'Thor', alias: 'Lôi Đế', title: 'Chiến Thần Sấm Sét', desc: 'Chiến chùy Mjölnir ngàn cân, ném búa điều hướng quay về, lao theo tia chớp, gọi thiên lôi giáng thế, tích Storm Charge mở Cuồng Nộ Sấm Sét hủy diệt diện rộng.', hp: 315, color: '#38b6ff' },
  shiva: { name: 'Shiva', short: 'Shiva', alias: 'Mahadeva', title: 'Nataraja · Chúa Tể Hủy Diệt', desc: 'Vũ điệu Tandava: nhịp trống chi phối chiến trường, Nhãn Thứ Ba tích tụ, Trishula, lửa hủy diệt và tái sinh.', hp: 270, color: '#ff6a1a' },
  vishnu: { name: 'Vishnu', short: 'Vishnu', alias: 'Narayana', title: 'Đấng Bảo Hộ Vũ Trụ', desc: 'Bốn thần khí liên kết: Sudarshana Chakra quỹ đạo cong, chùy Kaumodaki phá giáp, ốc Panchajanya, và hóa thân Matsya · Kurma · Narasimha.', hp: 285, color: '#ffc43a' },
  brahma: { name: 'Brahma', short: 'Brahma', alias: 'Svayambhu', title: 'Đấng Sáng Tạo Bốn Mặt', desc: 'Bốn mặt bốn hướng: dựng kiếm, trụ quang, sen hộ thể, cánh tay sáng tạo, mạng tinh thể; hợp nhất mọi công trình thành một đòn.', hp: 260, color: '#ffc84a' },
};

const baseFour = 'zoro-mihawl-iron man-captainamerica.zip';
export const FIGHTER_SOURCES: Record<CharId, string> = {
  kaito: baseFour, mihawk: baseFour, transon: baseFour, thienco: baseFour,
  sasuke: 'design-sasuke-garou-characters.zip', garou: 'design-sasuke-garou-characters.zip',
  huyenvan: 'tatsumaki-akainu.zip', cuongnham: 'tatsumaki-akainu.zip',
  imu: 'imu.zip', naruto: 'naruto.zip',
  bangvuc: 'akira&shirase.zip', quangtoc: 'akira&shirase.zip', kagetsu: 'kagetsu.zip', bathien: 'Bá thiên.zip',
  thietquyen: 'thiet quyen va sengoku(tuong con lai).zip', kimquang: 'thiet quyen va sengoku(tuong con lai).zip',
  vocuc: 'vô cực.zip', tramvuong: 'trảm vương.zip',
  linhhau: 'linh hầu (đổi lại thành sonkong).zip',
  hoaluc: 'kastel&tướg còn lại.zip',
  thachhoc: 'kastel&tướg còn lại.zip',
  quanvu: 'Missile President&Quan Vũ.zip',
  missile: 'Missile President&Quan Vũ.zip',
  chienthan: 'Lubo&Hanquin.zip', nuvuong: 'Lubo&Hanquin.zip',
  odin: 'Loki-Odin.zip',
  loki: 'Loki-Odin.zip',
  thor: 'thor-loki2-odin2.zip',
  shiva: 'hindu-mythology-character-design.zip',
  vishnu: 'hindu-mythology-character-design.zip',
  brahma: 'hindu-mythology-character-design.zip',
};

export const isCharId = (id: unknown): id is CharId => typeof id === 'string' && (FIGHTERS as readonly string[]).includes(id);
export const RIVALS: Record<CharId, CharId> = {
  kaito: 'mihawk', mihawk: 'kaito', transon: 'thienco', thienco: 'transon', sasuke: 'garou', garou: 'sasuke',
  huyenvan: 'cuongnham', cuongnham: 'huyenvan', imu: 'naruto', naruto: 'imu',
  bangvuc: 'quangtoc', quangtoc: 'bangvuc', kagetsu: 'bathien', bathien: 'kagetsu',
  thietquyen: 'kimquang', kimquang: 'thietquyen', vocuc: 'tramvuong', tramvuong: 'vocuc',
  // Sonkong shares Quan Vũ as a default opponent; the other pairs stay reciprocal.
  linhhau: 'quanvu', hoaluc: 'thachhoc', thachhoc: 'hoaluc', quanvu: 'missile', missile: 'quanvu',
  chienthan: 'nuvuong', nuvuong: 'chienthan',
  odin: 'loki', loki: 'odin',
  thor: 'vishnu', vishnu: 'thor', shiva: 'brahma', brahma: 'shiva',
};
export function isParty(value: unknown): value is Party {
  if (!value || typeof value !== 'object' || !('hero' in value) || !('companion' in value)) return false;
  return isCharId(value.hero) && isCharId(value.companion) && value.hero !== value.companion;
}

/** Migrate saved IDs only. Removed kits are never valid in a new selection or room. */
export function savedFighter(kit: unknown): CharId | undefined {
  const id = kit === 'odin2' ? 'odin' : kit === 'loki2' ? 'loki'
    : kit === 'hu' ? 'imu' : kit === 'cuu' ? 'naruto' : kit === 'vantruong' ? 'quanvu' : kit;
  return isCharId(id) ? id : undefined;
}

/** Upgrade the lineup in an existing save; the journey and its two positions are unchanged. */
export function savedParty(value: unknown): Party {
  if (value && typeof value === 'object' && 'hero' in value && 'companion' in value) {
    const party = { hero: savedFighter(value.hero), companion: savedFighter(value.companion) };
    if (isParty(party)) return party;
    // A formerly distinct variant can now resolve to the same character.
    if (party.hero && party.hero === party.companion && value.hero !== value.companion) {
      return { hero: party.hero, companion: RIVALS[party.hero] };
    }
  }
  return { ...DEFAULT_PARTY };
}
