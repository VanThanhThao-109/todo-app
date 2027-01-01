import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { it, expect, beforeEach } from 'vitest'
import App from './App'

beforeEach(() => localStorage.clear())

async function addTask(user, name) {
  await user.type(screen.getByLabelText('Tên công việc'), name)
  await user.click(screen.getByRole('button', { name: 'Thêm' }))
}

it('thêm việc mới và cập nhật bộ đếm', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addTask(user, 'Mua sữa')
  expect(screen.getByText('Mua sữa')).toBeInTheDocument()
  expect(screen.getByText('Còn 1 việc')).toBeInTheDocument()
})

it('báo lỗi khi tên chỉ có khoảng trắng', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addTask(user, '   ')
  expect(screen.getByRole('alert')).toBeInTheDocument()
  expect(screen.getByText('Còn 0 việc')).toBeInTheDocument()
})

it('xóa công việc', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addTask(user, 'Mua sữa')
  await user.click(screen.getByRole('button', { name: 'Xóa' }))
  expect(screen.queryByText('Mua sữa')).not.toBeInTheDocument()
})
