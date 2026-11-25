import type { CharId } from '../roster';

/** Native local clocks, sampled at 60 Hz and checked against the real kit.
 * Hold BEFORE the native final contact; never replay an already-completed L. */
export const RELAY_L_SCORE: Record<CharId, { duration: number; impact: number }> = {
  "imu": {
    "duration": 6.007,
    "impact": 5.117
  },
  "kaito": {
    "duration": 3.283,
    "impact": 2.983
  },
  "transon": {
    "duration": 4.617,
    "impact": 3.917
  },
  "mihawk": {
    "duration": 3.801,
    "impact": 3.1
  },
  "thienco": {
    "duration": 4.881,
    "impact": 3.483
  },
  "sasuke": {
    "duration": 3.531,
    "impact": 2.767
  },
  "garou": {
    "duration": 3.388,
    "impact": 2.7
  },
  "huyenvan": {
    "duration": 4.503,
    "impact": 3.517
  },
  "cuongnham": {
    "duration": 4.855,
    "impact": 3.333
  },
  "naruto": {
    "duration": 3.608,
    "impact": 2.667
  },
  "bangvuc": {
    "duration": 3.751,
    "impact": 3.017
  },
  "quangtoc": {
    "duration": 3.702,
    "impact": 3.017
  },
  "kagetsu": {
    "duration": 5.405,
    "impact": 4.217
  },
  "bathien": {
    "duration": 4.606,
    "impact": 3.03
  },
  "thietquyen": {
    "duration": 4.209,
    "impact": 1.633
  },
  "kimquang": {
    "duration": 4.402,
    "impact": 3.017
  },
  "vocuc": {
    "duration": 3.615,
    "impact": 2.517
  },
  "tramvuong": {
    "duration": 3.7,
    "impact": 2.412
  },
  "linhhau": {
    "duration": 4.467,
    "impact": 3.933
  },
  "thachhoc": {
    "duration": 5.413,
    "impact": 4.214
  },
  "quanvu": {
    "duration": 6.683,
    "impact": 5.583
  },
  "missile": {
    "duration": 10.613,
    "impact": 9.4
  },
  "chienthan": {
    "duration": 4.814,
    "impact": 3.958
  },
  "nuvuong": {
    "duration": 4.415,
    "impact": 3.267
  },
  "odin": {
    "duration": 4.66,
    "impact": 3.76
  },
  "loki": {
    "duration": 4.759,
    "impact": 3.801
  },
  "thor": {
    "duration": 2.602,
    "impact": 1.817
  },
  "shiva": {
    "duration": 7.466,
    "impact": 6.067
  },
  "vishnu": {
    "duration": 8.282,
    "impact": 6.783
  },
  "brahma": {
    "duration": 7.31,
    "impact": 5.817
  },
  "hoaluc": {
    "duration": 6.4,
    "impact": 5.4
  }
};

export const RELAY_R_IMPACT: Record<string, number> = {
  "thor": 7.534,
  "ragnarok": 12.005,
  "kaito": 3.814,
  "mihawk": 3.277,
  "transon": 3.867,
  "thienco": 5.017,
  "sasuke": 4.717,
  "garou": 9.612,
  "huyenvan": 4.456,
  "cuongnham": 5.112,
  "imu": 4.605,
  "naruto": 5.567,
  "bangvuc": 4.717,
  "quangtoc": 4.083,
  "kagetsu": 6.467,
  "bathien": 4.367,
  "thietquyen": 4.35,
  "kimquang": 4.817,
  "vocuc": 6.516,
  "tramvuong": 6.953,
  "linhhau": 4.411,
  "hoaluc": 13.751,
  "thachhoc": 4.855,
  "quanvu": 3.967,
  "missile": 9.308,
  "chienthan": 10.916,
  "nuvuong": 4.567,
  "odin": 7.302,
  "loki": 7.608,
  "shiva": 6.517,
  "vishnu": 5.367,
  "brahma": 4.914,
  "odinthor": 8.053,
  "thorloki": 8.067,
  "odinloki": 8.067,
  "trimurti": 11.212,
  "khaithien": 7.911,
  "harihara": 8.012,
  "chuky": 7.861,
  "songhung": 10.35,
  "songkiem": 9.705,
  "phonglo": 14.725,
  "daituong": 14.014,
  "bangho": 8.114,
  "bangquang": 9.007,
  "nhamquang": 8.067,
  "haiquan": 8.76,
  "thiendinh": 11.95,
  "cuukiem": 12.483,
  "lienhop": 10.784,
  "quangphao": 9.1,
  "tamlinh": 9.808,
  "umithonos": 19.911
};
