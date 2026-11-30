import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ClipboardList,
  Download,
  Edit2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  createScoreEntry,
  deleteScoreEntry,
  saveBatchTrialScores,
  updateScoreEntry,
} from '../lib/scoringService';
import {
  formatIsoDateBr,
  formatPoints,
  formatSignedPoints,
} from '../lib/formatters';
import {
  FIELD_LIMITS,
  ScoreEntry,
  ScoreEntryType,
  Trial,
  Unit,
} from '../types/scoring';
import { ConfirmDialog } from './ConfirmDialog';

interface ScoringWorkspaceViewProps {
  uid: string;
  units: Unit[];
  trials: Trial[];
  scoreEntries: ScoreEntry[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  initialMode: 'trial' | 'extra';
  initialTrialId?: string;
  onGoToUnits: () => void;
  onGoToTrials: () => void;
}

const EXTRA_REASON_SUGGESTIONS = [
  'Pontualidade da unidade',
  'Organização exemplar',
  'Espírito de equipe e auxílio',
  'Uniforme completo',
  'Desafio relâmpago',
  'Ajuste disciplinar',
];

export function ScoringWorkspaceView({
  uid,
  units,
  trials,
  scoreEntries,
  selectedDate,
  onSelectDate,
  initialMode,
  initialTrialId,
  onGoToUnits,
  onGoToTrials,
}: ScoringWorkspaceViewProps) {
  const [mode, setMode] = useState<'trial' | 'extra'>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const activeTrials = useMemo(
    () => trials.filter((t) => t.status === 'active'),
    [trials],
  );

  const [selectedTrialId, setSelectedTrialId] = useState<string>(
    initialTrialId || activeTrials[0]?.id || trials[0]?.id || '',
  );

  useEffect(() => {
    if (initialTrialId) {
      setSelectedTrialId(initialTrialId);
    }
  }, [initialTrialId]);

  const effectiveTrialId = useMemo(() => {
    if (selectedTrialId && trials.some((t) => t.id === selectedTrialId)) {
      return selectedTrialId;
    }
    return activeTrials[0]?.id || trials[0]?.id || '';
  }, [selectedTrialId, trials, activeTrials]);

  const selectedTrial = useMemo(
    () => trials.find((t) => t.id === effectiveTrialId) || null,
    [trials, effectiveTrialId],
  );

  // Batch trial score inputs: unitId -> { points: string, note: string, existingEntryId?: string }
  const [batchDraft, setBatchDraft] = useState<
    Record<string, { points: string; note: string; existingEntryId?: string }>
  >({});
  const [savingBatch, setSavingBatch] = useState(false);
  const [batchFeedback, setBatchFeedback] = useState<string | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);

  // Sync batchDraft when selectedDate, effectiveTrialId, units, or scoreEntries change
  useEffect(() => {
    const next: Record<
      string,
      { points: string; note: string; existingEntryId?: string }
    > = {};
    for (const u of units) {
      const existing = scoreEntries.find(
        (e) =>
          e.entryType === 'trial' &&
          e.trialId === effectiveTrialId &&
          e.date === selectedDate &&
          e.unitId === u.id,
      );
      next[u.id] = {
        points: existing ? String(existing.points) : '',
        note: existing ? existing.note : '',
        existingEntryId: existing?.id,
      };
    }
    setBatchDraft(next);
    setBatchFeedback(null);
    setBatchError(null);
  }, [units, scoreEntries, effectiveTrialId, selectedDate]);

  // Extra Points form state
  const [extraUnitId, setExtraUnitId] = useState<string>(units[0]?.id || '');
  const [extraPoints, setExtraPoints] = useState<string>('25');
  const [extraNote, setExtraNote] = useState<string>('');
  const [savingExtra, setSavingExtra] = useState(false);
  const [extraFeedback, setExtraFeedback] = useState<string | null>(null);
  const [extraError, setExtraError] = useState<string | null>(null);

  const effectiveExtraUnitId = useMemo(() => {
    if (extraUnitId && units.some((u) => u.id === extraUnitId)) return extraUnitId;
    return units[0]?.id || '';
  }, [extraUnitId, units]);

  // History filters
  const [historyDateScope, setHistoryDateScope] = useState<'day' | 'all'>('day');
  const [historyUnitFilter, setHistoryUnitFilter] = useState<string>('all');
  const [historyTypeFilter, setHistoryTypeFilter] = useState<'all' | ScoreEntryType>(
    'all',
  );
  const [historySearch, setHistorySearch] = useState('');

  // Inline edit in history
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editPoints, setEditPoints] = useState<string>('');
  const [editNote, setEditNote] = useState<string>('');
  const [editDate, setEditDate] = useState<string>('');

  // Delete entry dialog
  const [entryToDelete, setEntryToDelete] = useState<ScoreEntry | null>(null);
  const [deletingEntry, setDeletingEntry] = useState(false);

  const unitMap = useMemo(() => {
    const map = new Map<string, Unit>();
    for (const u of units) map.set(u.id, u);
    return map;
  }, [units]);

  const trialMap = useMemo(() => {
    const map = new Map<string, Trial>();
    for (const t of trials) map.set(t.id, t);
    return map;
  }, [trials]);

  const extraTotalsByUnit = useMemo(() => {
    const map = new Map<string, { day: number; total: number }>();
    for (const u of units) map.set(u.id, { day: 0, total: 0 });
    for (const e of scoreEntries) {
      if (e.entryType !== 'extra') continue;
      const b = map.get(e.unitId);
      if (!b) continue;
      b.total += e.points;
      if (e.date === selectedDate) b.day += e.points;
    }
    return map;
  }, [units, scoreEntries, selectedDate]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return scoreEntries.filter((e) => {
      if (historyDateScope === 'day' && e.date !== selectedDate) return false;
      if (historyUnitFilter !== 'all' && e.unitId !== historyUnitFilter) return false;
      if (historyTypeFilter !== 'all' && e.entryType !== historyTypeFilter) {
        return false;
      }
      if (!q) return true;
      const uName = unitMap.get(e.unitId)?.name.toLowerCase() || '';
      const tName =
        e.entryType === 'trial'
          ? trialMap.get(e.trialId)?.name.toLowerCase() || ''
          : 'pontuação extra';
      return (
        uName.includes(q) ||
        tName.includes(q) ||
        e.note.toLowerCase().includes(q)
      );
    });
  }, [
    scoreEntries,
    historyDateScope,
    selectedDate,
    historyUnitFilter,
    historyTypeFilter,
    historySearch,
    unitMap,
    trialMap,
  ]);

  const handleSaveBatchTrial = async (e: React.FormEvent) => {
    e.preventDefault();
    setBatchError(null);
    setBatchFeedback(null);

    if (!effectiveTrialId) {
      setBatchError('Selecione ou cadastre uma prova antes de lançar pontos.');
      return;
    }

    const rowsToSave: Array<{
      unitId: string;
      points: number;
      note: string;
      existingEntryId?: string;
    }> = [];

    for (const u of units) {
      const draft = batchDraft[u.id];
      if (!draft) continue;
      const trimmedPoints = draft.points.trim();
      if (trimmedPoints === '' && !draft.existingEntryId) {
        continue; // untouched empty unit row
      }
      if (trimmedPoints === '' && draft.existingEntryId) {
        continue; // keep existing unless edited
      }
      const num = Number(trimmedPoints);
      if (!Number.isFinite(num)) {
        setBatchError(`Valor numérico inválido para ${u.name}.`);
        return;
      }
      rowsToSave.push({
        unitId: u.id,
        points: num,
        note: draft.note,
        existingEntryId: draft.existingEntryId,
      });
    }

    if (rowsToSave.length === 0) {
      setBatchError('Digite a pontuação de pelo menos uma unidade para salvar.');
      return;
    }

    setSavingBatch(true);
    try {
      await saveBatchTrialScores(uid, effectiveTrialId, selectedDate, rowsToSave);
      setBatchFeedback(
        `${rowsToSave.length} ${rowsToSave.length === 1 ? 'lançamento salvo' : 'lançamentos salvos'} para ${formatIsoDateBr(selectedDate)}.`,
      );
    } catch (err) {
      setBatchError(
        err instanceof Error ? err.message : 'Erro ao salvar pontuações.',
      );
    } finally {
      setSavingBatch(false);
    }
  };

  const handleSaveExtra = async (e: React.FormEvent) => {
    e.preventDefault();
    setExtraError(null);
    setExtraFeedback(null);

    if (!effectiveExtraUnitId) {
      setExtraError('Selecione uma unidade.');
      return;
    }
    const num = Number(extraPoints);
    if (!Number.isFinite(num) || num === 0) {
      setExtraError('Informe um valor diferente de zero para a pontuação extra.');
      return;
    }
    if (!extraNote.trim()) {
      setExtraError('Informe o motivo da pontuação extra.');
      return;
    }

    setSavingExtra(true);
    try {
      await createScoreEntry(uid, {
        unitId: effectiveExtraUnitId,
        entryType: 'extra',
        trialId: '',
        date: selectedDate,
        points: num,
        note: extraNote,
      });
      const unitName = unitMap.get(effectiveExtraUnitId)?.name || 'Unidade';
      setExtraFeedback(
        `${formatSignedPoints(num)} pts extras registrados para ${unitName} em ${formatIsoDateBr(selectedDate)}.`,
      );
      setExtraNote('');
    } catch (err) {
      setExtraError(
        err instanceof Error ? err.message : 'Erro ao registrar pontuação extra.',
      );
    } finally {
      setSavingExtra(false);
    }
  };

  const startEditEntry = (entry: ScoreEntry) => {
    setEditingEntryId(entry.id);
    setEditPoints(String(entry.points));
    setEditNote(entry.note);
    setEditDate(entry.date);
  };

  const saveEditEntry = async (entry: ScoreEntry) => {
    const num = Number(editPoints);
    if (!Number.isFinite(num)) return;
    if (entry.entryType === 'extra' && !editNote.trim()) return;
    await updateScoreEntry(entry.id, {
      unitId: entry.unitId,
      entryType: entry.entryType,
      trialId: entry.trialId,
      date: editDate || entry.date,
      points: num,
      note: editNote,
    });
    setEditingEntryId(null);
  };

  const handleConfirmDeleteEntry = async () => {
    if (!entryToDelete) return;
    setDeletingEntry(true);
    try {
      await deleteScoreEntry(entryToDelete.id);
      setEntryToDelete(null);
    } finally {
      setDeletingEntry(false);
    }
  };

  const handleExportCsv = () => {
    const header = ['Data', 'Unidade', 'Tipo', 'Prova/Origem', 'Pontos', 'Observação'];
    const lines = filteredHistory.map((e) => {
      const unitName = unitMap.get(e.unitId)?.name || '';
      const tipo = e.entryType === 'trial' ? 'Prova' : 'Pontuação Extra';
      const origem =
        e.entryType === 'trial'
          ? trialMap.get(e.trialId)?.name || 'Prova'
          : 'Bônus / Ajuste Extra';
      const safe = (s: string) => `"${s.replace(/"/g, '""')}"`;
      return [
        formatIsoDateBr(e.date),
        safe(unitName),
        safe(tipo),
        safe(origem),
        String(e.points),
        safe(e.note),
      ].join(';');
    });

    const csvContent = '\uFEFF' + [header.join(';'), ...lines].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `pontuacoes_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (units.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4 max-w-xl mx-auto my-8">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Cadastre unidades antes de lançar pontuações
        </h2>
        <p className="text-sm text-slate-600">
          Para atribuir pontos de provas ou pontuação extra por dia, crie primeiro as unidades participantes.
        </p>
        <button
          type="button"
          onClick={onGoToUnits}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Ir para Unidades
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Date Selector + Mode Segmented Switch */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Lançar Pontuação
          </h2>
          <p className="text-sm text-slate-600">
            Registre notas por prova ou adicione pontuação extra para o dia selecionado
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700">
            <Calendar className="w-4 h-4 text-slate-500" />
            <span className="font-medium">Dia:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && onSelectDate(e.target.value)}
              className="font-mono tabular-nums text-slate-900 bg-transparent focus:outline-none"
            />
          </label>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('trial')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'trial'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              Por Prova
            </button>
            <button
              type="button"
              onClick={() => setMode('extra')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'extra'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Pontuação Extra
            </button>
          </div>
        </div>
      </div>

      {/* Mode 1: Batch Scoring by Trial */}
      {mode === 'trial' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {trials.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <ClipboardList className="w-9 h-9 text-slate-300 mx-auto" />
              <h3 className="font-display text-base font-semibold text-slate-900">
                Nenhuma prova cadastrada
              </h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Cadastre pelo menos uma prova para lançar pontuações por prova, ou alterne para a aba Pontuação Extra.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onGoToTrials}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Cadastrar Prova
                </button>
                <button
                  type="button"
                  onClick={() => setMode('extra')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Ir para Pontuação Extra
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveBatchTrial}>
              <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-end justify-between gap-4 bg-slate-50/50">
                <div className="flex-1 max-w-md">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Selecione a Prova para pontuar em {formatIsoDateBr(selectedDate)}
                  </label>
                  <select
                    value={effectiveTrialId}
                    onChange={(e) => setSelectedTrialId(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                  >
                    {trials.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} (máx. {formatPoints(t.maxPoints)} pts)
                        {t.status === 'archived' ? ' — Arquivada' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedTrial && (
                  <div className="text-xs text-slate-600 space-y-0.5">
                    <div>
                      Referência:{' '}
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {formatPoints(selectedTrial.maxPoints)} pts
                      </span>
                      {selectedTrial.category ? ` · ${selectedTrial.category}` : ''}
                    </div>
                    {selectedTrial.description && (
                      <p className="text-slate-500 max-w-md truncate">
                        {selectedTrial.description}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {batchError && (
                <div className="mx-5 mt-4 p-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
                  {batchError}
                </div>
              )}
              {batchFeedback && (
                <div className="mx-5 mt-4 p-3 text-sm text-teal-900 bg-teal-50 border border-teal-200 rounded-lg flex items-center gap-2">
                  <Check className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>{batchFeedback}</span>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-5 min-w-[200px]">Unidade</th>
                      <th className="py-3 px-4 w-44">Pontuação</th>
                      <th className="py-3 px-4 min-w-[240px]">Observação (opcional)</th>
                      <th className="py-3 px-5 text-right w-36">Atalho</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {units.map((unit) => {
                      const draft = batchDraft[unit.id] || {
                        points: '',
                        note: '',
                      };
                      return (
                        <tr key={unit.id} className="hover:bg-slate-50/60">
                          <td className="py-3 px-5">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="w-3 h-3 rounded-xs shrink-0"
                                style={{ backgroundColor: unit.color }}
                                aria-hidden="true"
                              />
                              <div>
                                <div className="font-semibold text-slate-900">
                                  {unit.name}
                                </div>
                                {draft.existingEntryId && (
                                  <div className="text-[11px] text-teal-700">
                                    Já lançada neste dia
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="number"
                              step="any"
                              min={FIELD_LIMITS.pointsMin}
                              max={FIELD_LIMITS.pointsMax}
                              value={draft.points}
                              onChange={(e) =>
                                setBatchDraft((prev) => ({
                                  ...prev,
                                  [unit.id]: {
                                    ...draft,
                                    points: e.target.value,
                                  },
                                }))
                              }
                              placeholder="0"
                              className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="text"
                              maxLength={FIELD_LIMITS.scoreNoteMax}
                              value={draft.note}
                              onChange={(e) =>
                                setBatchDraft((prev) => ({
                                  ...prev,
                                  [unit.id]: {
                                    ...draft,
                                    note: e.target.value,
                                  },
                                }))
                              }
                              placeholder="Comentário sobre o desempenho..."
                              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                            />
                          </td>
                          <td className="py-3 px-5 text-right">
                            {selectedTrial && (
                              <button
                                type="button"
                                onClick={() =>
                                  setBatchDraft((prev) => ({
                                    ...prev,
                                    [unit.id]: {
                                      ...draft,
                                      points: String(selectedTrial.maxPoints),
                                    },
                                  }))
                                }
                                className="px-2.5 py-1.5 text-xs font-mono tabular-nums font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                              >
                                Máx ({formatPoints(selectedTrial.maxPoints)})
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="p-4 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between gap-4">
                <p className="text-xs text-slate-500">
                  Campos em branco não alteram lançamentos inexistentes.
                </p>
                <button
                  type="submit"
                  disabled={savingBatch}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  {savingBatch ? 'Salvando...' : 'Salvar Pontuações da Prova'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Mode 2: Dedicated Extra Points Space */}
      {mode === 'extra' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveExtra}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3">
              <Sparkles className="w-4 h-4 text-teal-700" />
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Registrar Pontuação Extra
                </h3>
                <p className="text-xs text-slate-500">
                  Bônus por mérito, tarefas especiais ou ajustes de pontuação em{' '}
                  {formatIsoDateBr(selectedDate)}
                </p>
              </div>
            </div>

            {extraError && (
              <div className="p-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
                {extraError}
              </div>
            )}
            {extraFeedback && (
              <div className="p-3 text-sm text-teal-900 bg-teal-50 border border-teal-200 rounded-lg flex items-center gap-2">
                <Check className="w-4 h-4 text-teal-700 shrink-0" />
                <span>{extraFeedback}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Unidade *
                </label>
                <select
                  value={effectiveExtraUnitId}
                  onChange={(e) => setExtraUnitId(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Pontos Extras (ou ajuste negativo) *
                </label>
                <input
                  type="number"
                  step="any"
                  min={FIELD_LIMITS.pointsMin}
                  max={FIELD_LIMITS.pointsMax}
                  required
                  value={extraPoints}
                  onChange={(e) => setExtraPoints(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                />
              </div>
            </div>

            {/* Quick Point Buttons */}
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-600">
                Valores rápidos:
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {[10, 25, 50, 100, -10, -25].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setExtraPoints(String(val))}
                    className={`px-3 py-1.5 text-xs font-mono tabular-nums font-medium rounded-lg border transition-colors cursor-pointer ${
                      Number(extraPoints) === val
                        ? 'bg-slate-900 text-white border-slate-900'
                        : val > 0
                          ? 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100'
                          : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                    }`}
                  >
                    {val > 0 ? `+${val}` : val} pts
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                Motivo / Justificativa *
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.scoreNoteMax}
                value={extraNote}
                onChange={(e) => setExtraNote(e.target.value)}
                placeholder="Descreva o motivo desta pontuação extra..."
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {EXTRA_REASON_SUGGESTIONS.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setExtraNote(reason)}
                    className="px-2.5 py-1 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                  >
                    {reason}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingExtra}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {savingExtra ? 'Registrando...' : 'Registrar Pontuação Extra'}
              </button>
            </div>
          </form>

          {/* Extra Points Summary per Unit */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Saldo de Pontos Extras
              </h3>
              <p className="text-xs text-slate-500">
                Extras em {formatIsoDateBr(selectedDate)} e acumulado por unidade
              </p>
            </div>

            <div className="divide-y divide-slate-200">
              {units.map((u) => {
                const totals = extraTotalsByUnit.get(u.id) || { day: 0, total: 0 };
                return (
                  <div
                    key={u.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-xs shrink-0"
                        style={{ backgroundColor: u.color }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium text-slate-900 truncate">
                        {u.name}
                      </span>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <div className="text-sm font-semibold text-slate-900">
                        {formatSignedPoints(totals.total)} pts
                      </div>
                      <div className="text-xs text-slate-500">
                        Dia: {formatSignedPoints(totals.day)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* History / Ledger Section */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Registro de Lançamentos
            </h3>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              {filteredHistory.length}{' '}
              {filteredHistory.length === 1 ? 'registro encontrado' : 'registros encontrados'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Day vs All Days */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setHistoryDateScope('day')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  historyDateScope === 'day'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Dia {formatIsoDateBr(selectedDate)}
              </button>
              <button
                type="button"
                onClick={() => setHistoryDateScope('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  historyDateScope === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Todos os Dias
              </button>
            </div>

            <select
              value={historyUnitFilter}
              onChange={(e) => setHistoryUnitFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
            >
              <option value="all">Todas as Unidades</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>

            <select
              value={historyTypeFilter}
              onChange={(e) =>
                setHistoryTypeFilter(e.target.value as 'all' | ScoreEntryType)
              }
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
            >
              <option value="all">Provas e Extras</option>
              <option value="trial">Somente Provas</option>
              <option value="extra">Somente Extras</option>
            </select>

            <div className="relative w-48">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Buscar..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
              />
            </div>

            {filteredHistory.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar CSV
              </button>
            )}
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Nenhum lançamento encontrado para os filtros selecionados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4 w-28">Data</th>
                  <th className="py-2.5 px-4">Unidade</th>
                  <th className="py-2.5 px-4">Origem</th>
                  <th className="py-2.5 px-4">Observação / Motivo</th>
                  <th className="py-2.5 px-4 text-right w-28">Pontos</th>
                  <th className="py-2.5 px-4 text-right w-24">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredHistory.map((entry) => {
                  const unit = unitMap.get(entry.unitId);
                  const trial =
                    entry.entryType === 'trial' ? trialMap.get(entry.trialId) : null;
                  const isEditing = editingEntryId === entry.id;

                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600">
                        {isEditing ? (
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="px-2 py-1 text-xs border border-slate-300 rounded"
                          />
                        ) : (
                          formatIsoDateBr(entry.date)
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          {unit && (
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: unit.color }}
                              aria-hidden="true"
                            />
                          )}
                          <span className="font-medium text-slate-900">
                            {unit ? unit.name : 'Unidade removida'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {entry.entryType === 'trial' ? (
                          <span>
                            Prova ·{' '}
                            <span className="font-medium text-slate-900">
                              {trial ? trial.name : 'Prova removida'}
                            </span>
                          </span>
                        ) : (
                          <span className="text-teal-800 font-medium">
                            Pontuação Extra
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-xs">
                        {isEditing ? (
                          <input
                            type="text"
                            maxLength={FIELD_LIMITS.scoreNoteMax}
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            className="w-full px-2.5 py-1 text-sm border border-slate-300 rounded"
                          />
                        ) : (
                          <span className="line-clamp-2">{entry.note || '—'}</span>
                        )}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                          entry.entryType === 'extra'
                            ? entry.points >= 0
                              ? 'text-teal-700'
                              : 'text-rose-700'
                            : 'text-slate-900'
                        }`}
                      >
                        {isEditing ? (
                          <input
                            type="number"
                            step="any"
                            value={editPoints}
                            onChange={(e) => setEditPoints(e.target.value)}
                            className="w-24 px-2 py-1 text-right text-sm border border-slate-300 rounded"
                          />
                        ) : entry.entryType === 'extra' ? (
                          formatSignedPoints(entry.points)
                        ) : (
                          formatPoints(entry.points)
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => saveEditEntry(entry)}
                              aria-label="Salvar lançamento"
                              className="p-1.5 text-teal-700 hover:bg-teal-50 rounded-lg cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingEntryId(null)}
                              aria-label="Cancelar"
                              className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEditEntry(entry)}
                              aria-label="Editar lançamento"
                              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEntryToDelete(entry)}
                              aria-label="Excluir lançamento"
                              className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(entryToDelete)}
        title="Excluir lançamento de pontuação?"
        description="Os pontos deste lançamento serão removidos imediatamente do placar do dia e do total acumulado."
        confirmLabel="Excluir Lançamento"
        loading={deletingEntry}
        onConfirm={handleConfirmDeleteEntry}
        onCancel={() => setEntryToDelete(null)}
      />
    </div>
  );
}
