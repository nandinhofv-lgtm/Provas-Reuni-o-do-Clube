import React, { useMemo, useState } from 'react';
import {
  Archive,
  ClipboardList,
  Edit2,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
  ArrowRight,
} from 'lucide-react';
import {
  createTrial,
  deleteTrialCascade,
  updateTrial,
} from '../lib/scoringService';
import { formatPoints } from '../lib/formatters';
import {
  FIELD_LIMITS,
  ScoreEntry,
  Trial,
  TrialStatus,
} from '../types/scoring';
import { ConfirmDialog } from './ConfirmDialog';

interface TrialsViewProps {
  uid: string;
  trials: Trial[];
  scoreEntries: ScoreEntry[];
  onLaunchTrialScoring: (trialId: string) => void;
}

export function TrialsView({
  uid,
  trials,
  scoreEntries,
  onLaunchTrialScoring,
}: TrialsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | TrialStatus>('active');
  const [searchQuery, setSearchQuery] = useState('');

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editingTrial, setEditingTrial] = useState<Trial | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [maxPoints, setMaxPoints] = useState('100');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TrialStatus>('active');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete state
  const [trialToDelete, setTrialToDelete] = useState<Trial | null>(null);
  const [deleting, setDeleting] = useState(false);

  const trialStatsMap = useMemo(() => {
    const map = new Map<string, { entriesCount: number; totalPoints: number }>();
    for (const t of trials) map.set(t.id, { entriesCount: 0, totalPoints: 0 });
    for (const e of scoreEntries) {
      if (e.entryType !== 'trial') continue;
      const stat = map.get(e.trialId);
      if (stat) {
        stat.entriesCount += 1;
        stat.totalPoints += e.points;
      }
    }
    return map;
  }, [trials, scoreEntries]);

  const filteredTrials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return trials.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [trials, statusFilter, searchQuery]);

  const openCreateForm = () => {
    setEditingTrial(null);
    setName('');
    setCategory('');
    setMaxPoints('100');
    setDescription('');
    setStatus('active');
    setFormError(null);
    setShowForm(true);
  };

  const openEditForm = (trial: Trial) => {
    setEditingTrial(trial);
    setName(trial.name);
    setCategory(trial.category);
    setMaxPoints(String(trial.maxPoints));
    setDescription(trial.description);
    setStatus(trial.status);
    setFormError(null);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) {
      setFormError('Informe o nome da prova.');
      return;
    }
    const parsedMax = Number(maxPoints);
    if (!Number.isFinite(parsedMax) || parsedMax < 0) {
      setFormError('Informe uma pontuação máxima válida.');
      return;
    }

    setSaving(true);
    try {
      if (editingTrial) {
        await updateTrial(editingTrial.id, {
          name,
          category,
          maxPoints: parsedMax,
          description,
          status,
        });
      } else {
        await createTrial(uid, {
          name,
          category,
          maxPoints: parsedMax,
          description,
          status,
        });
      }
      setShowForm(false);
      setEditingTrial(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar prova.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleArchive = async (trial: Trial) => {
    const nextStatus: TrialStatus = trial.status === 'active' ? 'archived' : 'active';
    await updateTrial(trial.id, {
      name: trial.name,
      category: trial.category,
      maxPoints: trial.maxPoints,
      description: trial.description,
      status: nextStatus,
    });
  };

  const handleConfirmDelete = async () => {
    if (!trialToDelete) return;
    setDeleting(true);
    try {
      await deleteTrialCascade(trialToDelete.id, scoreEntries);
      setTrialToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Provas e Desafios
          </h2>
          <p className="text-sm text-slate-600">
            Cadastre as provas da competição, defina pontuações de referência e acesse os lançamentos
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nova Prova
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {editingTrial ? `Editar ${editingTrial.name}` : 'Cadastrar Nova Prova'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              aria-label="Fechar formulário"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <div className="p-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Nome da Prova *
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.trialNameMax}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Ordem Unida"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Categoria
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.trialCategoryMax}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Ex: Disciplina"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Pontuação Máx.
              </label>
              <input
                type="number"
                min={0}
                max={FIELD_LIMITS.pointsMax}
                step="any"
                required
                value={maxPoints}
                onChange={(e) => setMaxPoints(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TrialStatus)}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              >
                <option value="active">Ativa</option>
                <option value="archived">Arquivada</option>
              </select>
            </div>

            <div className="md:col-span-12">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Critérios / Descrição
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.trialDescMax}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Critérios de avaliação ou regras da prova (opcional)"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving
                ? 'Salvando...'
                : editingTrial
                  ? 'Salvar Alterações'
                  : 'Cadastrar Prova'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {(
            [
              { id: 'active', label: 'Ativas' },
              { id: 'archived', label: 'Arquivadas' },
              { id: 'all', label: 'Todas' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar prova ou categoria..."
            className="w-full pl-9 pr-3 py-1.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
          />
        </div>
      </div>

      {/* Trials List */}
      {filteredTrials.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <ClipboardList className="w-9 h-9 text-slate-300 mx-auto" />
          <div className="space-y-1">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {trials.length === 0
                ? 'Nenhuma prova cadastrada ainda'
                : 'Nenhuma prova encontrada'}
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {trials.length === 0
                ? 'Cadastre as provas ou atividades que serão pontuadas ao longo dos dias.'
                : 'Tente alterar o filtro ou termo de busca.'}
            </p>
          </div>
          {trials.length === 0 && (
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Cadastrar Primeira Prova
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {filteredTrials.map((trial) => {
            const stat = trialStatsMap.get(trial.id) || {
              entriesCount: 0,
              totalPoints: 0,
            };
            return (
              <div
                key={trial.id}
                className="p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 hover:bg-slate-50/60 transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      {trial.name}
                    </h3>
                    <span className="text-xs text-slate-500">
                      {trial.category ? `${trial.category} · ` : ''}
                      <span className="font-mono tabular-nums">
                        até {formatPoints(trial.maxPoints)} pts
                      </span>
                      {' · '}
                      <span
                        className={
                          trial.status === 'active'
                            ? 'text-teal-700 font-medium'
                            : 'text-slate-500'
                        }
                      >
                        {trial.status === 'active' ? 'Ativa' : 'Arquivada'}
                      </span>
                    </span>
                  </div>
                  {trial.description && (
                    <p className="text-sm text-slate-600 max-w-2xl">
                      {trial.description}
                    </p>
                  )}
                  <p className="text-xs text-slate-500 font-mono tabular-nums pt-0.5">
                    {stat.entriesCount}{' '}
                    {stat.entriesCount === 1 ? 'lançamento' : 'lançamentos'} ·{' '}
                    {formatPoints(stat.totalPoints)} pts distribuídos
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {trial.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => onLaunchTrialScoring(trial.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Lançar Notas</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditForm(trial)}
                    aria-label={`Editar ${trial.name}`}
                    className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleArchive(trial)}
                    aria-label={
                      trial.status === 'active'
                        ? `Arquivar ${trial.name}`
                        : `Reativar ${trial.name}`
                    }
                    title={
                      trial.status === 'active' ? 'Arquivar prova' : 'Reativar prova'
                    }
                    className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                  >
                    {trial.status === 'active' ? (
                      <Archive className="w-4 h-4" />
                    ) : (
                      <RotateCcw className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrialToDelete(trial)}
                    aria-label={`Excluir ${trial.name}`}
                    className="p-2 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(trialToDelete)}
        title={`Excluir prova "${trialToDelete?.name || ''}"?`}
        description="A prova e todos os lançamentos de pontuação vinculados a ela serão excluídos permanentemente."
        confirmLabel="Excluir Prova"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setTrialToDelete(null)}
      />
    </div>
  );
}
