import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { authApi, adminApi, categoryApi, chatApi, itemApi, reportApi, tradeApi, loadPublic, loadWorkspace } from '../api'
import { ApiError, setUnauthorizedHandler, tokenStore } from '../api/client'
import { mapCategory, mapItem, mapReview, mapTrade } from '../api/mappers'

const EMPTY_STATE = {
  ready: false,
  bootError: '',
  currentUserId: null,
  users: [],
  items: [],
  categories: [],
  favorites: [],
  conversations: [],
  trades: [],
  reviews: [],
  reports: [],
  publicStats: null,
  stats: null,
  adminCounts: {},
  activeConversationId: null,
}

/** 前端状态口径 → 后端状态机动作 */
const STATUS_ACTION = {
  pending: 'submit',
  draft: 'draft',
  off_shelf: 'off_shelf',
  on_sale: 'on_sale',
  reserved: 'reserved',
  sold: 'sold',
  rejected: 'reject',
}

function reducer(state, action) {
  switch (action.type) {
    case 'BOOT':
      return { ...state, ...action.payload, ready: true, bootError: '' }

    case 'BOOT_FAILED':
      return { ...EMPTY_STATE, ready: true, bootError: action.payload || '' }

    case 'LOGOUT':
      return { ...EMPTY_STATE, ready: true }

    case 'SET_ACTIVE_CONVERSATION':
      return { ...state, activeConversationId: action.payload }

    case 'UPDATE_PROFILE':
      return {
        ...state,
        users: state.users.map((u) => (u.id === state.currentUserId ? { ...u, ...action.payload } : u)),
      }

    case 'UPSERT_USER': {
      const exists = state.users.some((u) => u.id === action.payload.id)
      return {
        ...state,
        users: exists
          ? state.users.map((u) => (u.id === action.payload.id ? { ...u, ...action.payload } : u))
          : [...state.users, action.payload],
      }
    }

    case 'UPSERT_ITEM': {
      const item = action.payload
      const exists = state.items.some((i) => i.id === item.id)
      return {
        ...state,
        items: exists ? state.items.map((i) => (i.id === item.id ? item : i)) : [item, ...state.items],
      }
    }

    case 'DELETE_ITEM':
      return {
        ...state,
        items: state.items.filter((it) => it.id !== action.payload),
        favorites: state.favorites.filter((f) => f.item_id !== action.payload),
      }

    case 'TOGGLE_FAVORITE': {
      const { itemId, favorited, favoriteCount, userId } = action.payload
      return {
        ...state,
        favorites: favorited
          ? [...state.favorites.filter((f) => !(f.user_id === userId && f.item_id === itemId)), { user_id: userId, item_id: itemId, created_at: Date.now() }]
          : state.favorites.filter((f) => !(f.user_id === userId && f.item_id === itemId)),
        items: state.items.map((it) => (it.id === itemId ? { ...it, favorite_count: favoriteCount } : it)),
      }
    }

    case 'ADD_CONVERSATION': {
      const conv = action.payload
      const exists = state.conversations.find((c) => c.id === conv.id)
      return {
        ...state,
        conversations: exists
          ? state.conversations.map((c) => (c.id === conv.id ? { ...c, ...conv } : c))
          : [conv, ...state.conversations],
        activeConversationId: conv.id,
      }
    }

    case 'ADD_MESSAGE':
      return {
        ...state,
        conversations: state.conversations.map((c) =>
          c.id === action.payload.conversationId
            ? { ...c, updated_at: action.payload.message.created_at, messages: [...c.messages, action.payload.message] }
            : c,
        ),
      }

    case 'MARK_READ':
      return {
        ...state,
        conversations: state.conversations.map((c) =>
          c.id === action.payload
            ? {
                ...c,
                buyer_unread: c.buyer_id === state.currentUserId ? 0 : c.buyer_unread,
                seller_unread: c.seller_id === state.currentUserId ? 0 : c.seller_unread,
                messages: c.messages.map((m) => (m.sender_id !== state.currentUserId ? { ...m, read: true } : m)),
              }
            : c,
        ),
      }

    case 'ADD_TRADE':
      return {
        ...state,
        trades: [action.payload, ...state.trades.filter((t) => t.id !== action.payload.id)],
        items: state.items.map((it) =>
          it.id === action.payload.item_id ? { ...it, status: 'reserved' } : it,
        ),
      }

    case 'UPDATE_TRADE': {
      const trade = action.payload
      return {
        ...state,
        trades: state.trades.map((t) => (t.id === trade.id ? { ...t, ...trade } : t)),
      }
    }

    case 'ADD_REVIEW': {
      const review = action.payload
      return {
        ...state,
        reviews: [review, ...state.reviews.filter((r) => r.id !== review.id)],
        trades: state.trades.map((t) =>
          t.id === review.trade_id ? { ...t, reviewed: true, my_review: review, can_review: false } : t,
        ),
      }
    }

    case 'ADD_REPORT':
      return { ...state, reports: [action.payload, ...state.reports.filter((r) => r.id !== action.payload.id)] }

    case 'UPDATE_REPORT':
      return {
        ...state,
        reports: state.reports.map((r) => (r.id === action.payload.id ? { ...r, ...action.payload.patch } : r)),
      }

    case 'ADD_CATEGORY':
      return { ...state, categories: [...state.categories, action.payload] }

    case 'UPDATE_CATEGORY':
      return {
        ...state,
        categories: state.categories.map((c) => (c.id === action.payload.id ? { ...c, ...action.payload.patch } : c)),
        items: action.payload.name
          ? state.items.map((it) => (it.category_id === action.payload.id ? { ...it, category: action.payload.name } : it))
          : state.items,
      }

    case 'SET_STATS':
      return { ...state, stats: action.payload }

    default:
      return state
  }
}

const AppCtx = createContext(null)

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, EMPTY_STATE)
  const [toasts, setToasts] = useState([])
  const stateRef = useRef(state)
  stateRef.current = state

  const toast = useCallback((message, type = 'default') => {
    const id = Math.random().toString(36).slice(2)
    setToasts((list) => [...list, { id, message, type }])
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 2600)
  }, [])

  const fail = useCallback((err) => {
    const message = err instanceof ApiError ? err.message : '操作失败，请稍后重试'
    if (err instanceof ApiError && err.fields) {
      const first = Object.values(err.fields)[0]
      return { ok: false, message: first || message, fields: err.fields }
    }
    return { ok: false, message }
  }, [])

  const boot = useCallback(async () => {
    const me = await authApi.me()
    const data = await loadWorkspace(me.role)
    dispatch({
      type: 'BOOT',
      payload: {
        currentUserId: me.id,
        users: mergeSelf(data.users, me),
        items: data.items,
        categories: data.categories,
        favorites: data.favorites,
        conversations: data.conversations,
        trades: data.trades,
        reviews: data.reviews,
        reports: data.reports,
        publicStats: data.publicStats || null,
        stats: data.stats,
        adminCounts: data.counts,
      },
    })
    return me
  }, [])

  // 首屏：有令牌就恢复登录态，没有就直接展示未登录首页
  useEffect(() => {
    let alive = true
    ;(async () => {
      if (!tokenStore.get()) {
        try {
          const pub = await loadPublic()
          dispatch({ type: 'BOOT', payload: { ...pub, currentUserId: null } })
        } catch {
          dispatch({ type: 'BOOT', payload: {} })
        }
        return
      }
      try {
        await boot()
      } catch (e) {
        tokenStore.set('')
        if (alive) dispatch({ type: 'BOOT_FAILED', payload: '' })
      }
    })()
    return () => {
      alive = false
    }
  }, [boot])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      tokenStore.set('')
      dispatch({ type: 'LOGOUT' })
    })
  }, [])

  const actions = useMemo(() => {
    const safe = async (fn) => {
      try {
        return { ok: true, data: await fn() }
      } catch (err) {
        return fail(err)
      }
    }

    return {
      /* ---------- 账号 ---------- */
      login: ({ account, password, admin = false }) =>
        safe(async () => {
          const res = admin ? await authApi.adminLogin(account, password) : await authApi.login(account, password)
          tokenStore.set(res.token)
          await boot()
          return res.user
        }),

      register: (payload) =>
        safe(async () => {
          const res = await authApi.register(payload)
          tokenStore.set(res.token)
          await boot()
          return res.user
        }),

      logout: () =>
        safe(async () => {
          try {
            await authApi.logout()
          } catch {
            /* 令牌可能已过期，忽略 */
          }
          tokenStore.set('')
          dispatch({ type: 'LOGOUT' })
        }),

      updateProfile: (patch) =>
        safe(async () => {
          const user = await authApi.updateProfile(patch)
          dispatch({ type: 'UPDATE_PROFILE', payload: user })
          return user
        }),

      changePassword: ({ oldPassword, newPassword }) =>
        safe(() => authApi.changePassword(oldPassword, newPassword)),

      /* ---------- 商品 ---------- */
      createItem: (payload) =>
        safe(async () => {
          const item = await itemApi.create(payload)
          dispatch({ type: 'UPSERT_ITEM', payload: item })
          return item
        }),

      updateItem: (id, patch) =>
        safe(async () => {
          const item = await itemApi.update(id, patch)
          dispatch({ type: 'UPSERT_ITEM', payload: item })
          return item
        }),

      setItemStatus: (id, status, reason = '') =>
        safe(async () => {
          if (status === 'rejected') {
            // 管理端驳回走审核接口
            await adminApi.review(id, 'reject', reason)
            const fresh = await itemApi.detail(id)
            dispatch({ type: 'UPSERT_ITEM', payload: fresh })
            return fresh
          }
          const item = await itemApi.setStatus(id, STATUS_ACTION[status] || status)
          dispatch({ type: 'UPSERT_ITEM', payload: item })
          return item
        }),

      reviewItem: (id, action, reason = '') =>
        safe(async () => {
          await adminApi.review(id, action, reason)
          const fresh = await itemApi.detail(id)
          dispatch({ type: 'UPSERT_ITEM', payload: fresh })
          return fresh
        }),

      deleteItem: (id) =>
        safe(async () => {
          await itemApi.remove(id)
          dispatch({ type: 'DELETE_ITEM', payload: id })
        }),

      // 详情页 GET 已由后端自增浏览量，这里只做本地同步
      incrementView: (id) => {
        const item = stateRef.current.items.find((i) => i.id === id)
        if (item) dispatch({ type: 'UPSERT_ITEM', payload: { ...item, views: item.views + 1 } })
      },

      toggleFavorite: (itemId) =>
        safe(async () => {
          const res = await itemApi.toggleFavorite(itemId)
          dispatch({
            type: 'TOGGLE_FAVORITE',
            payload: {
              itemId,
              favorited: res.favorited,
              favoriteCount: res.favorite_count,
              userId: stateRef.current.currentUserId,
            },
          })
          return res
        }),

      /* ---------- 会话 ---------- */
      startConversation: (itemId) =>
        safe(async () => {
          const conv = await chatApi.create(itemId)
          dispatch({ type: 'ADD_CONVERSATION', payload: conv })
          return conv
        }),

      sendMessage: (conversationId, content) =>
        safe(async () => {
          const message = await chatApi.send(conversationId, content)
          dispatch({ type: 'ADD_MESSAGE', payload: { conversationId, message } })
          return message
        }),

      markRead: (conversationId) =>
        safe(async () => {
          await chatApi.read(conversationId)
          dispatch({ type: 'MARK_READ', payload: conversationId })
        }),

      setActiveConversation: (id) => dispatch({ type: 'SET_ACTIVE_CONVERSATION', payload: id }),

      /* ---------- 交易与评价 ---------- */
      createTrade: (payload) =>
        safe(async () => {
          const trade = await tradeApi.create(payload.item_id, payload.note || '')
          dispatch({ type: 'ADD_TRADE', payload: trade })
          return trade
        }),

      updateTradeStatus: (id, status) =>
        safe(async () => {
          const action = status === 'completed' ? 'complete' : status === 'cancelled' ? 'cancel' : 'confirm'
          const trade = await tradeApi.update(id, action)
          dispatch({ type: 'UPDATE_TRADE', payload: trade })
          if (trade.status === 'completed') {
            const item = stateRef.current.items.find((i) => i.id === trade.item_id)
            if (item) dispatch({ type: 'UPSERT_ITEM', payload: { ...item, status: 'sold' } })
          }
          return trade
        }),

      addReview: (payload) =>
        safe(async () => {
          const review = await tradeApi.createReview({
            trade_id: payload.trade_id,
            rating: payload.rating,
            content: payload.content,
            tags: payload.tags,
          })
          dispatch({ type: 'ADD_REVIEW', payload: review })
          return review
        }),

      /* ---------- 举报 ---------- */
      createReport: (payload) =>
        safe(async () => {
          const report = await reportApi.create(payload)
          dispatch({ type: 'ADD_REPORT', payload: report })
          return report
        }),

      updateReport: (id, patch) =>
        safe(async () => {
          await adminApi.handleReport(id, patch)
          const fresh = await adminApi.reports()
          const one = fresh.find((r) => r.id === id)
          if (one) dispatch({ type: 'UPDATE_REPORT', payload: { id, patch: one } })
          return one
        }),

      /* ---------- 分类 ---------- */
      addCategory: (payload) =>
        safe(async () => {
          const created = await categoryApi.create(payload)
          dispatch({ type: 'ADD_CATEGORY', payload: mapCategory(created) })
          return created
        }),

      updateCategory: (id, patch) =>
        safe(async () => {
          const updated = await categoryApi.update(id, patch)
          dispatch({
            type: 'UPDATE_CATEGORY',
            payload: { id, patch: { ...mapCategory(updated), name: updated.name } },
          })
          return updated
        }),

      /* ---------- 其它 ---------- */
      refresh: () => safe(async () => boot()),
      refreshStats: () =>
        safe(async () => {
          const stats = await adminApi.stats()
          dispatch({ type: 'SET_STATS', payload: stats })
          return stats
        }),
      resetDemo: () => safe(async () => boot()),
      clearToast: (id) => setToasts((list) => list.filter((t) => t.id !== id)),
    }
  }, [boot, fail])

  const value = useMemo(() => ({ state, actions, toasts, toast }), [state, actions, toasts, toast])

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>
}

function mergeSelf(users, me) {
  const rest = users.filter((u) => u.id !== me.id)
  return [me, ...rest]
}

export function useApp() {
  const ctx = useContext(AppCtx)
  if (!ctx) throw new Error('useApp 必须在 AppProvider 内使用')
  return ctx
}

/** 当前登录用户 */
export function useCurrentUser() {
  const { state } = useApp()
  return state.users.find((u) => u.id === state.currentUserId) || null
}

/** 常用派生数据 */
export function useDerived() {
  const { state } = useApp()
  const currentUser = useCurrentUser()
  return useMemo(() => {
    const userById = (id) => state.users.find((u) => u.id === id)
    const itemById = (id) => state.items.find((i) => i.id === id)
    const isFav = (itemId) => state.favorites.some((f) => f.user_id === state.currentUserId && f.item_id === itemId)
    const unreadCount = state.conversations
      .filter((c) => c.buyer_id === state.currentUserId || c.seller_id === state.currentUserId)
      .reduce((n, c) => {
        const extra = c.buyer_id === state.currentUserId ? c.buyer_unread : c.seller_unread
        if (typeof extra === 'number') return n + extra
        return n + (c.messages || []).filter((m) => m.sender_id !== state.currentUserId && !m.read).length
      }, 0)
    const myItems = state.items.filter((i) => i.seller_id === state.currentUserId)
    const pendingReviewCount = state.items.filter((i) => i.status === 'pending').length
    const pendingReportCount = state.reports.filter((r) => r.status === 'pending' || r.status === 'processing').length
    return { userById, itemById, isFav, unreadCount, myItems, currentUser, pendingReviewCount, pendingReportCount }
  }, [state, currentUser])
}
