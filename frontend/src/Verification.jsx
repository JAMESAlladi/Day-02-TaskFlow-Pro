import { fetchWithTimeout } from './utils/apiRequest'
import { useEffect, useState } from 'react'

export default function Verification({link, back}) {
  const [state, setState] = useState('ready')
  useEffect(() => { history.replaceState(null, '', location.pathname) }, [])
  async function confirm() {
    setState('busy')
    const [uid, token] = link.split('/')
    try {
      const response = await fetchWithTimeout('/api/auth/verify/', {
        method: 'POST', credentials: 'omit', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({uid, token}),
      })
      setState(response.status === 204 ? 'done' : response.status === 400 ? 'invalid' : 'retry')
    } catch { setState('retry') }
  }
  return <section className="mx-auto mt-16 max-w-md rounded-3xl bg-slate-900 p-8 ring-1 ring-white/10">
    <h1 className="mb-5 text-3xl font-semibold">Verify your email</h1>
    <p role="status">{({
      ready: 'Confirm only if you created this TaskFlow Pro account.',
      busy: 'Checking your link…',
      done: 'Email verified. You can sign in now.',
      invalid: 'Link expired, invalid or already used. Sign in to check Profile or request a new link.',
      retry: 'Unable to verify right now. Try again later.',
    })[state]}</p>
    {!['done','invalid'].includes(state) &&
      <button className="mt-6 w-full rounded-xl bg-teal-300 p-3 font-semibold text-slate-950"
        onClick={confirm} disabled={state==='busy'}>Confirm email</button>}
    <button className="mt-5 w-full text-teal-300" onClick={back}>Back to sign in</button>
  </section>
}
