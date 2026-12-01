import { useSession } from './hooks/useSession';
import Login from './pages/Login';
import Panel from './pages/Panel';
import { Toaster } from 'sonner';

/** Duas telas: sem sessão -> Login; com sessão -> Painel. */
export default function App() {
  const { session, loading } = useSession();

  if (loading) {
    return (
      <>
        <p className="p-12 text-center text-slate-500">Carregando…</p>
        <Toaster richColors position="top-center" />
      </>
    );
  }
  return (
    <>
      {session ? <Panel session={session} /> : <Login />}
      <Toaster richColors position="top-center" />
    </>
  );
}
