import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { btnPrimary, btnSecondary, input, label } from '../components/styles';
import { supabase } from '../utils/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  async function login(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      toast.error('E-mail ou senha inválidos.');
      setSubmitting(false);
    }
    // Em caso de sucesso, o App troca para o Panel (onAuthStateChange).
  }

  async function signUp(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    if (password !== confirmPassword) {
      toast.error('As senhas não conferem.');
      return;
    }

    setSubmitting(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });

    setSubmitting(false);
    if (error) {
      toast.error(
        error.message === 'User already registered'
          ? 'Este e-mail já possui um cadastro.'
          : 'Não foi possível realizar o cadastro.',
      );
      return;
    }

    if (data.session) {
      toast.success('Cadastro realizado com sucesso.');
    } else {
      toast.success('Cadastro realizado. Confira seu e-mail para confirmar a conta.');
    }
  }

  function toggleMode() {
    setIsSignUp((active) => !active);
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <form
        onSubmit={(e) => void (isSignUp ? signUp(e) : login(e))}
        className="flex w-full max-w-sm flex-col gap-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <h1 className="text-4xl font-semibold text-slate-900 text-center py-6">DVD Rental</h1>
        </div>

        <label className={label}>
          E-mail
          <input className={input} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className={label}>
          Senha
          <div className="relative">
            <input
              className={`${input} pr-16`}
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center justify-center text-slate-600 hover:text-slate-900"
              onClick={() => setShowPassword((active) => !active)}
              aria-label={showPassword ? 'Ocultar senha' : 'Exibir senha'}
            >
              {showPassword
                ? <EyeOff className="h-5 w-5" aria-hidden="true" />
                : <Eye className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </label>

        {isSignUp && (
          <label className={label}>
            Confirmar senha
            <div className="relative">
              <input
                className={`${input} pr-16`}
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={6}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center justify-center text-slate-600 hover:text-slate-900"
                onClick={() => setShowConfirmPassword((active) => !active)}
                aria-label={showConfirmPassword ? 'Ocultar confirmação da senha' : 'Exibir confirmação da senha'}
              >
                {showConfirmPassword
                  ? <EyeOff className="h-5 w-5" aria-hidden="true" />
                  : <Eye className="h-5 w-5" aria-hidden="true" />}
              </button>
            </div>
          </label>
        )}

        <button type="submit" className={`${btnPrimary} py-2`} disabled={submitting}>
          {submitting
            ? isSignUp ? 'Cadastrando…' : 'Entrando…'
            : isSignUp ? 'Cadastrar' : 'Entrar'}
        </button>
        <button type="button" className={btnSecondary} onClick={toggleMode} disabled={submitting}>
          {isSignUp ? 'Já tenho uma conta' : 'Criar uma conta'}
        </button>
      </form>
    </main>
  );
}
