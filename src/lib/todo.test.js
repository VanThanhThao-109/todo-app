import { describe, it, expect } from 'vitest'
import { createTask, toggleTask, removeTask, filterTasks, countRemaining } from './todo'

const tasks = [
  { id: '1', title: 'A', done: false },
  { id: '2', title: 'B', done: true },
]

describe('createTask', () => {
  it('từ chối tên 0 ký tự', () => {
    expect(() => createTask('')).toThrow()
  })
  it('từ chối tên chỉ có khoảng trắng', () => {
    expect(() => createTask('   ')).toThrow()
  })
  it('chấp nhận tên 1 ký tự', () => {
    expect(createTask('a').title).toBe('a')
  })
  it('chấp nhận tên đúng 100 ký tự', () => {
    expect(createTask('a'.repeat(100)).title).toHaveLength(100)
  })
  it('từ chối tên 101 ký tự', () => {
    expect(() => createTask('a'.repeat(101))).toThrow()
  })
})

describe('xử lý danh sách', () => {
  it('đảo trạng thái hoàn thành', () => {
    expect(toggleTask(tasks, '1')[0].done).toBe(true)
  })
  it('xóa đúng công việc', () => {
    expect(removeTask(tasks, '1')).toEqual([tasks[1]])
  })
  it('lọc việc đã xong và chưa xong', () => {
    expect(filterTasks(tasks, 'done')).toEqual([tasks[1]])
    expect(filterTasks(tasks, 'active')).toEqual([tasks[0]])
  })
  it('đếm việc còn lại', () => {
    expect(countRemaining(tasks)).toBe(1)
  })
})
