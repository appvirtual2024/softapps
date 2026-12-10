import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { authService } from '../auth.service'

function hasRecoveryMarker() {
  const query = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.slice(1))
  return query.has('code') || (query.get('type') ?? hash.get('type')) === 'recovery'
}

export function ResetPasswordPage() {
  const [recoveryReady, setRecoveryReady] = useState(hasRecoveryMarker)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [updated, setUpdated] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => authService.onPasswordRecovery(() => setRecoveryReady(true)), [])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setBusy(true)
    try {
      await authService.updatePassword(password)
      setUpdated(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos actualizar la contraseña. Solicita un nuevo enlace.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-linear-to-br from-brand-50 via-white to-slate-100 px-4 py-10">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/60 sm:p-10">
        <div className="mb-8">
          <div className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-brand-600 text-xl font-black text-white shadow-lg shadow-brand-600/25">J</div>
          <h1 className="text-3xl font-bold tracking-tight text-ink-950">JugoSoft</h1>
          <p className="mt-2 text-sm text-slate-600">
            {updated ? 'Tu contraseña se actualizó correctamente.' : 'Crea una contraseña nueva para tu cuenta.'}
          </p>
        </div>

        {updated ? (
          <Link className="block rounded-xl bg-brand-600 px-4 py-3 text-center font-semibold text-white transition hover:bg-brand-700" to="/app">
            Continuar
          </Link>
        ) : !recoveryReady ? (
          <div className="space-y-4">
            <p className="rounded-xl bg-amber-50 px-3 py-3 text-sm text-amber-800">
              Este enlace no es válido o ya venció. Solicita uno nuevo desde el inicio de sesión.
            </p>
            <Link className="block rounded-xl bg-brand-600 px-4 py-3 text-center font-semibold text-white transition hover:bg-brand-700" to="/login">
              Volver al inicio de sesión
            </Link>
          </div>
        ) : (
          <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Nueva contraseña
              <input
                className="rounded-xl border border-slate-300 px-3 py-2.5 outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
                type="password"
                autoComplete="new-password"
                placeholder="Mínimo 6 caracteres"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={6}
                required
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Confirmar contraseña
              <input
                className="rounded-xl border border-slate-300 px-3 py-2.5 outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
                type="password"
                autoComplete="new-password"
                placeholder="Escríbela de nuevo"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={6}
                required
              />
            </label>
            <button className="mt-2 rounded-xl bg-brand-600 px-4 py-3 font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={busy}>
              {busy ? 'Actualizando...' : 'Guardar contraseña nueva'}
            </button>
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          </form>
        )}
      </section>
    </main>
  )
}
