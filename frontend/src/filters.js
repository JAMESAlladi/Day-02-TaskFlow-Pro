export function matches(query, ...values) {
  return values.join(' ').toLowerCase().includes(query.trim().toLowerCase())
}

export function overdue(task, today) {
  return Boolean(task.due_date && task.due_date < today && task.status !== 'done')
}

export function visibleTasks(tasks, filters, today) {
  const {query='', priority, assignee, deadline, date} = filters
  return tasks.filter(task => {
    if (!matches(query, task.title, task.description)) return false
    if (priority && priority !== task.priority) return false
    if (assignee && assignee !== (task.assignee || 'none')) return false
    if (date && date !== task.due_date) return false
    switch (deadline) {
      case 'late': return overdue(task, today)
      case 'today': return task.due_date === today
      case 'future': return task.due_date > today
      case 'none': return !task.due_date
      default: return true
    }
  })
}
