import { test, expect } from '@playwright/test'

async function addTask(page, name) {
  await page.getByLabel('Tên công việc').fill(name)
  await page.getByRole('button', { name: 'Thêm' }).click()
}

test('thêm, hoàn thành rồi lọc', async ({ page }) => {
  await page.goto('/')
  await addTask(page, 'Nộp báo cáo')
  await page.getByRole('checkbox', { name: 'Nộp báo cáo' }).check()
  await expect(page.getByText('Còn 0 việc')).toBeVisible()
  await page.getByRole('button', { name: 'Chưa xong' }).click()
  await expect(page.getByText('Nộp báo cáo')).toBeHidden()
})

test('tải lại trang vẫn còn dữ liệu', async ({ page }) => {
  await page.goto('/')
  await addTask(page, 'Học CI/CD')
  await page.reload()
  await expect(page.getByText('Học CI/CD')).toBeVisible()
})
