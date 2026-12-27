import { MOD_HIST_1600_1772, type ModernHistoryEntry } from './modHist1600to1772';
import { MOD_HIST_1773_1857 } from './modHist1773to1857';
import { MOD_HIST_1858_1918 } from './modHist1858to1918';
import { MOD_HIST_1919_1947 } from './modHist1919to1947';
import type { GsGkQuestion, GsGkSectionCode } from './gsGkData';

export const MODERN_HISTORY_800: ModernHistoryEntry[] = [
  ...MOD_HIST_1600_1772,
  ...MOD_HIST_1773_1857,
  ...MOD_HIST_1858_1918,
  ...MOD_HIST_1919_1947,
].sort((a, b) => a[0] - b[0]);

export function buildModernHistoryQuestions(
  section: GsGkSectionCode,
  idPrefix: string,
  startNum = 201
): GsGkQuestion[] {
  return MODERN_HISTORY_800.map(([year, topic, question, answer], idx) => ({
    id: `${idPrefix}-${startNum + idx}`,
    section,
    question,
    answer,
    tag: `${year} • ${topic}`,
  }));
}
