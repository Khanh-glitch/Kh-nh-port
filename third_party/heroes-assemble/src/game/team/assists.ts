import type { CharId } from '../roster';

// Drive (1): scripted inputs into each fighter's existing kit, not new hitboxes.
export type AssistKind = 'strike' | 'ranged' | 'ambush' | 'launch' | 'guard';
export interface AssistDef { kind: AssistKind; name: string; cd: number }
const A = (kind: AssistKind, name: string, cd = 11): AssistDef => ({ kind, name, cd });
export const ASSISTS: Record<CharId, AssistDef> = {
  kaito: A('strike', 'Tam Kiếm Đột Kích', 10), mihawk: A('ranged', 'Hắc Kiếm Khí', 11), transon: A('guard', 'Thuẫn Hộ Vệ', 12), thienco: A('ranged', 'Pháo Phản Lực', 11),
  sasuke: A('ambush', 'Lôi Thiểm Phục Kích', 11), garou: A('strike', 'Lưu Thủy Truy Kích', 10), huyenvan: A('guard', 'Tâm Lực Chấn Đẩy', 12), cuongnham: A('launch', 'Dung Nham Phá Thể', 12),
  imu: A('ambush', 'Hư Bộ Ám Sát', 12), naruto: A('strike', 'Phân Thân Liên Hoàn', 10), bangvuc: A('ranged', 'Băng Trận Phong Tỏa', 12), quangtoc: A('ambush', 'Quang Tốc Cước', 10),
  kagetsu: A('ranged', 'Hư Ảnh Nguyên Tố', 12), bathien: A('launch', 'Trọng Lực Nghiền', 13), thietquyen: A('launch', 'Thiết Quyền Phá Phòng', 12), kimquang: A('guard', 'Kim Thân Chưởng Hộ', 13),
  vocuc: A('ambush', 'Tĩnh Giới Đoạn Không', 12), tramvuong: A('strike', 'Trảm Kích Áp Sát', 11), linhhau: A('launch', 'Như Ý Hất Tung', 10), hoaluc: A('ranged', 'Hỏa Lực Yểm Trợ', 10),
  thachhoc: A('ranged', 'Bẫy Phát Minh', 12), quanvu: A('launch', 'Thanh Long Hất Đao', 12), missile: A('ranged', 'Tên Lửa Chi Viện', 11), chienthan: A('strike', 'Xích Thố Xung Phong', 12),
  nuvuong: A('ambush', 'Mị Cước Hóa Đá', 12), odin: A('ranged', 'Gungnir Phóng Xuyên', 12), loki: A('ambush', 'Ảo Ảnh Đánh Tráo', 11), thor: A('launch', 'Mjölnir Giáng Lôi', 12),
  shiva: A('launch', 'Trishula Phá Địa', 12), vishnu: A('guard', 'Chakra Bảo Hộ', 12), brahma: A('guard', 'Liên Hoa Hộ Thể', 12),
};


export const ASSIST_ROLES: Record<AssistKind, string> = {
  strike: 'Áp sát', ranged: 'Yểm trợ xa', ambush: 'Phục kích', launch: 'Hất tung', guard: 'Hộ vệ',
};
