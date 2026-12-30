import { fetchWithTimeout } from './utils/apiRequest'
import {
  getNetworkErrorMessage,
  getHttpErrorMessage
} from './utils/apiErrors'


import Verification from './Verification'
import Recovery from './Recovery'
import Dashboard from './Dashboard'
import { useState } from 'react'

export default function App() {
  const [verification, setVerification] = useState(() =>
    location.hash.startsWith('#verify=') ? location.hash.slice(8) : null)
  const [recovery, setRecovery] = useState(() =>
    location.hash.startsWith('#reset=') ? location.hash.slice(7) : null)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const [register, setRegister] = useState(false)
  const [createdEmail, setCreatedEmail] = useState('')

  async function submit(event) {
  event.preventDefault()

  const fields = new FormData(event.currentTarget)

  if (register && fields.get('password') !== fields.get('confirmation')) {
    setError('Passwords do not match.')
    return
  }

  fields.delete('confirmation')
  setBusy(true)
  setError('')

  try {
    const response = await fetchWithTimeout(
      register ? '/api/auth/register/' : '/api/auth/login/',
      {
        method: 'POST',
        body: fields,
        credentials: 'omit',
      }
    )

    if (register && response.status === 201) {
      setCreatedEmail(fields.get('email'))
      setRegister(false)
      return
    }

    if (register && response.status === 400) {
      const errors = await response.json().catch(() => null)

      setError(
        errors
          ? Object.values(errors).flat().join(' ') ||
            'Check your account details.'
          : getHttpErrorMessage(400)
      )
      return
    }

    if (response.status === 401) {
      setError('Check your email and password and try again.')
      return
    }

    if (!response.ok) {
      setError(getHttpErrorMessage(response.status))
      return
    }

    if (register) {
      setError('Unexpected registration response.')
      return
    }

    setData(await response.json())

  } catch (error) {
    setError(getNetworkErrorMessage(error))
  } finally {
    setBusy(false)
  }
}

  if (data) return <Dashboard tokens={data} exit={setData}/>
  return <main className="min-h-screen bg-slate-950 text-white px-6 py-12">
    <div className="mx-auto max-w-4xl">
      <header className="flex items-center gap-3 text-xl font-bold">
        <span className="rounded-xl bg-teal-300 px-3 py-1 text-slate-950">✓</span> TaskFlow Pro
      </header>
      {verification !== null ? <Verification link={verification} back={() => setVerification(null)} /> :
      recovery !== null ? <Recovery link={recovery} back={() => setRecovery(null)} /> :
      <form key={String(register)} onSubmit={submit} className="mx-auto mt-16 max-w-md rounded-3xl bg-slate-900 p-8 ring-1 ring-white/10">
        <h1 className="mb-7 text-3xl font-semibold">{register ? 'Create account' : 'Sign in to TaskFlow'}</h1>
        {createdEmail && !error && <p role="status" className="mb-4 text-teal-300">Account created. Check your inbox for a verification link. You can also sign in and request one from Profile.</p>}
        {[
          ...(register ? [
            ['first_name', 'First name', 'text', 'given-name'],
            ['last_name', 'Last name', 'text', 'family-name'],
          ] : []),
          ['email', 'Email', 'email', 'username'],
          ['password', 'Password', 'password', register ? 'new-password' : 'current-password'],
          ...(register ? [['confirmation', 'Confirm password', 'password', 'new-password']] : []),
        ].map(([name, label, type, autocomplete]) => <label key={name} className="mb-5 block">
          {label}<input type={type} name={name} required={type !== 'text'} autoComplete={autocomplete}
            defaultValue={name === 'email' ? createdEmail : ''} disabled={busy}
            className="mt-2 block w-full rounded-lg border border-slate-600 bg-slate-950 p-3 normal-case focus:outline-teal-300" />
        </label>)}
        {error && <p role="alert" className="mb-4 text-rose-300">{error}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-teal-300 p-3 font-semibold text-slate-950 disabled:opacity-60">
          {busy ? 'Loading…' : register ? 'Create account' : 'View dashboard →'}
        </button>
        <button type="button" disabled={busy} className="mt-5 w-full text-teal-300 hover:underline"
          onClick={() => {
            setRegister(!register)
            setCreatedEmail('')
            setError('')
          }}>
          {register ? 'Back to sign in' : 'Create account'}
        </button>
        {!register && <button type="button" disabled={busy} className="mt-4 w-full text-slate-300 hover:underline"
          onClick={() => { setCreatedEmail(''); setError(''); setRecovery('') }}>
          Forgot password?
        </button>}
      </form>}
    </div>
  </main>
}
