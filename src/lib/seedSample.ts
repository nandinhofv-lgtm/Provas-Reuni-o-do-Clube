import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getTodayIsoDate } from './formatters';

function getPreviousIsoDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export async function seedInitialSampleData(uid: string): Promise<void> {
  const today = getTodayIsoDate();
  const yesterday = getPreviousIsoDate(1);

  const unit1Ref = doc(collection(db, 'units'));
  const unit2Ref = doc(collection(db, 'units'));
  const unit3Ref = doc(collection(db, 'units'));

  const trial1Ref = doc(collection(db, 'trials'));
  const trial2Ref = doc(collection(db, 'trials'));
  const trial3Ref = doc(collection(db, 'trials'));

  const batch = writeBatch(db);

  // Units
  batch.set(unit1Ref, {
    ownerId: uid,
    name: 'Unidade Águia',
    color: '#0F766E',
    leader: 'Marcos Oliveira',
    motto: 'Visão firme e trabalho em equipe',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(unit2Ref, {
    ownerId: uid,
    name: 'Unidade Falcão',
    color: '#1D4ED8',
    leader: 'Camila Santos',
    motto: 'Agilidade e disciplina em cada prova',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(unit3Ref, {
    ownerId: uid,
    name: 'Unidade Leão',
    color: '#B45309',
    leader: 'Rafael Costa',
    motto: 'Coragem e constância do início ao fim',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Members
  const sampleMembers = [
    { unitId: unit1Ref.id, name: 'Lucas Ferreira', role: 'Capitão' },
    { unitId: unit1Ref.id, name: 'Beatriz Almeida', role: 'Secretária' },
    { unitId: unit2Ref.id, name: 'Gabriel Souza', role: 'Capitão' },
    { unitId: unit2Ref.id, name: 'Mariana Lima', role: 'Tesoureira' },
    { unitId: unit3Ref.id, name: 'Pedro Henrique', role: 'Capitão' },
    { unitId: unit3Ref.id, name: 'Ana Clara Rocha', role: 'Integrante' },
  ];
  for (const m of sampleMembers) {
    const mRef = doc(collection(db, 'members'));
    batch.set(mRef, {
      ownerId: uid,
      unitId: m.unitId,
      name: m.name,
      role: m.role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Trials
  batch.set(trial1Ref, {
    ownerId: uid,
    name: 'Inspeção Matinal',
    category: 'Disciplina',
    maxPoints: 100,
    description: 'Pontualidade, uniforme completo e organização da área da unidade.',
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(trial2Ref, {
    ownerId: uid,
    name: 'Circuito de Nós e Amarras',
    category: 'Habilidades',
    maxPoints: 150,
    description: 'Execução correta e tempo de conclusão em equipe.',
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(trial3Ref, {
    ownerId: uid,
    name: 'Desafio de Conhecimentos',
    category: 'Conhecimento',
    maxPoints: 100,
    description: 'Perguntas gerais respondidas pela unidade em rodadas cronometradas.',
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Score entries across 2 days (trials + extras)
  const sampleEntries = [
    {
      unitId: unit1Ref.id,
      entryType: 'trial',
      trialId: trial1Ref.id,
      date: yesterday,
      points: 95,
      note: 'Uniforme completo e pontualidade',
    },
    {
      unitId: unit2Ref.id,
      entryType: 'trial',
      trialId: trial1Ref.id,
      date: yesterday,
      points: 90,
      note: 'Boa apresentação geral',
    },
    {
      unitId: unit3Ref.id,
      entryType: 'trial',
      trialId: trial1Ref.id,
      date: yesterday,
      points: 85,
      note: 'Pequeno atraso na formação',
    },
    {
      unitId: unit2Ref.id,
      entryType: 'extra',
      trialId: '',
      date: yesterday,
      points: 25,
      note: 'Bônus por organização exemplar após a atividade',
    },
    {
      unitId: unit1Ref.id,
      entryType: 'trial',
      trialId: trial2Ref.id,
      date: today,
      points: 140,
      note: 'Concluiu todos os nós sem falhas',
    },
    {
      unitId: unit2Ref.id,
      entryType: 'trial',
      trialId: trial2Ref.id,
      date: today,
      points: 145,
      note: 'Melhor tempo do dia no circuito',
    },
    {
      unitId: unit3Ref.id,
      entryType: 'trial',
      trialId: trial2Ref.id,
      date: today,
      points: 130,
      note: 'Excelente cooperação dos membros',
    },
    {
      unitId: unit1Ref.id,
      entryType: 'extra',
      trialId: '',
      date: today,
      points: 30,
      note: 'Pontuação extra por espírito de equipe e auxílio a outra unidade',
    },
  ];

  for (const entry of sampleEntries) {
    const sRef = doc(collection(db, 'scoreEntries'));
    batch.set(sRef, {
      ownerId: uid,
      unitId: entry.unitId,
      entryType: entry.entryType,
      trialId: entry.trialId,
      date: entry.date,
      points: entry.points,
      note: entry.note,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedSample');
  }
}
