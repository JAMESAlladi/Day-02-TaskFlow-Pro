import { Bell, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

export default function Notifications({api}) {
  const dialog = useRef(null)
  const serial = useRef(0)
  const [inbox, setInbox] = useState({items:[], unread:0})
  const [error, setError] = useState(false)
  const [saving, setSaving] = useState(false)

  const refresh = useCallback(async () => {
    const id = ++serial.current
    try {
      const result = await api('notifications/')
      if (id === serial.current) {
        setInbox(result)
        setError(false)
      }
    } catch {
      if (id === serial.current) setError(true)
    }
  }, [api])

  useEffect(() => {
    const check = () => { if (!document.hidden) void refresh() }
    const start = setTimeout(check, 0)
    const timer = setInterval(check, 30000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearTimeout(start)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [refresh])

  async function mark(body) {
    setSaving(true)
    try {
      await api('notifications/',body,'PATCH')
      await refresh()
    } catch {
      setError(true)
    } finally {
      setSaving(false)
    }
  }

  return <>
    <button aria-label={'Notifications, '+inbox.unread+' unread'} className="relative"
      onClick={()=>{dialog.current.showModal();void refresh()}}>
      <Bell/>
      {(error || inbox.unread>0) && <span className="absolute -right-1 -top-1 rounded-full bg-rose-600 px-1.5 text-xs text-white">{error?'!':inbox.unread}</span>}
    </button>
    <dialog ref={dialog} aria-label="Notifications">
      <button className="float-right" aria-label="Close notifications" onClick={()=>dialog.current.close()}><X/></button>
      <h2>Notifications</h2>
      {error ? <p role="alert">Could not sync notifications. <button onClick={refresh}>Retry</button></p> :
        <small>{inbox.unread} unread · Up to 50 alerts, unread first</small>}
      {inbox.unread>0 && <button disabled={saving} onClick={()=>mark({all:true})}>Mark all as read</button>}
      {!error && !inbox.items.length && <p className="my-5">No notifications yet.</p>}
      {inbox.items.map(item=><section key={item.id} className="border-t border-slate-400/30 pt-3">
        <div>
          <small>{item.project} · {new Date(item.created_at).toLocaleString()}</small>
          <strong>{item.kind==='assigned'?'Assigned to you':'New comment'} · {item.title}</strong>
        </div>
        {!item.read&&<button disabled={saving} className="justify-self-start primary" onClick={()=>mark({id:item.id})}>Mark as read</button>}
      </section>)}
    </dialog>
  </>
}
