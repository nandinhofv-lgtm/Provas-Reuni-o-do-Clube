export type ScoreEntryType = 'trial' | 'extra';
export type TrialStatus = 'active' | 'archived';

export interface Unit {
  id: string;
  ownerId: string;
  name: string;
  color: string;
  leader: string;
  motto: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Member {
  id: string;
  ownerId: string;
  unitId: string;
  name: string;
  role: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Trial {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  maxPoints: number;
  description: string;
  status: TrialStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ScoreEntry {
  id: string;
  ownerId: string;
  unitId: string;
  entryType: ScoreEntryType;
  trialId: string;
  date: string; // YYYY-MM-DD
  points: number;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UnitStanding {
  unit: Unit;
  memberCount: number;
  dayTrialPoints: number;
  dayExtraPoints: number;
  dayTotalPoints: number;
  totalTrialPoints: number;
  totalExtraPoints: number;
  cumulativePoints: number;
}

export const FIELD_LIMITS = {
  unitNameMax: 80,
  unitLeaderMax: 80,
  unitMottoMax: 160,
  memberNameMax: 100,
  memberRoleMax: 60,
  trialNameMax: 100,
  trialCategoryMax: 60,
  trialDescMax: 300,
  scoreNoteMax: 240,
  pointsMin: -100000,
  pointsMax: 100000,
} as const;

export const UNIT_COLOR_PALETTE = [
  '#0F766E', // Teal
  '#1D4ED8', // Cobalt
  '#B45309', // Amber
  '#BE123C', // Crimson
  '#4338CA', // Indigo
  '#15803D', // Forest
  '#7C2D12', // Terracotta
  '#334155', // Slate
] as const;

export const COLOR_HEX_REGEX = /^#[0-9a-fA-F]{6}$/;
export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
