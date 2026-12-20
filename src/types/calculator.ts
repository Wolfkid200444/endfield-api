import type { KeyValue, SkportResponse } from "./common.js";

export interface MaterialInfo {
  id: string;
  name: string;
  icon: string;
  exp: string;
  startLevel?: string;
  maxLevel?: string;
  rarity: KeyValue;
}

export interface MaterialPriority {
  type: string;
  ids: string[];
}

export interface MaterialSpecial {
  type: string;
  id: string;
}

export interface MaterialListData {
  charExpMaterials: Record<string, MaterialInfo>;
  weaponExpMaterials: Record<string, MaterialInfo>;
  materials: Record<string, MaterialInfo>;
  priorities: MaterialPriority[];
  materialSpecials: MaterialSpecial[];
}

export type MaterialListResponse = SkportResponse<MaterialListData>;

export interface CalculatorUserSkill {
  skillId: string;
  level: string;
  skillFormType: string;
}

export interface UserWeapon {
  weaponId: string;
  level: string;
  refineLevel: string;
  breakthroughLevel: string;
}

export interface UserTalent {
  latestBreakNode: string;
  attrNodes: string[];
  latestPassiveSkillNodes: string[];
  latestFactorySkillNodes: string[];
  latestSpaceshipSkillNodes: string[];
}

export interface UserChar {
  charId: string;
  owned: boolean;
  level: string;
  evolvePhase: number;
  userSkills: Record<string, CalculatorUserSkill>;
  weapon: UserWeapon;
  gender: string;
  talent: UserTalent;
  potentialLevel: number;
}

export interface UserGameData {
  serverId: string;
  roleId: string;
  gameLevel: string;
  userChars: Record<string, UserChar>;
  userWeapons?: Record<string, unknown>;
  itemCount: Record<string, number>;
  gender: string;
}

export type UserGameDataResponse = SkportResponse<{
  userGameData: UserGameData;
}>;

export interface MaterialCost {
  resourceId: string;
  count: string;
}

export interface BreakthroughStage {
  nodeId: string;
  gold: string;
  materials: MaterialCost[];
  startLevel: number;
  maxLevel: number;
}

export interface SkillLevel {
  targetLevel: number;
  gold?: string;
  materials: MaterialCost[];
}

export interface SkillLevelCost {
  skillId: string;
  levels: SkillLevel[];
}

export interface TalentCost {
  talentId: string;
  activateRule: {
    gold: string;
    materials: MaterialCost[];
  };
}

export interface CalculateCharRules {
  id: string;
  breakthroughs: BreakthroughStage[];
  skills: SkillLevelCost[];
  talents?: TalentCost[];
}

export interface WeaponBreakthroughStage {
  levelStage: string;
  gold: string;
  materials: MaterialCost[];
}

export interface CalculateWeaponRules {
  id: string;
  breakthroughs: WeaponBreakthroughStage[];
}

export interface LevelCost {
  level: number;
  gold: string;
  exp: string;
}

export interface CalculateRulesData {
  chars: CalculateCharRules[];
  weapons: CalculateWeaponRules[];
  weaponLevelRules?: LevelCost[];
  charLevelRules?: LevelCost[];
}

export type CalculateRulesResponse = SkportResponse<CalculateRulesData>;

export interface SearchCharEntry {
  id: string;
  name: string;
  avatarSqUrl: string;
  avatarRtUrl: string;
  rarity: KeyValue;
  profession: KeyValue;
  property: KeyValue;
  weaponType: KeyValue;
}

export type SearchCharsResponse = SkportResponse<{
  chars: SearchCharEntry[];
}>;
