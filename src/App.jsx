import { useEffect, useState } from 'react'
import {
  createTask, toggleTask, removeTask, filterTasks, countRemaining, loadTasks,
} from './lib/todo'
import './lib/firebase'
import { track } from './lib/analytics'

const FILTERS = [
  ['all', 'Tất cả'],
  ['active', 'Chưa xong'],
  ['done', 'Đã xong'],
]

const showDebug = new URLSearchParams(window.location.search).get('debug') === '1'

function handleTestCrash() {
  throw new Error('Lỗi thử Crashlytics')
}

export default function App() {
  const [tasks, setTasks] = useState(loadTasks)
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    localStorage.setItem('todos', JSON.stringify(tasks))
  }, [tasks])

  function handleAdd(e) {
    e.preventDefault()
    try {
      const task = createTask(title)
      setTasks([...tasks, task])
      setTitle('')
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }

  function handleToggle(task) {
    setTasks(toggleTask(tasks, task.id))
  }

  function handleRemove(task) {
    setTasks(removeTask(tasks, task.id))
  }

  function handleFilter(key) {
    setFilter(key)
  }

  return (
    <main>
      <h1>Quản lý công việc của tôi</h1>
      <form onSubmit={handleAdd}>
        <label htmlFor="title">Tên công việc</label>
        <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button type="submit">Thêm</button>
      </form>
      {error && <p role="alert">{error}</p>}

      <div>
        {FILTERS.map(([key, label]) => (
          <button key={key} aria-pressed={filter === key} onClick={() => handleFilter(key)}>
            {label}
          </button>
        ))}
      </div>

      <ul>
        {filterTasks(tasks, filter).map((task) => (
          <li key={task.id}>
            <label>
              <input type="checkbox" checked={task.done} onChange={() => handleToggle(task)} />
              {task.title}
            </label>
            <button onClick={() => handleRemove(task)}>Xóa</button>
          </li>
        ))}
      </ul>
      <p>Còn {countRemaining(tasks)} việc</p>
      {showDebug && <button onClick={handleTestCrash}>Gây lỗi thử</button>}
    </main>
  )
}
