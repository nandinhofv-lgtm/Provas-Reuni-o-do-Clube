import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  COLOR_HEX_REGEX,
  DATE_REGEX,
  FIELD_LIMITS,
  Member,
  ScoreEntry,
  ScoreEntryType,
  Trial,
  TrialStatus,
  Unit,
} from '../types/scoring';

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function clampPoints(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * 100) / 100;
  return Math.min(FIELD_LIMITS.pointsMax, Math.max(FIELD_LIMITS.pointsMin, rounded));
}

export function subscribeUnits(
  uid: string,
  onData: (units: Unit[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'units';
  const q = query(collection(db, path), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Unit[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Unit, 'id'>),
      }));
      items.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeMembers(
  uid: string,
  onData: (members: Member[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'members';
  const q = query(collection(db, path), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Member[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Member, 'id'>),
      }));
      items.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeTrials(
  uid: string,
  onData: (trials: Trial[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'trials';
  const q = query(collection(db, path), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Trial[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Trial, 'id'>),
      }));
      items.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeScoreEntries(
  uid: string,
  onData: (entries: ScoreEntry[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'scoreEntries';
  const q = query(collection(db, path), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ScoreEntry[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ScoreEntry, 'id'>),
      }));
      items.sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return b.id.localeCompare(a.id);
      });
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function createUnit(
  uid: string,
  input: { name: string; color: string; leader: string; motto: string },
): Promise<string> {
  const name = clampString(input.name, FIELD_LIMITS.unitNameMax);
  if (!name) throw new Error('Nome da unidade é obrigatório.');
  const color = COLOR_HEX_REGEX.test(input.color) ? input.color : '#0F766E';
  const leader = clampString(input.leader, FIELD_LIMITS.unitLeaderMax);
  const motto = clampString(input.motto, FIELD_LIMITS.unitMottoMax);

  const ref = doc(collection(db, 'units'));
  try {
    await setDoc(ref, {
      ownerId: uid,
      name,
      color,
      leader,
      motto,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `units/${ref.id}`);
  }
}

export async function updateUnit(
  unitId: string,
  input: { name: string; color: string; leader: string; motto: string },
): Promise<void> {
  const name = clampString(input.name, FIELD_LIMITS.unitNameMax);
  if (!name) throw new Error('Nome da unidade é obrigatório.');
  const color = COLOR_HEX_REGEX.test(input.color) ? input.color : '#0F766E';
  const leader = clampString(input.leader, FIELD_LIMITS.unitLeaderMax);
  const motto = clampString(input.motto, FIELD_LIMITS.unitMottoMax);

  const path = `units/${unitId}`;
  try {
    await updateDoc(doc(db, 'units', unitId), {
      name,
      color,
      leader,
      motto,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUnitCascade(
  unitId: string,
  members: Member[],
  scoreEntries: ScoreEntry[],
): Promise<void> {
  const unitMembers = members.filter((m) => m.unitId === unitId);
  const unitScores = scoreEntries.filter((s) => s.unitId === unitId);

  try {
    const refsToDelete = [
      ...unitMembers.map((m) => doc(db, 'members', m.id)),
      ...unitScores.map((s) => doc(db, 'scoreEntries', s.id)),
      doc(db, 'units', unitId),
    ];

    for (let i = 0; i < refsToDelete.length; i += 400) {
      const chunk = refsToDelete.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const ref of chunk) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `units/${unitId}`);
  }
}

export async function createMember(
  uid: string,
  input: { unitId: string; name: string; role: string },
): Promise<string> {
  const name = clampString(input.name, FIELD_LIMITS.memberNameMax);
  if (!name) throw new Error('Nome do membro é obrigatório.');
  if (!input.unitId) throw new Error('Selecione uma unidade.');
  const role = clampString(input.role, FIELD_LIMITS.memberRoleMax);

  const ref = doc(collection(db, 'members'));
  try {
    await setDoc(ref, {
      ownerId: uid,
      unitId: input.unitId,
      name,
      role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `members/${ref.id}`);
  }
}

export async function updateMember(
  memberId: string,
  input: { unitId: string; name: string; role: string },
): Promise<void> {
  const name = clampString(input.name, FIELD_LIMITS.memberNameMax);
  if (!name) throw new Error('Nome do membro é obrigatório.');
  const role = clampString(input.role, FIELD_LIMITS.memberRoleMax);

  const path = `members/${memberId}`;
  try {
    await updateDoc(doc(db, 'members', memberId), {
      unitId: input.unitId,
      name,
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMember(memberId: string): Promise<void> {
  const path = `members/${memberId}`;
  try {
    await deleteDoc(doc(db, 'members', memberId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createTrial(
  uid: string,
  input: {
    name: string;
    category: string;
    maxPoints: number;
    description: string;
    status?: TrialStatus;
  },
): Promise<string> {
  const name = clampString(input.name, FIELD_LIMITS.trialNameMax);
  if (!name) throw new Error('Nome da prova é obrigatório.');
  const category = clampString(input.category, FIELD_LIMITS.trialCategoryMax);
  const maxPoints = Math.max(0, clampPoints(input.maxPoints));
  const description = clampString(input.description, FIELD_LIMITS.trialDescMax);
  const status: TrialStatus = input.status || 'active';

  const ref = doc(collection(db, 'trials'));
  try {
    await setDoc(ref, {
      ownerId: uid,
      name,
      category,
      maxPoints,
      description,
      status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `trials/${ref.id}`);
  }
}

export async function updateTrial(
  trialId: string,
  input: {
    name: string;
    category: string;
    maxPoints: number;
    description: string;
    status: TrialStatus;
  },
): Promise<void> {
  const name = clampString(input.name, FIELD_LIMITS.trialNameMax);
  if (!name) throw new Error('Nome da prova é obrigatório.');
  const category = clampString(input.category, FIELD_LIMITS.trialCategoryMax);
  const maxPoints = Math.max(0, clampPoints(input.maxPoints));
  const description = clampString(input.description, FIELD_LIMITS.trialDescMax);

  const path = `trials/${trialId}`;
  try {
    await updateDoc(doc(db, 'trials', trialId), {
      name,
      category,
      maxPoints,
      description,
      status: input.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTrialCascade(
  trialId: string,
  scoreEntries: ScoreEntry[],
): Promise<void> {
  const relatedScores = scoreEntries.filter(
    (s) => s.entryType === 'trial' && s.trialId === trialId,
  );
  try {
    const refs = [
      ...relatedScores.map((s) => doc(db, 'scoreEntries', s.id)),
      doc(db, 'trials', trialId),
    ];
    for (let i = 0; i < refs.length; i += 400) {
      const chunk = refs.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const ref of chunk) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `trials/${trialId}`);
  }
}

export async function createScoreEntry(
  uid: string,
  input: {
    unitId: string;
    entryType: ScoreEntryType;
    trialId: string;
    date: string;
    points: number;
    note: string;
  },
): Promise<string> {
  if (!input.unitId) throw new Error('Selecione uma unidade.');
  if (!DATE_REGEX.test(input.date)) throw new Error('Data inválida.');
  const points = clampPoints(input.points);
  const note = clampString(input.note, FIELD_LIMITS.scoreNoteMax);
  const trialId = input.entryType === 'trial' ? input.trialId : '';

  if (input.entryType === 'trial' && !trialId) {
    throw new Error('Selecione uma prova.');
  }
  if (input.entryType === 'extra' && !note) {
    throw new Error('Informe o motivo da pontuação extra.');
  }

  const ref = doc(collection(db, 'scoreEntries'));
  try {
    await setDoc(ref, {
      ownerId: uid,
      unitId: input.unitId,
      entryType: input.entryType,
      trialId,
      date: input.date,
      points,
      note,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `scoreEntries/${ref.id}`);
  }
}

export async function saveBatchTrialScores(
  uid: string,
  trialId: string,
  date: string,
  rows: Array<{
    unitId: string;
    points: number;
    note: string;
    existingEntryId?: string;
  }>,
): Promise<void> {
  if (!trialId) throw new Error('Selecione uma prova.');
  if (!DATE_REGEX.test(date)) throw new Error('Data inválida.');
  if (rows.length === 0) return;

  try {
    for (let i = 0; i < rows.length; i += 400) {
      const chunk = rows.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const row of chunk) {
        const points = clampPoints(row.points);
        const note = clampString(row.note, FIELD_LIMITS.scoreNoteMax);
        if (row.existingEntryId) {
          batch.update(doc(db, 'scoreEntries', row.existingEntryId), {
            unitId: row.unitId,
            entryType: 'trial',
            trialId,
            date,
            points,
            note,
            updatedAt: serverTimestamp(),
          });
        } else {
          const ref = doc(collection(db, 'scoreEntries'));
          batch.set(ref, {
            ownerId: uid,
            unitId: row.unitId,
            entryType: 'trial',
            trialId,
            date,
            points,
            note,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'scoreEntries');
  }
}

export async function updateScoreEntry(
  entryId: string,
  input: {
    unitId: string;
    entryType: ScoreEntryType;
    trialId: string;
    date: string;
    points: number;
    note: string;
  },
): Promise<void> {
  if (!DATE_REGEX.test(input.date)) throw new Error('Data inválida.');
  const points = clampPoints(input.points);
  const note = clampString(input.note, FIELD_LIMITS.scoreNoteMax);
  const trialId = input.entryType === 'trial' ? input.trialId : '';

  if (input.entryType === 'extra' && !note) {
    throw new Error('Informe o motivo da pontuação extra.');
  }

  const path = `scoreEntries/${entryId}`;
  try {
    await updateDoc(doc(db, 'scoreEntries', entryId), {
      unitId: input.unitId,
      entryType: input.entryType,
      trialId,
      date: input.date,
      points,
      note,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteScoreEntry(entryId: string): Promise<void> {
  const path = `scoreEntries/${entryId}`;
  try {
    await deleteDoc(doc(db, 'scoreEntries', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
