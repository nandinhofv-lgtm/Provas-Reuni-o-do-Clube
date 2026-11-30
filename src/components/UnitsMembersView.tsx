import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Search, Trash2, UserPlus, Users, Check, X } from 'lucide-react';
import {
  createMember,
  createUnit,
  deleteMember,
  deleteUnitCascade,
  updateMember,
  updateUnit,
} from '../lib/scoringService';
import { formatPoints } from '../lib/formatters';
import {
  FIELD_LIMITS,
  Member,
  ScoreEntry,
  Unit,
  UNIT_COLOR_PALETTE,
} from '../types/scoring';
import { ConfirmDialog } from './ConfirmDialog';

interface UnitsMembersViewProps {
  uid: string;
  units: Unit[];
  members: Member[];
  scoreEntries: ScoreEntry[];
}

export function UnitsMembersView({
  uid,
  units,
  members,
  scoreEntries,
}: UnitsMembersViewProps) {
  const [selectedUnitFilter, setSelectedUnitFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Unit form state
  const [showUnitForm, setShowUnitForm] = useState(false);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [unitName, setUnitName] = useState('');
  const [unitColor, setUnitColor] = useState<string>(UNIT_COLOR_PALETTE[0]);
  const [unitLeader, setUnitLeader] = useState('');
  const [unitMotto, setUnitMotto] = useState('');
  const [savingUnit, setSavingUnit] = useState(false);
  const [unitError, setUnitError] = useState<string | null>(null);

  // Member create state
  const [memberUnitId, setMemberUnitId] = useState<string>('');
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState('');
  const [savingMember, setSavingMember] = useState(false);
  const [memberError, setMemberError] = useState<string | null>(null);

  // Member inline edit state
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editMemberName, setEditMemberName] = useState('');
  const [editMemberRole, setEditMemberRole] = useState('');
  const [editMemberUnitId, setEditMemberUnitId] = useState('');

  // Delete confirmation state
  const [unitToDelete, setUnitToDelete] = useState<Unit | null>(null);
  const [memberToDelete, setMemberToDelete] = useState<Member | null>(null);
  const [deleting, setDeleting] = useState(false);

  const unitMap = useMemo(() => {
    const map = new Map<string, Unit>();
    for (const u of units) map.set(u.id, u);
    return map;
  }, [units]);

  const unitStatsMap = useMemo(() => {
    const map = new Map<string, { memberCount: number; totalPoints: number }>();
    for (const u of units) map.set(u.id, { memberCount: 0, totalPoints: 0 });
    for (const m of members) {
      const s = map.get(m.unitId);
      if (s) s.memberCount += 1;
    }
    for (const e of scoreEntries) {
      const s = map.get(e.unitId);
      if (s) s.totalPoints += e.points;
    }
    return map;
  }, [units, members, scoreEntries]);

  const effectiveMemberUnitId = useMemo(() => {
    if (memberUnitId && unitMap.has(memberUnitId)) return memberUnitId;
    if (selectedUnitFilter !== 'all' && unitMap.has(selectedUnitFilter)) {
      return selectedUnitFilter;
    }
    return units[0]?.id || '';
  }, [memberUnitId, selectedUnitFilter, unitMap, units]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (selectedUnitFilter !== 'all' && m.unitId !== selectedUnitFilter) {
        return false;
      }
      if (!q) return true;
      const unitNameStr = unitMap.get(m.unitId)?.name.toLowerCase() || '';
      return (
        m.name.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        unitNameStr.includes(q)
      );
    });
  }, [members, selectedUnitFilter, searchQuery, unitMap]);

  const openCreateUnit = () => {
    setEditingUnit(null);
    setUnitName('');
    setUnitColor(UNIT_COLOR_PALETTE[units.length % UNIT_COLOR_PALETTE.length]);
    setUnitLeader('');
    setUnitMotto('');
    setUnitError(null);
    setShowUnitForm(true);
  };

  const openEditUnit = (unit: Unit) => {
    setEditingUnit(unit);
    setUnitName(unit.name);
    setUnitColor(unit.color);
    setUnitLeader(unit.leader);
    setUnitMotto(unit.motto);
    setUnitError(null);
    setShowUnitForm(true);
  };

  const handleUnitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnitError(null);
    if (!unitName.trim()) {
      setUnitError('Informe o nome da unidade.');
      return;
    }
    setSavingUnit(true);
    try {
      if (editingUnit) {
        await updateUnit(editingUnit.id, {
          name: unitName,
          color: unitColor,
          leader: unitLeader,
          motto: unitMotto,
        });
      } else {
        const newId = await createUnit(uid, {
          name: unitName,
          color: unitColor,
          leader: unitLeader,
          motto: unitMotto,
        });
        setMemberUnitId(newId);
      }
      setShowUnitForm(false);
      setEditingUnit(null);
    } catch (err) {
      setUnitError(err instanceof Error ? err.message : 'Erro ao salvar unidade.');
    } finally {
      setSavingUnit(false);
    }
  };

  const handleConfirmDeleteUnit = async () => {
    if (!unitToDelete) return;
    setDeleting(true);
    try {
      await deleteUnitCascade(unitToDelete.id, members, scoreEntries);
      if (selectedUnitFilter === unitToDelete.id) {
        setSelectedUnitFilter('all');
      }
      setUnitToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setMemberError(null);
    if (!effectiveMemberUnitId) {
      setMemberError('Crie uma unidade antes de adicionar membros.');
      return;
    }
    if (!memberName.trim()) {
      setMemberError('Informe o nome do membro.');
      return;
    }
    setSavingMember(true);
    try {
      await createMember(uid, {
        unitId: effectiveMemberUnitId,
        name: memberName,
        role: memberRole,
      });
      setMemberName('');
      setMemberRole('');
    } catch (err) {
      setMemberError(err instanceof Error ? err.message : 'Erro ao adicionar membro.');
    } finally {
      setSavingMember(false);
    }
  };

  const startEditMember = (m: Member) => {
    setEditingMemberId(m.id);
    setEditMemberName(m.name);
    setEditMemberRole(m.role);
    setEditMemberUnitId(m.unitId);
  };

  const saveEditMember = async (memberId: string) => {
    if (!editMemberName.trim() || !editMemberUnitId) return;
    await updateMember(memberId, {
      unitId: editMemberUnitId,
      name: editMemberName,
      role: editMemberRole,
    });
    setEditingMemberId(null);
  };

  const handleConfirmDeleteMember = async () => {
    if (!memberToDelete) return;
    setDeleting(true);
    try {
      await deleteMember(memberToDelete.id);
      setMemberToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Unidades e Membros
          </h2>
          <p className="text-sm text-slate-600">
            Crie as unidades competidoras e gerencie os membros vinculados a cada equipe
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateUnit}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nova Unidade
        </button>
      </div>

      {/* Create / Edit Unit Drawer Form */}
      {showUnitForm && (
        <form
          onSubmit={handleUnitSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {editingUnit ? `Editar ${editingUnit.name}` : 'Criar Nova Unidade'}
            </h3>
            <button
              type="button"
              onClick={() => setShowUnitForm(false)}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              aria-label="Fechar formulário"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {unitError && (
            <div className="p-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
              {unitError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Nome da Unidade *
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.unitNameMax}
                value={unitName}
                onChange={(e) => setUnitName(e.target.value)}
                placeholder="Ex: Unidade Águia"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Líder / Conselheiro
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.unitLeaderMax}
                value={unitLeader}
                onChange={(e) => setUnitLeader(e.target.value)}
                placeholder="Opcional"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Cor da Unidade
              </label>
              <div className="flex items-center gap-2 pt-1">
                {UNIT_COLOR_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setUnitColor(hex)}
                    aria-label={`Selecionar cor ${hex}`}
                    className={`w-6 h-6 rounded-md transition-transform cursor-pointer ${
                      unitColor === hex
                        ? 'ring-2 ring-offset-2 ring-slate-900 scale-110'
                        : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="md:col-span-2 lg:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Lema ou Observação
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.unitMottoMax}
                value={unitMotto}
                onChange={(e) => setUnitMotto(e.target.value)}
                placeholder="Ex: União e foco em cada desafio (opcional)"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowUnitForm(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingUnit}
              className="px-5 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {savingUnit
                ? 'Salvando...'
                : editingUnit
                  ? 'Salvar Alterações'
                  : 'Criar Unidade'}
            </button>
          </div>
        </form>
      )}

      {/* Two-Column Split: Units List + Members Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Units List */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Unidades Cadastradas
              </h3>
              <p className="text-xs text-slate-500">
                Clique em uma unidade para filtrar os membros
              </p>
            </div>
            {selectedUnitFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedUnitFilter('all')}
                className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap cursor-pointer"
              >
                Ver todas
              </button>
            )}
          </div>

          {units.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <Users className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-600">
                Nenhuma unidade cadastrada ainda.
              </p>
              <button
                type="button"
                onClick={openCreateUnit}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Criar Unidade
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {units.map((unit) => {
                const stats = unitStatsMap.get(unit.id) || {
                  memberCount: 0,
                  totalPoints: 0,
                };
                const isSelected = selectedUnitFilter === unit.id;
                return (
                  <div
                    key={unit.id}
                    className={`p-4 flex items-start justify-between gap-3 transition-colors ${
                      isSelected ? 'bg-teal-50/50' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedUnitFilter(isSelected ? 'all' : unit.id)
                      }
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3 h-3 rounded-xs shrink-0"
                          style={{ backgroundColor: unit.color }}
                          aria-hidden="true"
                        />
                        <span className="font-semibold text-sm text-slate-900 truncate">
                          {unit.name}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-5">
                        <span className="font-mono tabular-nums">
                          {stats.memberCount}{' '}
                          {stats.memberCount === 1 ? 'membro' : 'membros'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatPoints(stats.totalPoints)} pts
                        </span>
                        {unit.leader && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{unit.leader}</span>
                          </>
                        )}
                      </div>
                      {unit.motto && (
                        <p className="mt-1 text-xs text-slate-500 pl-5 line-clamp-1">
                          {unit.motto}
                        </p>
                      )}
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditUnit(unit)}
                        aria-label={`Editar ${unit.name}`}
                        className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setUnitToDelete(unit)}
                        aria-label={`Excluir ${unit.name}`}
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
        </section>

        {/* Right: Add Member + Members Table */}
        <section className="lg:col-span-7 space-y-6">
          {/* Add Member Form */}
          <form
            onSubmit={handleAddMember}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-teal-700" />
              <h3 className="font-display text-base font-semibold text-slate-900">
                Adicionar Membro
              </h3>
            </div>

            {memberError && (
              <div className="p-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
                {memberError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nome do Membro *
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.memberNameMax}
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  disabled={units.length === 0}
                  placeholder="Ex: João Pedro Silva"
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700 disabled:bg-slate-50"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Unidade *
                </label>
                <select
                  value={effectiveMemberUnitId}
                  onChange={(e) => setMemberUnitId(e.target.value)}
                  disabled={units.length === 0}
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700 disabled:bg-slate-50"
                >
                  {units.length === 0 ? (
                    <option value="">Crie uma unidade primeiro</option>
                  ) : (
                    units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Função / Cargo
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.memberRoleMax}
                  value={memberRole}
                  onChange={(e) => setMemberRole(e.target.value)}
                  disabled={units.length === 0}
                  placeholder="Ex: Capitão"
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700 disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingMember || units.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {savingMember ? 'Adicionando...' : 'Adicionar Membro'}
              </button>
            </div>
          </form>

          {/* Members List */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {selectedUnitFilter === 'all'
                    ? 'Todos os Membros'
                    : `Membros · ${unitMap.get(selectedUnitFilter)?.name || ''}`}
                </h3>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  {filteredMembers.length}{' '}
                  {filteredMembers.length === 1 ? 'membro exibido' : 'membros exibidos'}
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar membro ou função..."
                  className="w-full pl-9 pr-3 py-1.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                />
              </div>
            </div>

            {filteredMembers.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {members.length === 0
                  ? 'Nenhum membro cadastrado ainda. Use o formulário acima para adicionar integrantes às unidades.'
                  : 'Nenhum membro encontrado com os filtros atuais.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-4">Nome</th>
                      <th className="py-2.5 px-4">Unidade</th>
                      <th className="py-2.5 px-4">Função</th>
                      <th className="py-2.5 px-4 text-right w-28">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filteredMembers.map((member) => {
                      const unit = unitMap.get(member.unitId);
                      const isEditing = editingMemberId === member.id;

                      return (
                        <tr key={member.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            {isEditing ? (
                              <input
                                type="text"
                                maxLength={FIELD_LIMITS.memberNameMax}
                                value={editMemberName}
                                onChange={(e) => setEditMemberName(e.target.value)}
                                className="w-full px-2.5 py-1 text-sm border border-slate-300 rounded-md"
                              />
                            ) : (
                              <span className="font-medium text-slate-900">
                                {member.name}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {isEditing ? (
                              <select
                                value={editMemberUnitId}
                                onChange={(e) => setEditMemberUnitId(e.target.value)}
                                className="w-full px-2.5 py-1 text-sm border border-slate-300 rounded-md"
                              >
                                {units.map((u) => (
                                  <option key={u.id} value={u.id}>
                                    {u.name}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <div className="flex items-center gap-2 text-slate-700">
                                {unit && (
                                  <span
                                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                                    style={{ backgroundColor: unit.color }}
                                    aria-hidden="true"
                                  />
                                )}
                                <span className="truncate">
                                  {unit ? unit.name : 'Sem unidade'}
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            {isEditing ? (
                              <input
                                type="text"
                                maxLength={FIELD_LIMITS.memberRoleMax}
                                value={editMemberRole}
                                onChange={(e) => setEditMemberRole(e.target.value)}
                                placeholder="Função"
                                className="w-full px-2.5 py-1 text-sm border border-slate-300 rounded-md"
                              />
                            ) : (
                              <span>{member.role || 'Integrante'}</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => saveEditMember(member.id)}
                                  aria-label="Salvar membro"
                                  className="p-1.5 text-teal-700 hover:bg-teal-50 rounded-lg cursor-pointer"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingMemberId(null)}
                                  aria-label="Cancelar edição"
                                  className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg cursor-pointer"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => startEditMember(member)}
                                  aria-label={`Editar ${member.name}`}
                                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setMemberToDelete(member)}
                                  aria-label={`Remover ${member.name}`}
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
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(unitToDelete)}
        title={`Excluir ${unitToDelete?.name || 'unidade'}?`}
        description="Esta ação removerá a unidade, todos os membros vinculados a ela e todas as pontuações registradas em seu nome. Não é possível desfazer."
        confirmLabel="Excluir Unidade"
        loading={deleting}
        onConfirm={handleConfirmDeleteUnit}
        onCancel={() => setUnitToDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(memberToDelete)}
        title={`Remover ${memberToDelete?.name || 'membro'}?`}
        description="O membro será removido da unidade selecionada."
        confirmLabel="Remover Membro"
        loading={deleting}
        onConfirm={handleConfirmDeleteMember}
        onCancel={() => setMemberToDelete(null)}
      />
    </div>
  );
}
