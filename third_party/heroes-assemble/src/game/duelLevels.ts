export interface Level { name: string; react: number; aggr: number; think: number; dodge: number; adapt: number; mistake: number }
export const LEVELS: Level[] = [
  { name: 'Tân Binh', react: 0.25, aggr: 0.45, think: 0.6, dodge: 0.25, adapt: 0.0, mistake: 0.3 },
  { name: 'Kiếm Sĩ', react: 0.45, aggr: 0.65, think: 0.4, dodge: 0.45, adapt: 0.4, mistake: 0.14 },
  { name: 'Cao Thủ', react: 0.66, aggr: 0.82, think: 0.27, dodge: 0.65, adapt: 0.75, mistake: 0.05 },
  { name: 'Huyền Thoại', react: 0.85, aggr: 0.95, think: 0.17, dodge: 0.8, adapt: 1.0, mistake: 0.01 },
];
