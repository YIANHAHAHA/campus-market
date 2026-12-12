/**
 * 接口清单，与后端 39 个路径一一对应。
 * 页面只调用这里的方法，不直接写 fetch。
 */

import { del, get, patch, post } from './client'
import {
  mapCategory,
  mapConversation,
  mapFavorite,
  mapItem,
  mapMessage,
  mapReport,
  mapReview,
  mapTrade,
  mapUser,
} from './mappers'

const PAGE_SIZE = 50

async function fetchAllPages(fetcher, extra = {}) {
  const first = await fetcher({ page: 1, page_size: PAGE_SIZE, ...extra })
  const items = [...(first.items || [])]
  const total = first.total || items.length
  let page = 2
  while (items.length < total && page <= 20) {
    const next = await fetcher({ page, page_size: PAGE_SIZE, ...extra })
    if (!next.items?.length) break
    items.push(...next.items)
    page += 1
  }
  return items
}

/* ---------------- 账号 ---------------- */
export const authApi = {
  async login(account, password) {
    const data = await post('/auth/login', { student_no: account.trim(), password })
    return { ...data, user: mapUser(data.user) }
  },
  async adminLogin(account, password) {
    const data = await post('/admin/auth/login', { student_no: account.trim(), password })
    return { ...data, user: mapUser(data.user) }
  },
  async register(payload) {
    const data = await post('/auth/register', payload)
    return { ...data, user: mapUser(data.user) }
  },
  logout: () => post('/auth/logout'),
  me: () => get('/auth/me').then(mapUser),
  updateProfile: (payload) => patch('/me', payload).then(mapUser),
  changePassword: (oldPassword, newPassword) =>
    post('/auth/password', { old_password: oldPassword, new_password: newPassword }),
}

/* ---------------- 商品 ---------------- */
export const itemApi = {
  list: (query = {}) => get('/items', query),
  detail: (id) => get(`/items/${id}`).then(mapItem),
  mine: (status) => get('/me/items', status ? { status } : undefined),
  create: (payload) => post('/items', payload).then(mapItem),
  update: (id, payload) => patch(`/items/${id}`, payload).then(mapItem),
  setStatus: (id, action) => patch(`/items/${id}/status`, { action }).then(mapItem),
  remove: (id) => del(`/items/${id}`),
  toggleFavorite: (id) => post(`/items/${id}/favorite`),
  favorites: () => fetchAllPages((q) => get('/me/favorites', q)),
}

/* ---------------- 分类 ---------------- */
export const categoryApi = {
  list: () => get('/categories').then((d) => (d.items || []).map(mapCategory)),
  adminList: () => get('/admin/categories').then((d) => (d.items || []).map(mapCategory)),
  create: (payload) => post('/admin/categories', payload),
  update: (id, payload) => patch(`/admin/categories/${id}`, payload),
}

/* ---------------- 会话 ---------------- */
export const chatApi = {
  async listWithMessages() {
    const data = await get('/conversations')
    const rows = data.items || []
    return Promise.all(
      rows.map(async (c) => {
        const msgs = await get(`/conversations/${c.id}/messages`, { page_size: PAGE_SIZE })
        return mapConversation(c, (msgs.items || []).map(mapMessage))
      }),
    )
  },
  create: (itemId) => post('/conversations', { item_id: itemId }).then(async (c) => {
    const msgs = await get(`/conversations/${c.id}/messages`, { page_size: PAGE_SIZE })
    return mapConversation(c, (msgs.items || []).map(mapMessage))
  }),
  send: (id, content) => post(`/conversations/${id}/messages`, { content }).then(mapMessage),
  read: (id) => post(`/conversations/${id}/read`),
}

/* ---------------- 交易与评价 ---------------- */
export const tradeApi = {
  mine: (role = 'all') => fetchAllPages((q) => get('/me/trades', { ...q, role })).then((rows) => rows.map(mapTrade)),
  create: (itemId, note = '') => post('/trades', { item_id: itemId, note }).then(mapTrade),
  update: (id, action, cancelReason = '') =>
    patch(`/trades/${id}`, { action, cancel_reason: cancelReason }).then(mapTrade),
  createReview: (payload) => post('/reviews', payload).then(mapReview),
  reviewsOf: (userId) =>
    fetchAllPages((q) => get(`/users/${userId}/reviews`, q)).then((rows) => rows.map(mapReview)),
}

/* ---------------- 举报 ---------------- */
export const reportApi = {
  mine: () => fetchAllPages((q) => get('/me/reports', q)).then((rows) => rows.map(mapReport)),
  create: (payload) => post('/reports', payload).then(mapReport),
}

/* ---------------- 管理端 ---------------- */
export const adminApi = {
  items: (query = {}) => get('/admin/items', { page_size: PAGE_SIZE, ...query }),
  review: (id, action, reason = '') => post(`/admin/items/${id}/review`, { action, reason }),
  reports: () => fetchAllPages((q) => get('/admin/reports', q)).then((rows) => rows.map(mapReport)),
  handleReport: (id, payload) => patch(`/admin/reports/${id}`, payload),
  stats: () => get('/admin/stats'),
  logs: (limit = 20) => get('/admin/logs', { limit }),
  searchUsers: (keyword) => get('/admin/users', { keyword }),
}

/* ---------------- 公开统计 ---------------- */
export const statsApi = {
  public: () => get('/stats/public'),
}

/* ---------------- 用户 ---------------- */
export const userApi = {
  batch: (ids) => get('/users', { ids: ids.join(',') }).then((d) => (d.items || []).map(mapUser)),
}

/**
 * 首屏一次性把页面需要的数据装进 store。
 * 学生端：在售/已售商品、分类、收藏、会话、交易、举报、相关用户、我收到的评价
 * 管理端：审核队列范围内的商品、举报工单、分类、统计
 */
export async function loadWorkspace(role) {
  const me = await authApi.me()

  if (role === 'admin') {
    const [itemPage, reports, categories, stats] = await Promise.all([
      adminApi.items({ page: 1, status: '' }),
      adminApi.reports(),
      categoryApi.adminList(),
      adminApi.stats(),
    ])
    const items = (itemPage.items || []).map(mapItem)
    const users = new Map()
    items.forEach((i) => i.seller && users.set(i.seller.id, mapUser(i.seller)))
    reports.forEach((r) => {
      if (r.reporter) users.set(r.reporter.id, mapUser(r.reporter))
    })
    users.set(me.id, me)
    return {
      me,
      items,
      categories,
      reports,
      trades: [],
      favorites: [],
      conversations: [],
      reviews: [],
      users: [...users.values()],
      stats,
      counts: itemPage.counts || {},
    }
  }

  const [publicItems, myItemPage, categories, favorites, conversations, trades, reports, reviews, publicStats] = await Promise.all([
    fetchAllPages((q) => get('/items', q)).then((rows) => rows.map(mapItem)),
    get('/me/items').then((d) => (d.items || []).map(mapItem)),
    categoryApi.list(),
    itemApi.favorites().then((rows) => rows.map(mapFavorite)),
    chatApi.listWithMessages(),
    tradeApi.mine('all'),
    reportApi.mine(),
    tradeApi.reviewsOf(me.id),
    statsApi.public().catch(() => null),
  ])

  // 公开列表只含在售/已售，自己的待审核、草稿、已下架要单独取回来合并
  const byId = new Map(publicItems.map((i) => [i.id, i]))
  myItemPage.forEach((i) => byId.set(i.id, i))
  const itemRows = [...byId.values()]

  const userIds = new Set([me.id])
  itemRows.forEach((i) => userIds.add(i.seller_id))
  conversations.forEach((c) => {
    userIds.add(c.buyer_id)
    userIds.add(c.seller_id)
  })
  trades.forEach((t) => {
    userIds.add(t.buyer_id)
    userIds.add(t.seller_id)
  })
  reviews.forEach((r) => {
    userIds.add(r.from_user_id)
  })
  const users = await userApi.batch([...userIds].filter(Boolean))

  return {
    me,
    items: itemRows,
    categories,
    favorites,
    conversations,
    trades,
    reports,
    reviews,
    users,
    publicStats,
    stats: null,
    counts: {},
  }
}

/** 未登录访客：只拉公开商品与分类，保证首页可浏览 */
export async function loadPublic() {
  const [items, categories, publicStats] = await Promise.all([
    fetchAllPages((q) => get('/items', q)).then((rows) => rows.map(mapItem)),
    categoryApi.list(),
    statsApi.public().catch(() => null),
  ])
  const sellerIds = [...new Set(items.map((i) => i.seller_id))].filter(Boolean)
  const users = sellerIds.length ? await userApi.batch(sellerIds) : []
  return {
    me: null,
    items,
    categories,
    favorites: [],
    conversations: [],
    trades: [],
    reports: [],
    reviews: [],
    users,
    publicStats,
    stats: null,
    counts: {},
  }
}
