export default function TaskFilters({project, filters, change, count, me}) {
  function bind(key) {
    return {value: filters[key] || '', onChange: e => change({...filters, [key]:e.target.value})}
  }
  return <>
    <div className="task-filters">
      <label>Search tasks<input type="search" placeholder="Title or description" {...bind('query')}/></label>
      <label>Priority<select {...bind('priority')}>
        <option value="">All priorities</option>
        {['low','medium','high','urgent'].map(x=><option key={x} value={x}>{x[0].toUpperCase()+x.slice(1)}</option>)}
      </select></label>
      <label>Assignee<select {...bind('assignee')}>
        <option value="">Everyone</option><option value="none">Unassigned</option>
        {project.team.map(u=><option key={u.id} value={u.id}>{u.name}{u.id===me.id?' (you)':''}</option>)}
      </select></label>
      <label>Deadline (UTC)<select {...bind('deadline')}>
        <option value="">All deadlines</option><option value="late">Overdue</option>
        <option value="today">Due today</option><option value="future">After today</option>
        <option value="none">No deadline</option>
      </select></label>
      <label>Exact due date<input type="date" {...bind('date')}/></label>
    </div>
    <div className="flex items-center justify-between flex-wrap">
      <small aria-live="polite">{count} of {project.tasks.length} tasks</small>
      <button onClick={()=>change({})}>Clear filters</button>
    </div>
    {!count&&<p>{project.tasks.length?'No tasks match these filters.':'No tasks in this project yet.'}</p>}
  </>
}
