import type { IndieHardAchievement, IndieHardEnemy } from "./card.js";
import type { SkportResponse } from "./common.js";

export interface CrisisContract {
  status: CrisisContractStatus;
  history: CrisisContractHistory;
  indicators: CrisisContractIndicator[];
  dungeon: CrisisContractDungeon;
}

export interface CrisisContractStatus {
  id: string;
  highest: number;
  challengeCount: number;
  achieve: IndieHardAchievement;
  weeklyMission: { count: number; total: number };
  indicatorMission: { count: number; total: number };
  stageMission: { count: number; total: number };
  name: string;
  kvImage: string;
  startAtTs: string;
  endAtTs: string;
  gameplayEndAtTs: string;
  headerImage: string;
}

export interface CrisisContractHistory {
  records: CrisisContractRecord[];
  bestRecord: CrisisContractRecord | null;
}

export interface CrisisContractRecord {
  id: string;
  chars: CrisisContractChar[];
  ts: string;
  passTs: string;
  isPass: boolean;
  indicatorCount: number;
  passWave: number;
  isBest: boolean;
}

export interface CrisisContractChar {
  charId: string;
  level: number;
  potentialLevel: number;
  avatarUrl: string;
}

export interface CrisisContractIndicator {
  id: string;
  icon: string;
  name: string;
  desc: string;
  descParams: Record<string, string>;
  hasAward: boolean;
  type: number;
  depends: string[];
  openTs: string;
  score: number;
  isUnlock: boolean;
  unlockScore: number;
}

export interface CrisisContractDungeon {
  id: string;
  name: string;
  desc: string;
  feature: string;
  enemies: IndieHardEnemy[];
  recommendLevel: number;
}

export type CrisisContractResponse = SkportResponse<{
  crisisContract: CrisisContract;
}>;
