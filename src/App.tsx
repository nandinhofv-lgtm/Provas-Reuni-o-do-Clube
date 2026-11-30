/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  ClipboardList,
  LogOut,
  Menu,
  Plus,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ScoreboardView } from './components/ScoreboardView';
import { ScoringWorkspaceView } from './components/ScoringWorkspaceView';
import { TrialsView } from './components/TrialsView';
import { UnitsMembersView } from './components/UnitsMembersView';
import { auth } from './lib/firebase';
import { getTodayIsoDate } from './lib/formatters';
import {
  subscribeMembers,
  subscribeScoreEntries,
  subscribeTrials,
  subscribeUnits,
} from './lib/scoringService';
import { seedInitialSampleData } from './lib/seedSample';
import { Member, ScoreEntry, Trial, Unit } from './types/scoring';

type TabId = 'scoreboard' | 'scoring' | 'units' | 'trials';

const NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  icon: typeof Trophy;
}> = [
  { id: 'scoreboard', label: 'Placar Geral', icon: Trophy },
  { id: 'scoring', label: 'Lançar Pontos', icon: Sparkles },
  { id: 'units', label: 'Unidades e Membros', icon: Users },
  { id: 'trials', label: 'Provas', icon: ClipboardList },
];

const TAB_TITLES: Record<TabId, string> = {
  scoreboard: 'Placar Geral',
  scoring: 'Lançar Pontos',
  units: 'Unidades e Membros',
  trials: 'Provas',
};

function AppContent() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>('scoreboard');
  const [scoringMode, setScoringMode] = useState<'trial' | 'extra'>('trial');
  const [preselectedTrialId, setPreselectedTrialId] = useState<string | undefined>(
    undefined,
  );
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIsoDate);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Firestore synced collections
  const [units, setUnits] = useState<Unit[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [trials, setTrials] = useState<Trial[]>([]);
  const [scoreEntries, setScoreEntries] = useState<ScoreEntry[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setUnits([]);
        setMembers([]);
        setTrials([]);
        setScoreEntries([]);
        setDataLoading(false);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    setDataLoading(true);
    let unitsLoaded = false;
    let membersLoaded = false;
    let trialsLoaded = false;
    let scoresLoaded = false;

    const markLoaded = () => {
      if (unitsLoaded && membersLoaded && trialsLoaded && scoresLoaded) {
        setDataLoading(false);
      }
    };

    const unsubUnits = subscribeUnits(user.uid, (data) => {
      setUnits(data);
      unitsLoaded = true;
      markLoaded();
    });
    const unsubMembers = subscribeMembers(user.uid, (data) => {
      setMembers(data);
      membersLoaded = true;
      markLoaded();
    });
    const unsubTrials = subscribeTrials(user.uid, (data) => {
      setTrials(data);
      trialsLoaded = true;
      markLoaded();
    });
    const unsubScores = subscribeScoreEntries(user.uid, (data) => {
      setScoreEntries(data);
      scoresLoaded = true;
      markLoaded();
    });

    return () => {
      unsubUnits();
      unsubMembers();
      unsubTrials();
      unsubScores();
    };
  }, [user]);

  const handleNavigateTab = (tab: TabId) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const handleNavigateScoring = (mode: 'trial' | 'extra', trialId?: string) => {
    setScoringMode(mode);
    setPreselectedTrialId(trialId);
    setActiveTab('scoring');
    setMobileMenuOpen(false);
  };

  const handleSeedSample = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      await seedInitialSampleData(user.uid);
    } finally {
      setSeeding(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">Carregando sistema...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              Placar de Unidades
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg lg:hidden cursor-pointer"
              aria-label="Fechar menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="p-3 space-y-1" aria-label="Navegação principal">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigateTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="px-4 py-4 mx-3 mt-3 border-t border-slate-200 space-y-2 text-xs text-slate-500">
            <div className="flex items-center justify-between">
              <span>Unidades</span>
              <span className="font-mono tabular-nums font-semibold text-slate-800">
                {units.length}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Membros</span>
              <span className="font-mono tabular-nums font-semibold text-slate-800">
                {members.length}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Provas</span>
              <span className="font-mono tabular-nums font-semibold text-slate-800">
                {trials.length}
              </span>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center gap-3 min-w-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Usuário'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full border border-slate-200 shrink-0 object-cover"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-bold shrink-0">
                {(user.displayName || user.email || 'U')[0].toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 truncate">
                {user.displayName || 'Organizador'}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {user.email}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair da conta
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg lg:hidden cursor-pointer"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 whitespace-nowrap">
              <span className="text-slate-400 hidden sm:inline">Competição</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {TAB_TITLES[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigateScoring('trial')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Lançar Pontuação</span>
            </button>
          </div>
        </header>

        {/* Viewport Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {activeTab === 'scoreboard' && (
            <ScoreboardView
              units={units}
              members={members}
              trials={trials}
              scoreEntries={scoreEntries}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onNavigateToUnits={() => handleNavigateTab('units')}
              onNavigateToScoring={(mode) => handleNavigateScoring(mode)}
              onSeedSample={handleSeedSample}
              seeding={seeding}
              loading={dataLoading}
            />
          )}

          {activeTab === 'scoring' && (
            <ScoringWorkspaceView
              uid={user.uid}
              units={units}
              trials={trials}
              scoreEntries={scoreEntries}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              initialMode={scoringMode}
              initialTrialId={preselectedTrialId}
              onGoToUnits={() => handleNavigateTab('units')}
              onGoToTrials={() => handleNavigateTab('trials')}
            />
          )}

          {activeTab === 'units' && (
            <UnitsMembersView
              uid={user.uid}
              units={units}
              members={members}
              scoreEntries={scoreEntries}
            />
          )}

          {activeTab === 'trials' && (
            <TrialsView
              uid={user.uid}
              trials={trials}
              scoreEntries={scoreEntries}
              onLaunchTrialScoring={(trialId) =>
                handleNavigateScoring('trial', trialId)
              }
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
