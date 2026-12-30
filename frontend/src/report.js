export const statuses = {todo:'To do',in_progress:'In progress',review:'Review',done:'Done'}
export const deadlines = {late:'Overdue',today:'Today',soon:'Next 7 days',later:'Later',none:'No deadline'}

export function report(groups,today) {
  const week = new Date(Date.parse(today)+7*86400000).toISOString().slice(0,10)
  const people = new Map()
  const rows = []
  for(const project of groups) {
    for(const member of project.team) people.set(member.id,member.name)
    for(const task of project.tasks) {
      const due=task.due_date
      const deadline=task.status==='done'?'':!due?'none':due<today?'late':due===today?'today':due<=week?'soon':'later'
      rows.push({...task,projectName:project.name,deadline,person:task.assignee||'none'})
    }
  }
  for(const row of rows) if(!people.has(row.person))
    people.set(row.person,row.person==='none'?'Unassigned':'Former member')
  rows.sort((a,b)=>(a.due_date||'z').localeCompare(b.due_date||'z'))
  const active=rows.filter(row=>row.status!=='done')
  const completed=rows.length-active.length
  return {rows,people,active,completed,rate:rows.length?Math.round(completed/rows.length*1000)/10:0}
}

export function csv(rows, people) {
  function cell(value) {
    const text=String(value??'')
    const safe=/^\s*[=+@-]|^[\t\r\n]/.test(text)?"'"+text:text
    return '"'+safe.replaceAll('"','""')+'"'
  }
  const data=rows.map(t=>[t.projectName,t.title,people.get(t.person),statuses[t.status],t.priority,t.due_date,deadlines[t.deadline]])
  return [['Project','Task','Assignee','Status','Priority','Due date (UTC)','Deadline group'],...data]
    .map(line=>line.map(cell).join(',')).join('\r\n')
}
