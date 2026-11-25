// IDs stay stable for the shader and existing Lab links.
export const HAKI_STYLES = [
  { id: 'embers', name: 'Hồi Viêm', ink: '#ff9d68', cue: 'Ôm sát thân, lóe ở vai', detail: 'Lửa ôm chân và sườn theo dáng đấu sĩ. Khi đầy Haki, lõi gần trắng dâng lên vai rồi tắt nhanh; viền màu vẫn lưu lại sát thân. Dùng góc Xa để thử đọc nhịp bùng ở cự ly trận.', example: 'cuongnham', fits: 'Akaikai · Shiva · Lubo' },
  { id: 'current', name: 'Mạch Điện', ink: '#7ae5ff', cue: 'Tia gãy, chớp phân nhánh', detail: 'Đầu tia chạy qua từng khúc gãy; nhánh bật ngay tại điểm rẽ. Một xung sáng chạy ngược trong tia rồi tắt, trước khi tia mới xuất hiện.', example: 'thienco', fits: 'Ironotic · Thor · Zenku' },
  { id: 'tide', name: 'Triều Lưu', ink: '#72e3ca', cue: 'Sóng thấp, giọt văng', detail: 'Mép sóng dày lượn quanh đầu gối, cuộn thành gờ sáng; giọt tách khỏi gờ rồi rơi xuống cùng dòng.', example: 'quanvu', fits: 'Quan Vũ · Kuzin · Vishnu' },
  { id: 'corona', name: 'Quang Miện', ink: '#ffd582', cue: 'Miện quang trên đầu', detail: 'Các cung hở và chóp sáng xoay phía trên đầu. Hai tầng chạy ngược chiều nhau, để thân và chân thoáng.', example: 'brahma', fits: 'Brahma · Senguko · Odin' },
  { id: 'void', name: 'Hư Lưu', ink: '#c3a0ff', cue: 'Mảnh tối bị hút', detail: 'Mảnh tối có cạnh sáng lao từ nhiều hướng về sườn, ngắn dần rồi tắt. Luồng hút không khép thành vòng quanh thân.', example: 'sasuke', fits: 'Saseke · Umi · Madora' },
] as const;

export type HakiStyle = 'mantle' | (typeof HAKI_STYLES)[number]['id'];
/** Approved combat look. The other styles are comparisons in the Lab only. */
export const MATCH_HAKI_STYLE = 'embers' satisfies HakiStyle;

export function isHakiStyle(value: unknown): value is HakiStyle {
  return value === 'mantle' || HAKI_STYLES.some(style => style.id === value);
}

// Shader mode IDs are one-based, in the same order as the showcase.
export function hakiFlowIndex(style: HakiStyle): number {
  return 1 + HAKI_STYLES.findIndex(option => option.id === style);
}
