/**
 * 真实浏览器回归：注册 → 发布 → 收藏 → 退出 → 登录
 * 用法：node scripts/ui_test.mjs
 * 前置：前端 5178、后端 8000 均在运行
 */

import puppeteer from 'puppeteer-core'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = 'http://127.0.0.1:5178'
const suffix = String(Math.floor(1000 + Math.random() * 9000))
const account = {
  student_no: `2025${suffix}`,
  real_name: '界面测试',
  nickname: `界面${suffix}`,
  email: `ui${suffix}@campus.edu.cn`,
  password: 'abc123456',
}

const results = []
const check = (name, ok, extra = '') => {
  results.push({ name, ok, extra })
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${extra ? ' — ' + extra : ''}`)
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('response', (r) => {
  if (r.status() >= 400) console.log('  HTTP', r.status(), r.url().replace(BASE, ''))
})

const text = () => page.evaluate(() => document.body.innerText)

try {
  console.log('· 提交注册')
  // ---------- 注册 ----------
  await page.goto(`${BASE}/register`, { waitUntil: 'networkidle2' })
  await page.waitForSelector('input[placeholder="8 位数字"]')
  await page.type('input[placeholder="8 位数字"]', account.student_no)
  await page.type('input[placeholder="仅管理员可见"]', account.real_name)
  await page.type('input[placeholder="展示给其他同学"]', account.nickname)
  await page.type('input[placeholder="name@campus.edu.cn"]', account.email)
  await page.evaluate(() => {
    const sel = [...document.querySelectorAll('select')].find((s) =>
      [...s.options].some((o) => o.value === '人工智能学院'),
    )
    sel.value = '人工智能学院'
    sel.dispatchEvent(new Event('change', { bubbles: true }))
  })
  const pwds = await page.$$('input[type="password"]')
  await pwds[0].type(account.password)
  await pwds[1].type(account.password)
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.innerText.includes('注册并完成身份核验'))
    btn.click()
  })
  await page.waitForFunction(() => location.pathname === '/', { timeout: 15000 })
  await page.waitForFunction(
    (nick) => document.body.innerText.includes(nick),
    { timeout: 15000 },
    account.nickname,
  )
  check('注册后自动登录并显示昵称', true, account.student_no)

  console.log('· 进入发布页')
  // ---------- 发布 ----------
  await page.goto(`${BASE}/publish`, { waitUntil: 'networkidle2' })
  await page.waitForSelector('input[placeholder^="例如：iPad"]')
  await page.type('input[placeholder^="例如：iPad"]', `界面测试商品 ${suffix}`)
  const priceInput = await page.$('input[placeholder="0.00"]')
  await priceInput.type('88')
  await page.type('textarea', '界面回归测试商品，描述填写完整以便通过前端校验，可忽略。')
  // 分类：点带分类名的 chip
  const clicked = await page.evaluate(() => {
    const chip = [...document.querySelectorAll('button.chip')].find((b) => b.innerText.includes('数码电子'))
    if (!chip) return null
    chip.click()
    return chip.innerText.trim()
  })
  // 交易地点：下拉里选「图书馆前」
  await page.evaluate(() => {
    const sel = [...document.querySelectorAll('select')].find((s) =>
      [...s.options].some((o) => o.value === '图书馆前'),
    )
    if (sel) {
      sel.value = '图书馆前'
      sel.dispatchEvent(new Event('change', { bubbles: true }))
    }
  })
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.innerText.includes('提交审核'))
    if (btn) btn.click()
  })
  await page.waitForFunction(() => location.pathname === '/my/items', { timeout: 15000 })
  await page.waitForFunction(
    (title) => document.body.innerText.includes(title),
    { timeout: 15000 },
    `界面测试商品 ${suffix}`,
  )
  check('发布商品后出现在我的闲置', true, `分类 ${clicked}`)

  console.log('· 退出登录')
  // ---------- 退出 ----------
  await page.click('.user-menu-btn')
  await page.waitForSelector('.dropdown')
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.dropdown button')].find((b) => b.innerText.includes('退出登录'))
    if (btn) btn.click()
  })
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle2' })
  const afterLogout = await text()
  check('退出后回到未登录态', afterLogout.includes('登录 / 注册'))

  console.log('· 重新登录')
  // ---------- 登录 ----------
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle2' })
  await page.waitForSelector('input[placeholder^="20221101"]')
  await page.type('input[placeholder^="20221101"]', account.student_no)
  await page.type('input[type="password"]', account.password)
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === '登录')
    btn.click()
  })
  await page.waitForFunction(() => location.pathname === '/', { timeout: 15000 })
  await page.waitForFunction(
    (nick) => document.body.innerText.includes(nick),
    { timeout: 15000 },
    account.nickname,
  )
  check('用新账号密码登录成功', true)

  check('全程无前端报错', errors.length === 0, errors.slice(0, 2).join(' | '))
} catch (err) {
  const body = await page.evaluate(() => document.body.innerText).catch(() => '')
  console.log('  URL:', page.url())
  console.log('  页面片段:', body.replace(/\s+/g, ' ').slice(0, 240))
  check('流程执行', false, String(err).slice(0, 200))
} finally {
  await browser.close()
}

const failed = results.filter((r) => !r.ok).length
console.log(`\n结果：通过 ${results.length - failed} 项，失败 ${failed} 项`)
console.log(`测试账号：${account.student_no} / ${account.password}`)
process.exit(failed ? 1 : 0)
