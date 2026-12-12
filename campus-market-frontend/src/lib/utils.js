import { CATEGORY_META, CONDITIONS } from '../data/mock'

/** 相对时间：刚刚 / 12 分钟前 / 3 小时前 / 昨天 / 3 天前 / 11-20 */
export function formatTime(ts) {
  if (!ts) return ''
  const diff = Date.now() - ts
  const m = Math.floor(diff / 60000)
  if (m < 1) return '刚刚'
  if (m < 60) return `${m} 分钟前`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} 小时前`
  const d = Math.floor(h / 24)
  if (d === 1) return '昨天'
  if (d < 7) return `${d} 天前`
  const date = new Date(ts)
  return `${date.getMonth() + 1}-${String(date.getDate()).padStart(2, '0')}`
}

export function formatDate(ts) {
  if (!ts) return '—'
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function formatDateTime(ts) {
  if (!ts) return '—'
  const d = new Date(ts)
  return `${formatDate(ts)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function formatClock(ts) {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function money(n) {
  return Number(n || 0).toLocaleString('zh-CN')
}

/** 分类视觉：返回渐变背景与 emoji */
export function categoryVisual(name) {
  const meta = CATEGORY_META[name] || CATEGORY_META['其他杂货']
  return {
    emoji: meta.emoji,
    accent: meta.accent,
    style: {
      background: `linear-gradient(145deg, ${meta.from} 0%, ${meta.to} 100%)`,
    },
    softStyle: { background: meta.from },
  }
}

/** 商品状态口径（文档 2.4.3：在售、已预订、已售出、下架，另有审核中间态） */
export const ITEM_STATUS = {
  draft: { label: '草稿', tone: 'gray' },
  pending: { label: '待审核', tone: 'yellow' },
  on_sale: { label: '在售', tone: 'green' },
  reserved: { label: '已预订', tone: 'orange' },
  sold: { label: '已售出', tone: 'gray' },
  off_shelf: { label: '已下架', tone: 'gray' },
  rejected: { label: '审核未通过', tone: 'red' },
}

export const TRADE_STATUS = {
  intent: { label: '意向登记', tone: 'blue' },
  confirmed: { label: '待成交确认', tone: 'yellow' },
  completed: { label: '已完成', tone: 'green' },
  cancelled: { label: '已取消', tone: 'gray' },
}

export const REPORT_STATUS = {
  pending: { label: '待受理', tone: 'yellow' },
  processing: { label: '处理中', tone: 'blue' },
  done: { label: '已完成', tone: 'green' },
  rejected: { label: '不予受理', tone: 'gray' },
}

export const CONDITION_OPTIONS = CONDITIONS

/** 表单校验：学号 8 位数字，校园邮箱后缀 */
export const CAMPUS_EMAIL_SUFFIX = '@campus.edu.cn'

export function validateStudentNo(v) {
  return /^\d{8}$/.test(v)
}

export function validateCampusEmail(v) {
  return /^[\w.+-]+@campus\.edu\.cn$/.test(v)
}

/** 简易 id 生成（仅前端演示；后端由数据库自增） */
let seq = 1000
export function nextId() {
  seq += 1
  return Date.now() % 100000 + seq
}
