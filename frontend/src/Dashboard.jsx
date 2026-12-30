import {
  getNetworkErrorMessage,
  getHttpErrorMessage,
} from "./utils/apiErrors";

import { fetchWithTimeout } from "./utils/apiRequest";



import Analytics from './Analytics'
import TaskFilters from './TaskFilters'
import {matches, overdue, visibleTasks} from './filters'
import Profile from './Profile'
import Notifications from './Notifications'
import Team from './Team'
import TaskDetails from './TaskDetails'
import { useState, useEffect, useRef } from 'react'
import {ChartColumn, UserRound, Users, LayoutDashboard, FolderOpen, Columns3, Moon, Sun, LogOut, Plus, Layers, ArrowUpRight, CalendarDays, RefreshCw, Menu, X} from 'lucide-react'
import './dashboard.css'

const stages = {todo:'To do', in_progress:'In progress', review:'Review', done:'Done'}
const colors = ['#939fb6','#6471ed','#e9a647','#16b593']
const nav = [LayoutDashboard, FolderOpen, Columns3, Users, UserRound, ChartColumn]
const names = ['Overview','Projects','Kanban','Team','Profile','Analytics']
const percent = tasks => tasks.length ? Math.round(100*tasks.filter(t=>t.status==='done').length/tasks.length) : 0

export default function Dashboard({tokens, exit}) {
  const [dark,theme] = useState(localStorage.theme==='night')
  const [page,go] = useState(0)
  const [menuOpen,setMenuOpen] = useState(false)
  const [selected,pick] = useState('')
  const [data,set] = useState()
  const [error,fail] = useState('')
  const [busy,lock] = useState(false)
  const [details,openTask] = useState(null)
  const [modal,show] = useState('')
  const session = useRef(tokens)
  const refreshing = useRef()
  async function api(path, body, method = 'POST', retry = true) {
  const multipart = body instanceof FormData;

  let response;

  try {
    response = await fetchWithTimeout('/api/' + path, {
      credentials: 'omit',
      headers: {
        Authorization: 'Bearer ' + session.current.access,
        ...(multipart ? {} : {
          'Content-Type': 'application/json'
        }),
      },
      method: body ? method : 'GET',
      body: multipart ? body : JSON.stringify(body),
    });
  } catch (error) {
    throw new Error(getNetworkErrorMessage(error));
  }

  if (response.status === 401 && retry) {
    refreshing.current ??= fetchWithTimeout('/api/auth/refresh/', {
      method: 'POST',
      credentials: 'omit',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        refresh: session.current.refresh,
      }),
    })
      .catch(error => {
        throw new Error(getNetworkErrorMessage(error));
      })
      .then(async r => {
        if (!r.ok) {
          throw new Error(getHttpErrorMessage(r.status));
        }

        session.current = {
          ...session.current,
          ...await r.json(),
        };
      })
      .finally(() => {
        refreshing.current = null;
      });

    await refreshing.current;

    return api(path, body, method, false);
  }

  if (path.endsWith('/members/') && response.status === 404) {
    throw new Error(
      'Check the registered email and your project access.'
    );
  }

  if (path.endsWith('/members/') && response.status === 400) {
    throw new Error(
      'Use a valid registered email other than the owner’s.'
    );
  }

  if (response.status === 400 && path.startsWith('auth/')) {
    const errors = await response.json().catch(() => null);

    throw new Error(
      errors
        ? Object.values(errors).flat().join(' ')
        : getHttpErrorMessage(400)
    );
  }

  if (!response.ok) {
    throw new Error(getHttpErrorMessage(response.status));
  }

  return response.status === 204
    ? null
    : response.json();
}
  async function load(){
    const [me,summary,projects]=await Promise.all(['auth/profile/','analytics/dashboard/','projects/'].map(p=>api(p)))
    const groups=await Promise.all(projects.map(async p=>({...p,tasks:await api('projects/'+p.id+'/tasks/')})))
    set({me,summary,groups})
  }
  async function run(action){
    lock(true); fail('')
    try{if(action) await action(); await load()}catch(e){fail(e.message)}finally{lock(false)}
  }
  useEffect(()=>{const timer=setTimeout(()=>run(),0);return ()=>clearTimeout(timer)},[])
  const [query, search] = useState('')
  const [filters, change] = useState({})
  function choose(id){pick(id);change({})}
  function board(id){choose(id);go(2)}
  const {me,summary:s,groups=[]}=data||{}
  const p=groups.find(g=>g.id===selected)||groups[0]
  const projects=groups.filter(g=>matches(query,g.name,g.description))
  const [today,setToday]=useState(()=>new Date().toISOString().slice(0,10))
  useEffect(()=>{
    const tick=()=>setToday(new Date().toISOString().slice(0,10))
    const timer=setInterval(tick,30000)
    document.addEventListener('visibilitychange',tick)
    return ()=>{
      clearInterval(timer)
      document.removeEventListener('visibilitychange',tick)
    }
  },[])
  const tasks=visibleTasks(p?.tasks||[],filters,today)
  const owner=p?.owner===me?.id
  const editable=t=>owner||t.assignee===me.id
  function move(t,status){
    if(!busy && t && editable(t) && t.status!==status)
      run(()=>api('projects/'+p.id+'/tasks/'+t.id+'/',{status},'PATCH'))
  }
  function create(e){
    e.preventDefault()
    const fields=Object.fromEntries(new FormData(e.currentTarget))
    if(!fields.due_date) delete fields.due_date
    run(async()=>{
      if(modal==='project'){
        const created=await api('projects/',fields)
        board(created.id)
      }else await api('projects/'+p.id+'/tasks/',fields)
      show('')
    })
  }
  let angle=0
  const gradient=s?.total_tasks ? Object.keys(stages).map((k,i)=>{
    const start=angle
    angle+=360*s.by_status[k]/s.total_tasks
    return colors[i]+' '+start+'deg '+angle+'deg'
  }).join(',') : '#939fb633 0deg 360deg'
  const alert=error&&<p role="alert">{error}</p>
  return <div className={'flow '+(dark?'night':'')}>
    <aside className={menuOpen ? 'menu-open' : ''}>
      <strong><Layers size={28}/> TaskFlow Pro</strong>
      <button
        type="button"
        className="mobile-menu-toggle"
        aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
        aria-expanded={menuOpen}
        aria-controls="workspace-navigation"
        onClick={()=>setMenuOpen(open=>!open)}
      >
        {menuOpen ? <X/> : <Menu/>}
      </button>
      <nav id="workspace-navigation" aria-label="Workspace navigation">
      {nav.map((Icon,i)=><button key={i} aria-current={page===i?'page':undefined} onClick={()=>{go(i);setMenuOpen(false)}}><Icon/>{names[i]}</button>)}
      <footer/>
      <button aria-label="Toggle theme" onClick={()=>{localStorage.theme=dark?'day':'night';theme(!dark)}}>{dark?<Sun/>:<Moon/>}<span>{dark?'Light':'Dark'} mode</span></button>
      <button aria-label="Sign out" onClick={async()=>{try{await api('auth/logout/',{refresh:session.current.refresh})}catch{ /* Clear local credentials even if offline. */ }finally{exit(null)}}}><LogOut/><span>Sign out</span></button>
      </nav>
    </aside>
    <main>
      <header><div><small>WORKSPACE / {names[page].toUpperCase()}</small>
        <h1>{page===0?'Welcome back'+(me?.first_name?', '+me.first_name:''):names[page]}</h1></div>
        {data&&<Notifications api={api}/>}
        <button aria-label="Refresh workspace" disabled={busy} onClick={()=>run()}><RefreshCw/></button>
        {data && page<4 && (page!==3||!p) && (page!==2||!p||owner)&&<button className="primary" disabled={busy} onClick={()=>show(page===2&&p?'task':'project')}><Plus/>New {page===2&&p?'task':'project'}</button>}
      </header>
      {!modal&&alert}
      {!data&&busy&&'Loading workspace…'}
      {data&&page===0&&<>
        <section className="metrics">{Object.entries({'Projects':s.total_projects,'Open tasks':s.pending_tasks,'Completed':s.completed_tasks,'Overdue':s.overdue_tasks}).map(([label,n],i)=>
          <article key={label}><small><i style={{background:colors[[1,0,3,2][i]]}}/>{label}</small><b>{n}</b></article>)}</section>
        <section className="charts">
          <article><h2>Task breakdown</h2><div className="breakdown">
            <div className="ring" style={{background:'conic-gradient('+gradient+')'}}><b>{s.completion_rate_percent}%<small>complete</small></b></div>
            <div>{Object.entries(stages).map(([k,name],i)=><div className="row" key={k}><i style={{background:colors[i]}}/>{name}<b>{s.by_status[k]}</b></div>)}</div>
          </div></article>
          <article><h2>Project progress</h2>{groups.slice(0,4).map(g=><div key={g.id} className="bar"><div className="row">{g.name}<b>{percent(g.tasks)}%</b></div><progress max="100" value={percent(g.tasks)}/></div>)}
          {!groups.length&&'Create your first project to track progress.'}</article>
        </section>
      </>}
      {page<2&&<><h2>Your projects</h2>
        <div className="flex gap-2 flex-wrap">
          <input type="search" aria-label="Search projects" placeholder="Search projects" value={query} onChange={e=>search(e.target.value)}/>
          {query&&<button onClick={()=>search('')}>Clear search</button>}
        </div>
        {groups.length>0&&!projects.length&&<p>No matching projects.</p>}
        <section className="cards">{projects.map(g=><button key={g.id} onClick={()=>board(g.id)}>
        <FolderOpen/><strong>{g.name}</strong><ArrowUpRight/><small>{g.tasks.length} tasks · {g.members.length+1} on team</small>
      </button>)}</section></>}
      {data&&page<4&&!groups.length&&<p>No projects yet. Select New project to begin.</p>}
      {page===5&&data&&<Analytics groups={groups} today={today} board={board}/>}
      {page===4&&me&&<Profile me={me} api={api} exit={exit} update={profile=>{
        set(old=>({...old,me:profile}))
        void run()
      }}/>}
      {page===3&&p&&<>
        <select aria-label="Team project" disabled={busy} value={p.id} onChange={e=>choose(e.target.value)}>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>
        <Team key={p.id} project={p} me={me} api={api} run={run} busy={busy}/>
      </>}
      {page===2&&p&&<>
        <select aria-label="Project" value={p.id} onChange={e=>choose(e.target.value)}>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>
        <TaskFilters project={p} filters={filters} change={change} count={tasks.length} me={me}/>
        <section className="board">{Object.entries(stages).map(([k,label],i)=>{
          const list=tasks.filter(t=>t.status===k)
          return <div key={k} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();move(p.tasks.find(t=>t.id===e.dataTransfer.getData('text/plain')),k)}}>
            <h2><i style={{background:colors[i]}}/>{label} · {list.length}</h2>
            {list.map(t=><article key={t.id} draggable={editable(t)&&!busy} onDragStart={e=>e.dataTransfer.setData('text/plain',t.id)}>
              <em>{t.priority}</em><h3>{t.title}</h3><p>{t.description}</p>
              {t.due_date&&<small className={overdue(t,today)?'late':''}><CalendarDays/>{t.due_date}{overdue(t,today)?' · Overdue':''}</small>}
              {editable(t)&&<select disabled={busy} aria-label={'Status of '+t.title} value={k} onChange={e=>move(t,e.target.value)}>{Object.entries(stages).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>}
              <small>{p.team?.find(person=>person.id===t.assignee)?.name || 'Unassigned'}</small>
              <button className="details" onClick={()=>openTask(t)}>Details &amp; comments</button>
            </article>)}
          </div>
        })}</section>
      </>}
    </main>
    {details&&<TaskDetails task={details} project={p} owner={owner} api={api} close={()=>openTask(null)} reload={()=>run()}/>}
    {modal&&<div className="shade"><form role="dialog" aria-label={'New '+modal} onSubmit={create}>
      <button aria-label="Close" type="button" onClick={()=>show('')}><X/></button>
      <h2>New {modal}</h2>{alert}
      <label>Name<input autoFocus required pattern=".*\S.*" maxLength={150} name={modal==='task'?'title':'name'}/></label>
      <label>Description<textarea name="description"/></label>
      {modal==='task'&&<><label>Priority<select name="priority" defaultValue="medium">{['low','medium','high','urgent'].map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Due date<input name="due_date" type="date"/></label></>}
      <button disabled={busy} className="primary">Create {modal}</button>
    </form></div>}
  </div>
}
