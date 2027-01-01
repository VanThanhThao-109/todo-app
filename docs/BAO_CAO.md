# BÁO CÁO THỰC HÀNH
## CI/CD với GitHub Actions, Vercel và giám sát ứng dụng

## Thông tin

| Mục | Nội dung |
|---|---|
| Họ tên | …………………… |
| Mã số sinh viên | …………………… |
| Repo GitHub | https://github.com/……/todo-app |
| Website production | https://……….vercel.app |

Quy trình thực hiện: nhánh mới → pull request → CI chạy test → merge vào `main` → Vercel deploy → theo dõi bằng Firebase.

## Phần 1. Website và test

### 1.1. Khởi tạo dự án

```bash
npm create vite@latest todo-app -- --template react
cd todo-app
npm install
npm install -D vitest jsdom @testing-library/react @testing-library/dom @testing-library/jest-dom @testing-library/user-event @playwright/test
npx playwright install chromium
```

Thêm vào `scripts` trong `package.json`: `"test": "vitest run"`, `"test:e2e": "playwright test"`.

### 1.2. Cấu hình test

`vite.config.js`:

```js
import { defineConfig, configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: './src/setupTests.js',
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
})
```

`src/setupTests.js` (thêm `cleanup` để các test giao diện không để lại DOM cho nhau):

```js
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(cleanup)
```

`playwright.config.js`:

```js
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: 'http://localhost:4173' },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
  },
})
```


### 1.3. Logic xử lý (`src/lib/todo.js`)

Logic được viết thành hàm thuần, tách khỏi giao diện. `loadTasks()` ở bước này cố ý chưa xử lý lỗi (sẽ sửa ở Phần A).

```js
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
```


### 1.4. Giao diện (`src/App.jsx`)

```jsx
import { useEffect, useState } from 'react'
import {
  createTask, toggleTask, removeTask, filterTasks, countRemaining, loadTasks,
} from './lib/todo'

const FILTERS = [
  ['all', 'Tất cả'],
  ['active', 'Chưa xong'],
  ['done', 'Đã xong'],
]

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
      <h1>Quản lý công việc</h1>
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
    </main>
  )
}
```

`src/index.css`:

```css
body { font-family: system-ui, sans-serif; max-width: 480px; margin: 40px auto; padding: 0 16px; }
input:not([type]) { margin: 0 8px; padding: 6px; }
button { margin-right: 6px; padding: 6px 10px; }
button[aria-pressed='true'] { font-weight: bold; }
li { margin: 8px 0; }
li label { margin-right: 12px; }
[role='alert'] { color: #c00; }
```


### 1.5. Test

Unit test, `src/lib/todo.test.js`:

```js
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
```

Test giao diện, `src/App.test.jsx`:

```jsx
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
```

Test E2E, `e2e/todo.spec.js`:

```js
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
```


### 1.6. Kết quả

| Mức test | Số lượng | Yêu cầu |
|---|---|---|
| Unit | 9 | ≥ 6 |
| Giao diện | 3 | ≥ 3 |
| E2E | 2 | ≥ 2 |

```bash
npm test
npm run test:e2e
git init
git add .
git commit -m "Todo app kèm test và CI"
git branch -M main
git remote add origin https://github.com/<tài-khoản>/todo-app.git
git push -u origin main
```

![Kết quả npm test](images/01-npm-test.png)

![Kết quả npm run test:e2e](images/02-test-e2e.png)

## Phần 2. GitHub Actions

File `.github/workflows/ci.yml`:

```yaml
name: CI
on:
  pull_request:
  push:
    branches: [main]
jobs:
  unit-and-build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v6
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run build
  e2e:
    needs: unit-and-build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v6
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npm run test:e2e
```


- `on`: workflow chạy với mọi pull request và mỗi lần `main` thay đổi.
- `npm ci`: cài đúng phiên bản trong `package-lock.json`.
- `needs: unit-and-build`: E2E chỉ chạy khi unit test và build đã qua.

![Workflow xanh trong tab Actions](images/03-actions-xanh.png)

### Thử làm test sai

```bash
git checkout -b thu-loi
# Trong src/App.test.jsx đổi 'Còn 1 việc' thành 'Còn 2 việc'
git commit -am "Thử test sai"
git push -u origin thu-loi
```

Mở pull request, xem log của job bị đỏ, chụp ảnh rồi đóng pull request (không merge).

![Pull request bị CI báo đỏ](images/04-pr-do.png)

![Dòng log chỉ ra test sai](images/05-log-loi.png)

Dòng log lỗi: ……………………

## Phần 3. Bảo vệ nhánh main và pull request

### 3.1. Cấu hình

Vào **Settings → Branches → Add branch protection rule**, nhánh `main`:

- Bật **Require a pull request before merging**, số người duyệt là 0.
- Bật **Require status checks to pass**, chọn `unit-and-build` và `e2e`.
- Bật **Require branches to be up to date before merging**.
- Bật **Do not allow bypassing the above settings**, nếu không chủ repo vẫn push thẳng được.

![Cấu hình bảo vệ nhánh](images/06-bao-ve-nhanh.png)

### 3.2. Thử push thẳng lên main

```bash
git checkout main
git pull
git commit --allow-empty -m "Thử push thẳng"
git push origin main
git reset --hard origin/main   # bỏ commit thử
```

![Thông báo bị từ chối](images/07-push-bi-tu-choi.png)

Thông báo GitHub trả về: ……………………

![Nút merge bị khóa khi test đỏ](images/08-merge-bi-khoa.png)

### 3.3. Quy trình cho mỗi thay đổi

```bash
git checkout main && git pull
git checkout -b <tên-nhánh>
# sửa code và test
git add . && git commit -m "Mô tả thay đổi"
git push -u origin <tên-nhánh>
```

Mở pull request, ghi mô tả, xem lại tab **Files changed**, chờ CI xanh, merge rồi xóa nhánh.

| Pull request | Nhánh | Nội dung | Link |
|---|---|---|---|
| 1 | feature/doi-tieu-de | Đổi tiêu đề trang (Phần 4) | …… |
| 2 | feature/crashlytics | Theo dõi lỗi (Phần A) | …… |
| 3 | fix/du-lieu-hong | Sửa lỗi dữ liệu hỏng (Phần A) | …… |
| 4 | feature/analytics | Sự kiện hành vi (Phần B) | …… |

![Danh sách pull request đã merge](images/09-pr-da-merge.png)

## Phần 4. Deploy lên Vercel

1. Đăng nhập Vercel bằng GitHub, chọn **Add New → Project**, chọn repo.
2. Giữ lệnh build `npm run build`, thư mục `dist`, bấm **Deploy**.
3. Trong phần cài đặt Git, kiểm tra Production Branch là `main`.
4. Ở nhánh `feature/doi-tieu-de`, đổi nội dung `<h1>` trong `src/App.jsx`, mở pull request, mở link preview để so sánh với production.
5. Merge và bấm giờ đến khi production đổi tiêu đề.

| Mục | Kết quả |
|---|---|
| Link preview | …… |
| Link production | …… |
| Thời gian từ lúc merge đến lúc cập nhật | …… giây |

![Website trên Vercel](images/10-production.png)

![Bản preview](images/11-preview.png)

Bản preview dành cho người phát triển kiểm tra trước khi merge. Bản production dành cho người dùng thật và chỉ đổi khi `main` thay đổi.

## Phần mở rộng A. Firebase Crashlytics

### A.1. Cấu hình

1. Tạo project Firebase (bật Google Analytics), thêm Web app, chuyển sang gói Blaze và đặt cảnh báo ngân sách.
2. Vào **DevOps & Engagement → Crashlytics**, chọn web app, bấm **Set up Crashlytics**.
3. Tạo file `.env.local` (không commit), và khai báo đúng các biến này trên Vercel cho Production và Preview:

```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_MEASUREMENT_ID=
```

### A.2. Code (nhánh `feature/crashlytics`)

```bash
npm install firebase
```

`src/lib/firebase.js`:

```js
import { initializeApp, getApps, getApp } from '@firebase/app'
import { getCrashlytics } from '@firebase/crashlytics'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
}

// Không bật Firebase khi chạy test hoặc khi không có cấu hình (GitHub Actions)
const enabled = config.apiKey && import.meta.env.MODE !== 'test'

export const app = enabled
  ? (getApps().length === 0 ? initializeApp(config) : getApp())
  : null

// Khởi tạo ngay khi nạp file, TRƯỚC khi React render, để bắt được cả lỗi lúc render đầu
export const crashlytics = app
  ? getCrashlytics(app, { appVersion: import.meta.env.VITE_APP_VERSION })
  : null
```

Khác đề bài: Crashlytics được khởi tạo ngay trong file này thay vì dùng component `<FirebaseCrashlytics />` trong `App`. Component đó chỉ khởi tạo sau khi `App` render thành công, nên sẽ bỏ lỡ lỗi xảy ra ngay lần render đầu (trường hợp dữ liệu hỏng).

Thêm vào `vite.config.js`, bên trong `defineConfig`, để gắn mã commit làm phiên bản:

```js
define: {
  'import.meta.env.VITE_APP_VERSION': JSON.stringify(
    (process.env.VERCEL_GIT_COMMIT_SHA || 'local').slice(0, 7),
  ),
},
```

Thêm vào `src/App.jsx`:

```jsx
import './lib/firebase'

// đặt ngoài component App
const showDebug = new URLSearchParams(window.location.search).get('debug') === '1'

function handleTestCrash() {
  throw new Error('Lỗi thử Crashlytics')
}

// đặt trong phần return, trước </main>
{showDebug && <button onClick={handleTestCrash}>Gây lỗi thử</button>}
```

### A.3. Thực nghiệm 1: lỗi thử

Mở bản production với `?debug=1`, bấm **Gây lỗi thử**, chờ lỗi xuất hiện trong Crashlytics.

Thời gian chờ thực tế: …… phút.

![Lỗi thử trên Crashlytics](images/12-loi-thu.png)

### A.4. Thực nghiệm 2: dữ liệu hỏng

Trên production: **F12 → Application → Local Storage**, sửa khóa `todos` thành `{hỏng`, tải lại trang.

![Trang trắng](images/13-trang-trang.png)

![Issue crash có mã phiên bản](images/14-issue-crash.png)

Thông báo lỗi: …… | Phiên bản: …… | Trình duyệt: ……

### A.5. Sửa lỗi (nhánh `fix/du-lieu-hong`)

Trong `src/lib/todo.js`, thêm import và thay `loadTasks()`:

```js
import { recordError } from '@firebase/crashlytics'
import { crashlytics } from './firebase'

export function loadTasks() {
  try {
    return JSON.parse(localStorage.getItem('todos') ?? '[]')
  } catch (err) {
    if (crashlytics) recordError(crashlytics, err)
    return []
  }
}
```

Test hồi quy, thêm vào `src/lib/todo.test.js` (nhớ thêm `loadTasks` vào dòng import):

```js
describe('loadTasks', () => {
  it('trả về [] khi dữ liệu trong localStorage bị hỏng', () => {
    localStorage.setItem('todos', '{hỏng')
    expect(loadTasks()).toEqual([])
  })
})
```

Sau khi merge và deploy, lặp lại thao tác làm hỏng dữ liệu.

Link pull request sửa lỗi: ……

![Lỗi đã bắt sau khi sửa](images/15-loi-da-bat.png)

### A.6. Trả lời câu hỏi

**Vì sao test ở Phần 1 không phát hiện lỗi này?** Không test nào đưa dữ liệu hỏng vào `localStorage`. Test giao diện xóa sạch dữ liệu trước mỗi lần chạy, còn E2E chỉ tạo dữ liệu hợp lệ qua giao diện. Test xanh chỉ chứng minh các trường hợp đã viết test là đúng.

**Biết bản sửa đã có hiệu lực nhờ thông tin nào?** Nhờ phiên bản (mã commit) gắn với lỗi: lỗi mới mang mã commit của bản sửa, được ghi nhận là lỗi đã bắt, và trang không còn trắng.

## Phần mở rộng B. Firebase Analytics

### B.1. Code (nhánh `feature/analytics`)

`src/lib/analytics.js`:

```js
import { getAnalytics, isSupported, logEvent } from 'firebase/analytics'
import { app } from './firebase'

let analytics = null
if (app) {
  isSupported().then((ok) => {
    if (ok) analytics = getAnalytics(app)
  })
}

export function track(name, params) {
  if (analytics) logEvent(analytics, name, params)
}
```

Trong `src/App.jsx`, thêm `import { track } from './lib/analytics'` rồi gọi:

| Vị trí | Dòng thêm vào |
|---|---|
| `handleAdd`, sau `setError('')` | `track('add_task', { title_length: task.title.length })` |
| `handleAdd`, trong `catch` | `track('task_invalid', { reason: err.reason })` |
| `handleToggle` | `if (!task.done) track('complete_task')` |
| `handleRemove` | `track('delete_task', { was_done: task.done })` |
| `handleFilter` | `track('change_filter', { filter: key })` |

Không gửi tên công việc lên Analytics, chỉ gửi con số và mã phân loại.

### B.2. Kiểm tra bằng DebugView

Bật Google Analytics Debugger, tải lại bản production, mở **Analytics → DebugView**. Khai báo `title_length`, `reason`, `was_done`, `filter` ở **Custom definitions**.

![DebugView có các sự kiện](images/16-debugview.png)

### B.3. Số liệu người dùng

Số người dùng thử: …… | Ngày dùng thử: …… | Ngày đọc số liệu: ……

| Sự kiện | Số lần | Ghi chú (tham số) |
|---|---|---|
| add_task | …… | |
| task_invalid | …… | empty: …… / too_long: …… |
| complete_task | …… | |
| delete_task | …… | đã xong: …… / chưa xong: …… |
| change_filter | …… | all: …… / active: …… / done: …… |

![Báo cáo sự kiện](images/17-so-lieu.png)

| Nhận xét (có số liệu) | Đề xuất thay đổi |
|---|---|
| 1. Tỉ lệ complete_task / add_task là …… | …… |
| 2. Bộ lọc dùng nhiều nhất là ……, với …… lần | …… |
| 3. task_invalid xảy ra …… lần, chủ yếu do …… | …… |

## Kết luận

……………………
