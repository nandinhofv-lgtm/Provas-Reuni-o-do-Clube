import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Trophy, Users, ClipboardList, Sparkles, ArrowRight } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

export function AuthGate() {
  const [signingIn, setSigningIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSignIn = async () => {
    setSigningIn(true);
    setErrorMessage(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao autenticar com o Google.';
      if (msg.includes('popup-closed-by-user')) {
        setErrorMessage('A janela de login foi fechada antes da conclusão.');
      } else {
        setErrorMessage('Não foi possível entrar agora. Tente novamente.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between p-6 md:p-10">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-8 py-2">
        <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Placar de Unidades
        </span>
        <button
          type="button"
          onClick={handleSignIn}
          disabled={signingIn}
          className="px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {signingIn ? 'Conectando...' : 'Entrar com Google'}
        </button>
      </header>

      <main className="max-w-5xl w-full mx-auto my-auto py-12 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7 space-y-6">
          <h1
            className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            Gestão completa de unidades, provas e pontuação diária
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-xl">
            Organize equipes, cadastre membros, avalie provas por data e registre pontuações extras com acompanhamento instantâneo do placar diário e da classificação acumulada.
          </p>

          {errorMessage && (
            <div className="p-3.5 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg max-w-md">
              {errorMessage}
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{signingIn ? 'Entrando...' : 'Acessar Painel com Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          <div className="p-5 flex items-start gap-4">
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Unidades e Membros</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Crie unidades personalizadas, defina líderes e gerencie todos os integrantes vinculados.
              </p>
            </div>
          </div>

          <div className="p-5 flex items-start gap-4">
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <ClipboardList className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Provas e Lançamentos por Dia</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Cadastre provas com pontuação de referência e lance notas para todas as unidades em uma grade única.
              </p>
            </div>
          </div>

          <div className="p-5 flex items-start gap-4">
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Espaço para Pontuação Extra</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Atribua pontos bônus ou ajustes com justificativa registrada por dia e somada ao total.
              </p>
            </div>
          </div>

          <div className="p-5 flex items-start gap-4">
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Placar Diário e Acumulado</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Acompanhe o desempenho de cada dia isoladamente e a soma acumulada geral em tempo real.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto pt-4 border-t border-slate-200 text-xs text-slate-500 flex items-center justify-between">
        <span>Placar de Unidades</span>
        <span>Dados sincronizados na sua conta</span>
      </footer>
    </div>
  );
}
