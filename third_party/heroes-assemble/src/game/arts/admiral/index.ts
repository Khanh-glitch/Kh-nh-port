import { bangho } from './bangho';
import { bangquang } from './bangquang';
import { nhamquang } from './nhamquang';
import { daituong } from './daituong';
import type { TeamArtDef } from '../director';

/** Bộ ba Đô Đốc Hải Quân: ba Liên Hợp Đôi + Đại Tuyệt Kỹ Liên Hợp 3 (strict: phải đủ cả ba). */
export const ADMIRAL_ARTS: TeamArtDef[] = [daituong, bangho, bangquang, nhamquang];
export { bangho, bangquang, nhamquang, daituong };
