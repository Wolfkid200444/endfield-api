import type { KeyValue, SkportResponse } from "./common.js";
import type { CrisisContractStatus } from "./crisisContract.js";

export interface CardDetail {
  base: PlayerBase;
  chars: Character[];
  achieve: Achievement;
  spaceShip: SpaceShip;
  domain: Domain[];
  dungeon: Dungeon;
  indieHard?: IndieHard;
  bpSystem: BattlePassSystem;
  dailyMission: DailyMission;
  weeklyMission?: WeeklyMission;
  config: PlayerConfig;
  currentTs: string;
  quickaccess: QuickAccess[];
  seekSuspicion?: SeekSuspicion;
  crisisContract?: CrisisContractStatus[];
}

export interface SeekSuspicion {
  count: number;
  total: number;
}

export interface PlayerBase {
  serverName: string;
  roleId: string;
  name: string;
  createTime: string;
  saveTime: string;
  lastLoginTime: string;
  exp: number;
  level: number;
  worldLevel: number;
  gender: number;
  avatarUrl: string;
  mainMission: {
    id: string;
    description: string;
  };
  charNum: number;
  weaponNum: number;
  docNum: number;
}

export interface Character {
  charData: CharacterData;
  id: string;
  level: number;
  userSkills: Record<string, CardUserSkill>;
  bodyEquip?: Equipment;
  armEquip?: Equipment;
  firstAccessory?: Equipment;
  secondAccessory?: Equipment;
  tacticalItem?: TacticalItem;
  evolvePhase: number;
  potentialLevel: number;
  weapon: Weapon;
  gender: string;
  ownTs: string;
  wikiItemId?: string;
  talent?: CharacterTalent;
}

export interface CharacterData {
  id: string;
  name: string;
  avatarSqUrl: string;
  avatarRtUrl: string;
  rarity: KeyValue;
  profession: KeyValue;
  property: KeyValue;
  weaponType: KeyValue;
  skills: Skill[];
  illustrationUrl: string;
  tags: string[];
  labelType?: string;
  abilityTalents?: CharacterTalentDetail[];
  combatTalents?: CharacterTalentDetail[];
  cultivationTalents?: CharacterTalentDetail[];
}

export interface CharacterTalent {
  latestBreakNode?: string;
  attrNodes?: string[];
  latestPassiveSkillNodes?: string[];
  latestFactorySkillNodes?: string[];
  latestSpaceshipSkillNodes?: string[];
}

export interface CharacterTalentDetail {
  id: string;
  name: string;
  iconUrl: string;
  desc: string;
  descParams: Record<string, string>;
  lockedIconUrl?: string;
}

export interface Skill {
  id: string;
  name: string;
  type: KeyValue;
  property: KeyValue;
  iconUrl: string;
  desc: string;
  descParams: Record<string, unknown>;
  descLevelParams: Record<string, SkillLevelParams>;
}

export interface SkillLevelParams {
  level: string;
  params: Record<string, string>;
}

export interface CardUserSkill {
  skillId: string;
  level: number;
  maxLevel: number;
}

export interface Equipment {
  equipId: string;
  equipData: EquipmentData;
}

export interface EquipmentData {
  id: string;
  name: string;
  iconUrl: string;
  rarity: KeyValue;
  type: KeyValue;
  level: KeyValue;
  properties: string[];
  isAccessory: boolean;
  suit: EquipmentSuit | null;
  function: string;
  pkg: string;
}

export interface EquipmentSuit {
  id: string;
  name: string;
  skillId: string;
  skillDesc: string;
  skillDescParams: Record<string, string>;
}

export interface TacticalItem {
  tacticalItemId: string;
  tacticalItemData: TacticalItemData;
}

export interface TacticalItemData {
  id: string;
  name: string;
  iconUrl: string;
  rarity: KeyValue;
  activeEffectType: KeyValue;
  activeEffect: string;
  passiveEffect: string;
  activeEffectParams: Record<string, string>;
  passiveEffectParams: Record<string, string>;
}

export interface Weapon {
  weaponData: WeaponData;
  level: number;
  refineLevel: number;
  breakthroughLevel: number;
  gem: Gem | null;
  wikiItemId?: string;
}

export interface WeaponData {
  id: string;
  name: string;
  iconUrl: string;
  rarity: KeyValue;
  type: KeyValue;
  function: string;
  description: string;
  skills: KeyValue[];
}

export interface Gem {
  id: string;
  icon: string;
  gemData?: {
    termId?: string;
    name?: string;
    icon?: string;
    templateId?: string;
  };
}

export interface Achievement {
  achieveMedals: AchievementMedal[];
  display: Record<string, string | number>;
  count: number;
}

export interface AchievementMedal {
  achievementData: Record<string, unknown>;
  level: number;
  isPlated: boolean;
  obtainTs: string;
}

export interface SpaceShip {
  rooms: SpaceShipRoom[];
}

export interface SpaceShipRoom {
  id: string;
  type: number;
  level: number;
  chars: RoomCharacter[];
  reports: Record<string, RoomReport>;
}

export interface RoomCharacter {
  charId: string;
  physicalStrength: number;
  favorability: number;
  avatarUrl?: string;
}

export interface RoomReport {
  char: string[];
  output: Record<string, number>;
  createdTimeTs: string;
}

export interface Domain {
  domainId: string;
  level: number;
  settlements: Settlement[];
  moneyMgr: {
    total: string;
    count: string;
  };
  collections: Collection[];
  levels?: DomainLevel[];
  factory: unknown | null;
  name: string;
}

export interface DomainLevel {
  levelId: string;
  name: string;
  puzzleCount: CountProgress;
  trchestCount: CountProgress;
  equipTrchestCount?: CountProgress;
  pieceCount: CountProgress;
  blackboxCount: CountProgress;
}

export interface CountProgress {
  count: number;
  total: number;
}

export interface Settlement {
  id: string;
  level: number;
  exp?: string;
  expToLevelUp?: string;
  remainMoney: string;
  moneyMax?: string;
  officerCharIds: string;
  officerCharAvatar?: string;
  name: string;
  lastTickTime?: string;
}

export interface Collection {
  levelId: string;
  puzzleCount: number;
  trchestCount: number;
  equipTrchestCount?: number;
  pieceCount: number;
  blackboxCount: number;
}

export interface Dungeon {
  curStamina: string;
  maxTs: string;
  maxStamina: string;
}

export interface IndieHard {
  indieHardGroups: IndieHardGroup[];
}

export interface IndieHardGroup {
  id: string;
  name: string;
  pic: string;
  dungeonGroups: IndieHardDungeonGroup[];
  activityStartTs?: string;
  activityEndTs?: string;
  activityName?: string;
  achieve?: IndieHardAchievement;
  isInActivity?: boolean;
}

export interface IndieHardDungeonGroup {
  normalDungeon: IndieHardDungeon;
  hardDungeon: IndieHardDungeon;
}

export interface IndieHardDungeon {
  id: string;
  name: string;
  isPass: boolean;
  bestRecord: IndieHardBestRecord | null;
  desc: string;
  feature: string;
  enemies: IndieHardEnemy[];
  recommendLevel: number;
}

export interface IndieHardBestRecord {
  chars: IndieHardBestRecordCharacter[];
  ts: string;
  passTs: string;
}

export interface IndieHardBestRecordCharacter {
  charId: string;
  name?: string;
  level: number;
  potentialLevel: number;
  avatarUrl: string;
  evolvePhase: number;
  property: KeyValue;
  rarity: KeyValue;
}

export interface IndieHardEnemy {
  id: string;
  name: string;
  desc: string;
  level: number;
  imageUrl: string;
  ability: string;
}

export interface IndieHardAchievement {
  achievementData: IndieHardAchievementData;
  level: number;
  isPlated: boolean;
  obtainTs: string;
}

export interface IndieHardAchievementData {
  id: string;
  name: string;
  initIcon: string;
  reforge2Icon: string;
  reforge3Icon: string;
  platedIcon: string;
  cateName: string;
  canCertify: boolean;
  cate: string;
  initLevel: number;
}

export interface BattlePassSystem {
  curLevel: number;
  maxLevel: number;
}

export interface DailyMission {
  dailyActivation: number;
  maxDailyActivation: number;
}

export interface WeeklyMission {
  score: number;
  total: number;
}

export interface PlayerConfig {
  charSwitch: boolean;
  charIds: string[];
}

export interface QuickAccess {
  name: string;
  icon: string;
  link: string;
}

export type CardDetailResponse = SkportResponse<{
  detail: CardDetail;
}>;

export type IndieHardResponse = SkportResponse<{
  indieHard: IndieHard;
}>;
