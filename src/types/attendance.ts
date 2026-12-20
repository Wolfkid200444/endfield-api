import type { SkportResponse } from "./common.js";

export interface AttendanceDay {
  awardId: string;
  available: boolean;
  done: boolean;
}

export interface AttendanceReward {
  id: string;
  count: number;
  name: string;
  icon: string;
}

export interface AttendanceData {
  currentTs: string;
  calendar: AttendanceDay[];
  first: AttendanceDay[];
  resourceInfoMap: Record<string, AttendanceReward>;
  hasToday: boolean;
}

export type AttendanceResponse = SkportResponse<AttendanceData>;

export interface AttendanceClaimData {
  ts: string;
  awardIds: Array<{ id: string; type: number }>;
  resourceInfoMap: Record<string, AttendanceReward>;
  tomorrowAwardIds: Array<{ id: string; type: number }>;
}

export interface AttendanceClaimResponse {
  code: number;
  message: string;
  timestamp: string;
  data?: AttendanceClaimData;
}

export interface GiftCodeRedeemRequest {
  code: string;
  token: string;
  serverId: string;
  platform: string;
  channelId: string;
  confirm: boolean;
}

export interface GiftCodeRedeemOptions {
  platform?: string;
  channelId?: string;
  confirm?: boolean;
}

export interface GiftCodeRedeemResponse {
  code: number;
  data: {
    redeemResult?: {
      recordId: string;
    };
    confirmTextMultiLang?: Record<string, { tip?: string }>;
  };
  msg: string;
}
