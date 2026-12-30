import { useEffect, useRef, useState } from 'react'

export default function TaskDetails({task, project, owner, api, close, reload}) {
  const draft = useRef(null)
  const dialog = useRef(null)
  const [comments, setComments] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const path = 'projects/'+project.id+'/tasks/'+task.id+'/'
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    let active = true
    api(path+'comments/').then(rows => {if(active) setComments(rows)})
      .catch(e => {if(active) setError(e.message)})
    return () => { active=false; element.close() }
  }, [path, api])

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    const action = event.nativeEvent.submitter?.value
    if(fields.body===undefined && action!=='delete' && draft.current.value.trim()){
      setError('Post your comment before saving the task, or clear the draft.')
      draft.current.focus()
      return
    }
    if(action==='delete' && !window.confirm('Delete “'+task.title+'” and all its comments permanently?')) return
    setBusy(true)
    setError('')
    try {
      if(fields.body !== undefined) {
        const comment = await api(path+'comments/', fields)
        setComments(old=>[...old,comment])
        form.reset()
      } else {
        if(action==='delete') await api(path, {}, 'DELETE')
        else await api(path,{...fields,assignee:fields.assignee||null,due_date:fields.due_date||null},'PATCH')
        close()
        await reload()
      }
    } catch(e) {setError(e.message)}
    finally {setBusy(false)}
  }

  return <dialog ref={dialog} aria-label="Task details" onCancel={close}>
    <button className="float-right" onClick={close}>Close</button>
    <h2>Task details</h2>
    {error&&<p role="alert">{error}</p>}
    {owner ? <form onSubmit={submit}>
      <label>Title<input required maxLength={200} name="title" defaultValue={task.title}/></label>
      <label>Description<textarea name="description" defaultValue={task.description}/></label>
      <label>Assignee<select name="assignee" defaultValue={task.assignee||''}>
        <option value="">Unassigned</option>
        {project.team?.map(person=><option key={person.id} value={person.id}>{person.name}{person.id===project.owner?' (owner)':''}</option>)}
      </select></label>
      <div className="grid grid-cols-2 gap-3">
        <label>Priority<select name="priority" defaultValue={task.priority}>{['low','medium','high','urgent'].map(v=><option key={v}>{v}</option>)}</select></label>
        <label>Due date<input name="due_date" type="date" defaultValue={task.due_date||''}/></label>
      </div>
      <div className="flex justify-between">
        <button disabled={busy} className="primary">Save changes</button>
        <button disabled={busy} formNoValidate value="delete" className="text-red-500">Delete task</button>
      </div>
    </form> : <><h3>{task.title}</h3><p>{task.description}</p></>}
    <h3>Comments</h3>
    {comments?.length===0&&<p>No comments yet.</p>}
    {comments?.map(c=><div className="my-3" key={c.id}><strong>{c.author_name}</strong>
      <small>{new Date(c.created_at).toLocaleString()}</small><div className="whitespace-pre-wrap">{c.body}</div></div>)}
    <form onSubmit={submit}>
      <p>Post comments separately from task changes.</p><textarea ref={draft} aria-label="Comment" placeholder="Write a comment…" name="body" required maxLength={2000}/>
      <button className="primary" disabled={busy||!comments}>Post comment</button>
    </form>
  </dialog>
}
