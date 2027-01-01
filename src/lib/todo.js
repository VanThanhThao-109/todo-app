export function createTask(title) {
  const name = title.trim()
  if (name.length === 0) {
    throw Object.assign(new Error('Tên công việc không được để trống'), { reason: 'empty' })
  }
  if (name.length > 100) {
    throw Object.assign(new Error('Tên công việc tối đa 100 ký tự'), { reason: 'too_long' })
  }
  return { id: crypto.randomUUID(), title: name, done: false }
}

export const toggleTask = (tasks, id) =>
  tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t))

export const removeTask = (tasks, id) => tasks.filter((t) => t.id !== id)

export function filterTasks(tasks, filter) {
  if (filter === 'active') return tasks.filter((t) => !t.done)
  if (filter === 'done') return tasks.filter((t) => t.done)
  return tasks
}

export const countRemaining = (tasks) => tasks.filter((t) => !t.done).length

export function loadTasks() {
  return JSON.parse(localStorage.getItem('todos') ?? '[]')
}
