import {useState} from 'react'

export default function Team({project, me, api, run, busy}) {
  const [notice, setNotice] = useState('')
  const owner = project.owner === me.id
  const path = 'projects/'+project.id+'/members/'

  function add(event) {
    event.preventDefault()
    const form = event.currentTarget
    const email = new FormData(form).get('email').trim()
    if (!window.confirm('Give '+email+' access to '+project.name+' and its tasks?')) return
    setNotice('')
    run(async()=>{
      const member = await api(path,{email})
      form.reset()
      setNotice(project.members.includes(member.id) ? 'Already a member.' : 'Member added.')
    })
  }

  function remove(person) {
    if (!window.confirm('Remove '+person.name+' from '+project.name+'? Their tasks in this project will become unassigned.')) return
    setNotice('')
    run(async()=>{
      await api(path+person.id+'/',{},'DELETE')
      setNotice('Member removed.')
    })
  }

  return <section className="team">
    {owner && <form onSubmit={add}>
      <h2>Add a team member</h2>
      <p>Use a registered TaskFlow email. Access starts immediately.</p>
      <div className="flex flex-wrap items-center gap-3">
        <input aria-label="Member email" type="email" name="email" placeholder="name@example.com" required className="min-w-0 flex-1 basis-48"/>
        <button disabled={busy} className="primary">Add member</button>
      </div>
    </form>}
    <div role="status">{notice}</div>
    <h2>Project team ({project.team.length})</h2>
    {project.team.map(person=>{
      const tasks=project.tasks.filter(t=>t.assignee===person.id)
      const done=tasks.filter(t=>t.status==='done').length
      return <article key={person.id} className="flex flex-wrap items-center gap-4">
        <span className="rounded-full bg-indigo-100 text-indigo-900 p-3 font-bold">{person.name.split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase()}</span>
        <div className="flex-1 min-w-0"><strong>{person.name}{person.id===me.id?' (you)':''}</strong>
          <small>{person.id===project.owner?'Owner':'Member'} · {tasks.length-done} open · {done} done</small>
        </div>
        {owner&&person.id!==me.id&&<button className="text-red-500" disabled={busy} onClick={()=>remove(person)}>Remove</button>}
      </article>
    })}
  </section>
}
