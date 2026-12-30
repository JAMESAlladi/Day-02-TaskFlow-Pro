import { useState } from 'react'
import { Download } from 'lucide-react'
import { report, statuses, deadlines, csv } from './report'

function Bars({title,labels,field,rows,filter,select}) {
  const counts=new Map()
  for(const item of rows) counts.set(item[field],(counts.get(item[field])||0)+1)
  const max=Math.max(1,...counts.values())
  return <article><h2>{title}</h2>
    {labels.map(([key,label])=>{
      const count=counts.get(key)||0
      const selected=filter?.field===field&&filter.key===key
      return <button key={key} aria-pressed={selected} className="metric-bar"
        onClick={()=>select(selected?null:{field,key,label})}>
        <span>{label}</span><b>{count}</b>
        <span className="track"><span style={{width:100*count/max+'%'}}/></span>
      </button>
    })}
  </article>
}

export default function Analytics({groups,today,board}) {
  const [scope,choose]=useState('')
  const [filter,select]=useState(null)
  const {rows,people,active,completed,rate}=report(groups.filter(g=>!scope||scope===g.id),today)
  const shown=filter?rows.filter(r=>r[filter.field]===filter.key&&(filter.field!=='person'||r.status!=='done')):rows
  function download(){
    const url=URL.createObjectURL(new Blob([csv(shown,people)],{type:'text/csv;charset=utf-8'}))
    const link=document.createElement('a')
    link.href=url
    link.download='TaskFlow-'+today+'.csv'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  return <div className="analysis-page">
    <div className="flex flex-wrap gap-3 justify-between">
      <select aria-label="Report project" value={scope} onChange={e=>{choose(e.target.value);select(null)}}>
        <option value="">All projects</option>
        {groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}
      </select>
      <button className="primary" disabled={!shown.length} onClick={download}><Download/>Export CSV ({shown.length})</button>
    </div>
    <section className="metrics">
      {Object.entries({'Open tasks':active.length,Completed:completed,Completion:rate+'%',Overdue:active.filter(t=>t.deadline==='late').length}).map(([key,n])=>
        <article key={key}><small>{key}</small><b>{n}</b></article>)}
    </section>
    <p>As of {today} UTC. Select a bar to filter the task report and CSV.</p>
    <section className="report-bars">
      <Bars title="Task status" labels={Object.entries(statuses)} rows={rows} field="status" filter={filter} select={select}/>
      <Bars title="Open deadlines" labels={Object.entries(deadlines)} rows={active} field="deadline" filter={filter} select={select}/>
      <Bars title="Open tasks by person" labels={[...people]} rows={active} field="person" filter={filter} select={select}/>
    </section>
    <div className="flex items-baseline gap-4 flex-wrap">
      <h2>Task report · {shown.length}{filter?' · '+filter.label:''}</h2>
      {filter&&<button onClick={()=>select(null)}>Clear filter</button>}
    </div>
    {!shown.length&&<p>No tasks in this view.</p>}
    {shown.map(t=><button className="report-row" key={t.id} onClick={()=>board(t.project)}>
      <span><strong>{t.title}</strong><small>{t.projectName}</small></span>
      <span>{people.get(t.person)}</span><span>{statuses[t.status]}</span>
      <span className={t.deadline==='late'?'late':''}>{t.due_date||'No deadline'}</span>
    </button>)}
  </div>
}
