import type { Game } from './game';
import { Player } from './player';
import { Mihawk } from './mihawk';
import { TranSon } from './transon';
import { ThienCo } from './thienco';
import { Sasuke } from './sasuke';
import { Garou } from './garou';
import { HuyenVan } from './huyenvan';
import { CuongNham } from './cuongnham';
import { Naruto } from './naruto';
import { HuVuong } from './hu';
import { BangVuc } from './bangvuc';
import { QuangToc } from './quangtoc';
import { Kagetsu } from './kagetsu';
import { BaThien } from './bathien';
import { ThietQuyen } from './thietquyen';
import { KimQuang } from './kimquang';
import { VoCuc } from './vocuc';
import { TramVuong } from './tramvuong';
import { LinhHau } from './linhhau';
import { HoaLuc } from './hoaluc';
import { ThachHoc } from './thachhoc';
import { QuanVu } from './quanvu';
import { MissileFighter } from './missile';
import { Lubao } from './lubao';
import { Hancock } from './hancock';
import { Odin } from './odin';
import { Loki } from './loki';
import { Thor } from './thor';
import { Shiva } from './shiva';
import { Vishnu } from './vishnu';
import { Brahma } from './brahma';
import type { CharId } from './roster';

const constructors: Record<CharId, new (game: Game) => Player> = {
  kaito: Player, mihawk: Mihawk, transon: TranSon, thienco: ThienCo,
  sasuke: Sasuke, garou: Garou, huyenvan: HuyenVan, cuongnham: CuongNham,
  imu: HuVuong, naruto: Naruto,
  bangvuc: BangVuc, quangtoc: QuangToc, kagetsu: Kagetsu, bathien: BaThien,
  thietquyen: ThietQuyen, kimquang: KimQuang, vocuc: VoCuc, tramvuong: TramVuong,
  linhhau: LinhHau, hoaluc: HoaLuc, thachhoc: ThachHoc, quanvu: QuanVu, missile: MissileFighter,
  chienthan: Lubao, nuvuong: Hancock,
  odin: Odin, loki: Loki, thor: Thor, shiva: Shiva, vishnu: Vishnu, brahma: Brahma,
};

export function createFighter(game: Game, id: CharId) {
  return new constructors[id](game);
}
