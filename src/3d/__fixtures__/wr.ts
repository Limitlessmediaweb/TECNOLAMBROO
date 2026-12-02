/**
 * DATI DI PROVA (parte B). Sezioni interne standard EIA RS-261 (a × b) e spessore di parete nominale
 * delle guide rigide (MIL-DTL-85). I dati veri arrivano da src/data/wr.ts (parte A).
 */
import type { SezioneWR } from "../tipi";

const P = 25.4;
/** [WR, a in pollici, b in pollici, parete in pollici] */
const EIA: [string, number, number, number][] = [
  ["WR-28", 0.28, 0.14, 0.04],
  ["WR-42", 0.42, 0.17, 0.04],
  ["WR-62", 0.622, 0.311, 0.04],
  ["WR-75", 0.75, 0.375, 0.05],
  ["WR-90", 0.9, 0.4, 0.05],
  ["WR-112", 1.122, 0.497, 0.064],
  ["WR-137", 1.372, 0.622, 0.064],
  ["WR-187", 1.872, 0.872, 0.064],
  ["WR-229", 2.29, 1.145, 0.064],
  ["WR-284", 2.84, 1.34, 0.08],
];

const mm = (pollici: number) => Math.round(pollici * P * 100) / 100;

export const WR: SezioneWR[] = EIA.map(([wr, a, b, parete]) => ({ wr, a: mm(a), b: mm(b), parete: mm(parete) }));
