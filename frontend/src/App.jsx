import Dashboard from './Dashboard'
import { useState } from 'react'

export default function App() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function login(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/auth/login/', {
        method: 'POST', body: fields, credentials: 'omit',
      })
      if (response.status === 401) {
        setError('Check your email and password and try again.')
        return
      }
      if (!response.ok) throw new Error()
      setData(await response.json())
    } catch {
      setError('Could not load TaskFlow. Check that Django is running on port 8001.')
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
      <form onSubmit={login} className="mx-auto mt-16 max-w-md rounded-3xl bg-slate-900 p-8 ring-1 ring-white/10">
        <h1 className="mb-7 text-3xl font-semibold">Sign in to TaskFlow</h1>
        {['email', 'password'].map(type => <label key={type} className="mb-5 block capitalize">
          {type}<input type={type} name={type} required autoComplete={type === 'email' ? 'username' : 'current-password'}
            className="mt-2 block w-full rounded-lg border border-slate-600 bg-slate-950 p-3 normal-case focus:outline-teal-300" />
        </label>)}
        {error && <p role="alert" className="mb-4 text-rose-300">{error}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-teal-300 p-3 font-semibold text-slate-950 disabled:opacity-60">
          {busy ? 'Loading…' : 'View dashboard →'}
        </button>
      </form>
    </div>
  </main>
}
