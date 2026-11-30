import { Member, ScoreEntry, Unit, UnitStanding } from '../types/scoring';

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatIsoDateBr(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

export function formatShortDateBr(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [, month, day] = isoDate.split('-');
  return `${day}/${month}`;
}

export function formatPoints(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatSignedPoints(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const formatted = formatPoints(Math.abs(value));
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `-${formatted}`;
  return '0';
}

export function computeStandings(
  units: Unit[],
  members: Member[],
  scoreEntries: ScoreEntry[],
  selectedDate: string,
): UnitStanding[] {
  const memberCountByUnit = new Map<string, number>();
  for (const m of members) {
    memberCountByUnit.set(m.unitId, (memberCountByUnit.get(m.unitId) || 0) + 1);
  }

  const accByUnit = new Map<
    string,
    {
      dayTrial: number;
      dayExtra: number;
      totalTrial: number;
      totalExtra: number;
    }
  >();

  for (const u of units) {
    accByUnit.set(u.id, { dayTrial: 0, dayExtra: 0, totalTrial: 0, totalExtra: 0 });
  }

  for (const entry of scoreEntries) {
    const bucket = accByUnit.get(entry.unitId);
    if (!bucket) continue;

    if (entry.entryType === 'trial') {
      bucket.totalTrial += entry.points;
      if (entry.date === selectedDate) {
        bucket.dayTrial += entry.points;
      }
    } else {
      bucket.totalExtra += entry.points;
      if (entry.date === selectedDate) {
        bucket.dayExtra += entry.points;
      }
    }
  }

  const standings: UnitStanding[] = units.map((unit) => {
    const bucket = accByUnit.get(unit.id) || {
      dayTrial: 0,
      dayExtra: 0,
      totalTrial: 0,
      totalExtra: 0,
    };
    const dayTotalPoints = bucket.dayTrial + bucket.dayExtra;
    const cumulativePoints = bucket.totalTrial + bucket.totalExtra;
    return {
      unit,
      memberCount: memberCountByUnit.get(unit.id) || 0,
      dayTrialPoints: bucket.dayTrial,
      dayExtraPoints: bucket.dayExtra,
      dayTotalPoints,
      totalTrialPoints: bucket.totalTrial,
      totalExtraPoints: bucket.totalExtra,
      cumulativePoints,
    };
  });

  standings.sort((a, b) => {
    if (b.cumulativePoints !== a.cumulativePoints) {
      return b.cumulativePoints - a.cumulativePoints;
    }
    if (b.dayTotalPoints !== a.dayTotalPoints) {
      return b.dayTotalPoints - a.dayTotalPoints;
    }
    return a.unit.name.localeCompare(b.unit.name, 'pt-BR');
  });

  return standings;
}
