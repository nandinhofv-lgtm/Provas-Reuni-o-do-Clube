import { useMemo } from 'react';
import { Calendar, Plus, Sparkles, Trophy, ArrowRight, Database } from 'lucide-react';
import {
  computeStandings,
  formatIsoDateBr,
  formatPoints,
  formatShortDateBr,
  formatSignedPoints,
  getTodayIsoDate,
} from '../lib/formatters';
import { Member, ScoreEntry, Trial, Unit } from '../types/scoring';

interface ScoreboardViewProps {
  units: Unit[];
  members: Member[];
  trials: Trial[];
  scoreEntries: ScoreEntry[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onNavigateToUnits: () => void;
  onNavigateToScoring: (mode: 'trial' | 'extra') => void;
  onSeedSample: () => void;
  seeding: boolean;
  loading: boolean;
}

export function ScoreboardView({
  units,
  members,
  trials,
  scoreEntries,
  selectedDate,
  onSelectDate,
  onNavigateToUnits,
  onNavigateToScoring,
  onSeedSample,
  seeding,
  loading,
}: ScoreboardViewProps) {
  const standings = useMemo(
    () => computeStandings(units, members, scoreEntries, selectedDate),
    [units, members, scoreEntries, selectedDate],
  );

  const registeredDates = useMemo(() => {
    const set = new Set<string>();
    for (const e of scoreEntries) {
      set.add(e.date);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [scoreEntries]);

  const dailyTotalsMap = useMemo(() => {
    // key: `${unitId}::${date}` -> { trial: number, extra: number, total: number }
    const map = new Map<string, { trial: number; extra: number; total: number }>();
    for (const e of scoreEntries) {
      const key = `${e.unitId}::${e.date}`;
      const cur = map.get(key) || { trial: 0, extra: 0, total: 0 };
      if (e.entryType === 'trial') cur.trial += e.points;
      else cur.extra += e.points;
      cur.total = cur.trial + cur.extra;
      map.set(key, cur);
    }
    return map;
  }, [scoreEntries]);

  const summary = useMemo(() => {
    const leader = standings[0] || null;
    let totalDay = 0;
    let totalDayTrial = 0;
    let totalDayExtra = 0;
    let totalExtraAll = 0;
    let totalCumulativeAll = 0;

    for (const row of standings) {
      totalDay += row.dayTotalPoints;
      totalDayTrial += row.dayTrialPoints;
      totalDayExtra += row.dayExtraPoints;
      totalExtraAll += row.totalExtraPoints;
      totalCumulativeAll += row.cumulativePoints;
    }

    const activeTrials = trials.filter((t) => t.status === 'active').length;
    const maxCumulative = Math.max(
      1,
      ...standings.map((s) => Math.max(0, s.cumulativePoints)),
    );

    return {
      leader,
      totalDay,
      totalDayTrial,
      totalDayExtra,
      totalExtraAll,
      totalCumulativeAll,
      activeTrials,
      maxCumulative,
    };
  }, [standings, trials]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-slate-200 bg-white rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="p-5 space-y-2 animate-pulse">
              <div className="h-3 w-24 bg-slate-200 rounded" />
              <div className="h-7 w-32 bg-slate-200 rounded" />
              <div className="h-3 w-28 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-11 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (units.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 md:p-12 text-center max-w-2xl mx-auto my-8 space-y-5">
        <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
          <Trophy className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Nenhuma unidade cadastrada ainda
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            Para iniciar o placar diário e acumulado, crie sua primeira unidade e adicione os membros e provas, ou carregue um conjunto de exemplo para testar o sistema.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onNavigateToUnits}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Criar Primeira Unidade
          </button>
          <button
            type="button"
            onClick={onSeedSample}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Database className="w-4 h-4" />
            {seeding ? 'Carregando exemplo...' : 'Gerar Dados de Exemplo'}
          </button>
        </div>
      </div>
    );
  }

  const today = getTodayIsoDate();

  return (
    <div className="space-y-6">
      {/* 4-column summary strip */}
      <section
        aria-label="Resumo do placar"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-slate-200 bg-white rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Líder na Classificação Geral</p>
          <div className="flex items-center gap-2 pt-0.5">
            {summary.leader && (
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: summary.leader.unit.color }}
                aria-hidden="true"
              />
            )}
            <p className="font-display text-xl font-bold text-slate-900 truncate">
              {summary.leader ? summary.leader.unit.name : '—'}
            </p>
          </div>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            {summary.leader
              ? `${formatPoints(summary.leader.cumulativePoints)} pts acumulados`
              : 'Sem pontuações'}
          </p>
        </div>

        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">
            Pontuação do Dia · {formatIsoDateBr(selectedDate)}
          </p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums pt-0.5">
            {formatPoints(summary.totalDay)} <span className="text-sm font-normal text-slate-500">pts</span>
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            {formatPoints(summary.totalDayTrial)} provas · {formatSignedPoints(summary.totalDayExtra)} extra
          </p>
        </div>

        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Pontuação Extra Acumulada</p>
          <p className="font-mono text-2xl font-bold text-teal-700 tabular-nums pt-0.5">
            {formatSignedPoints(summary.totalExtraAll)}{' '}
            <span className="text-sm font-normal text-slate-500">pts</span>
          </p>
          <p className="text-xs text-slate-500">
            Soma de bônus e ajustes em todos os dias
          </p>
        </div>

        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Estrutura da Competição</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums pt-0.5">
            {units.length} <span className="text-sm font-normal text-slate-500">unidades</span>
          </p>
          <p className="text-xs text-slate-500">
            {members.length} membros · {summary.activeTrials} provas ativas
          </p>
        </div>
      </section>

      {/* Date filter + quick launch bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
            <Calendar className="w-4 h-4 text-slate-500" />
            <span>Dia selecionado:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && onSelectDate(e.target.value)}
              className="px-3 py-1.5 text-sm font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
            />
          </label>

          {selectedDate !== today && (
            <button
              type="button"
              onClick={() => onSelectDate(today)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ir para Hoje
            </button>
          )}

          {registeredDates.length > 0 && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
              {registeredDates.slice(-6).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onSelectDate(d)}
                  className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    d === selectedDate
                      ? 'bg-white text-slate-900 font-semibold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {formatShortDateBr(d)}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigateToScoring('extra')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Pontuação Extra
          </button>
          <button
            type="button"
            onClick={() => onNavigateToScoring('trial')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Lançar Pontos do Dia</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Main Standings Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Classificação Geral e Desempenho do Dia
            </h2>
            <p className="text-xs text-slate-500">
              Comparativo entre os pontos do dia {formatIsoDateBr(selectedDate)} e a pontuação acumulada total
            </p>
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
            {standings.length} {standings.length === 1 ? 'unidade' : 'unidades'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 w-16">Pos.</th>
                <th className="py-3 px-4 min-w-[210px]">Unidade</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Provas (Dia)</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Extra (Dia)</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Total do Dia</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Provas (Acum.)</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Extra (Acum.)</th>
                <th className="py-3 px-4 text-right whitespace-nowrap min-w-[160px]">
                  Acumulado Geral
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {standings.map((row, idx) => {
                const ratio =
                  summary.maxCumulative > 0 && row.cumulativePoints > 0
                    ? Math.min(100, (row.cumulativePoints / summary.maxCumulative) * 100)
                    : 0;
                return (
                  <tr
                    key={row.unit.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono tabular-nums text-slate-500 font-semibold">
                      #{idx + 1}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <span
                          className="w-3 h-3 rounded-xs shrink-0"
                          style={{ backgroundColor: row.unit.color }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">
                            {row.unit.name}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {row.memberCount} {row.memberCount === 1 ? 'membro' : 'membros'}
                            {row.unit.leader ? ` · ${row.unit.leader}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {formatPoints(row.dayTrialPoints)}
                    </td>
                    <td
                      className={`py-3.5 px-4 text-right font-mono tabular-nums ${
                        row.dayExtraPoints > 0
                          ? 'text-teal-700 font-medium'
                          : row.dayExtraPoints < 0
                            ? 'text-rose-700 font-medium'
                            : 'text-slate-400'
                      }`}
                    >
                      {row.dayExtraPoints === 0
                        ? '0'
                        : formatSignedPoints(row.dayExtraPoints)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 bg-slate-50/60">
                      {formatPoints(row.dayTotalPoints)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600">
                      {formatPoints(row.totalTrialPoints)}
                    </td>
                    <td
                      className={`py-3.5 px-4 text-right font-mono tabular-nums ${
                        row.totalExtraPoints > 0
                          ? 'text-teal-700'
                          : row.totalExtraPoints < 0
                            ? 'text-rose-700'
                            : 'text-slate-400'
                      }`}
                    >
                      {row.totalExtraPoints === 0
                        ? '0'
                        : formatSignedPoints(row.totalExtraPoints)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex flex-col items-end gap-1">
                        <span className="font-mono tabular-nums font-bold text-slate-900 text-base">
                          {formatPoints(row.cumulativePoints)}
                        </span>
                        <div className="w-28 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-200"
                            style={{
                              width: `${ratio}%`,
                              backgroundColor: row.unit.color,
                            }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Daily Matrix (Pontuação por Dia x Acumulada) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Histórico Diário e Evolução Acumulada
            </h2>
            <p className="text-xs text-slate-500">
              Clique em qualquer data para inspecionar os lançamentos daquele dia
            </p>
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {registeredDates.length} {registeredDates.length === 1 ? 'dia registrado' : 'dias registrados'}
          </span>
        </div>

        {registeredDates.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-600">
              Nenhuma pontuação foi lançada até o momento.
            </p>
            <button
              type="button"
              onClick={() => onNavigateToScoring('trial')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
            >
              Lançar Primeira Pontuação
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 min-w-[180px]">Unidade</th>
                  {registeredDates.map((dateStr) => (
                    <th key={dateStr} className="py-3 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectDate(dateStr)}
                        className={`px-2 py-1 rounded-md font-mono tabular-nums transition-colors cursor-pointer ${
                          dateStr === selectedDate
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-700 hover:bg-slate-200/70'
                        }`}
                      >
                        {formatShortDateBr(dateStr)}
                      </button>
                    </th>
                  ))}
                  <th className="py-3 px-4 text-right whitespace-nowrap bg-slate-100/80 text-slate-900">
                    Acumulado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {standings.map((row) => (
                  <tr key={row.unit.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-900">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: row.unit.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{row.unit.name}</span>
                      </div>
                    </td>
                    {registeredDates.map((dateStr) => {
                      const cell = dailyTotalsMap.get(`${row.unit.id}::${dateStr}`);
                      const isSelectedCol = dateStr === selectedDate;
                      return (
                        <td
                          key={dateStr}
                          className={`py-3 px-3 text-right font-mono tabular-nums ${
                            isSelectedCol ? 'bg-teal-50/40' : ''
                          }`}
                        >
                          {cell ? (
                            <div>
                              <span className="text-slate-900 font-medium">
                                {formatPoints(cell.total)}
                              </span>
                              {cell.extra !== 0 && (
                                <div className="text-[11px] text-teal-700">
                                  ({formatSignedPoints(cell.extra)} extra)
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 bg-slate-50">
                      {formatPoints(row.cumulativePoints)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
