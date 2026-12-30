import { fetchWithTimeout } from './utils/apiRequest'
import { getNetworkErrorMessage, getHttpErrorMessage } from './utils/apiErrors'
import { useEffect, useState } from 'react'

export default function Recovery({ link, back }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (link) history.replaceState(null, '', location.pathname)
  }, [link])

  async function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    if (link && fields.get('password') !== fields.get('confirmation')) {
      setError('Passwords do not match.')
      return
    }
    const [uid, token] = link.split('/')
    setBusy(true)
    setError('')
    try {
      const response = await fetchWithTimeout(link ? '/api/auth/reset/confirm/' : '/api/auth/reset/', {
        method: 'POST', credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(link ? { uid, token, password: fields.get('password') } : { email: fields.get('email') }),
      })
      if (response.status === (link ? 204 : 202)) setDone(true)
      else if (response.status === 400) {
        const errors = await response.json().catch(() => null)
        setError(errors
          ? Object.values(errors).flat().join(' ') || getHttpErrorMessage(400)
          : getHttpErrorMessage(400))
      } else if (response.status === 429) setError('Too many attempts. Wait a minute and try again.')
      else setError(getHttpErrorMessage(response.status))
    } catch (error) {
      setError(getNetworkErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return <section className="mx-auto mt-16 max-w-md rounded-3xl bg-slate-900 p-8 ring-1 ring-white/10">
    <h1 className="mb-6 text-3xl font-semibold">{link ? 'Choose a new password' : 'Reset password'}</h1>
    {done ? <p role="status" className="text-teal-300">{link
      ? 'Password updated. Sign in with your new password.'
      : 'If your account exists, check your inbox for a link. It expires in 30 minutes.'}</p> :
      <form onSubmit={submit}>
        {!link && <p className="mb-5 text-slate-300">Enter the email you use to sign in to TaskFlow.</p>}
        {(link ? [['password', 'New password'], ['confirmation', 'Confirm password']] : [['email', 'Email']])
          .map(([name, label]) => <label key={name} className="mb-5 block">{label}
            <input required name={name} type={link ? 'password' : 'email'} disabled={busy}
              autoComplete={link ? 'new-password' : 'username'}
              className="mt-2 block w-full rounded-lg border border-slate-600 bg-slate-950 p-3 focus:outline-teal-300" />
          </label>)}
        {error && <p role="alert" className="mb-4 text-rose-300">{error}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-teal-300 p-3 font-semibold text-slate-950 disabled:opacity-60">
          {busy ? 'Please wait…' : link ? 'Save new password' : 'Send reset link'}
        </button>
      </form>}
    <button disabled={busy} onClick={back} className="mt-5 w-full text-teal-300 hover:underline">Back to sign in</button>
  </section>
}
