/**
 * 后端请求封装。
 *
 * 约定：所有接口经 Vite 代理打到 FastAPI 的 /api/v1，
 * 响应统一为 { code, message, requestId, data }，code === 0 视为成功。
 */

const BASE = import.meta.env.VITE_API_BASE || '/api/v1'
const TOKEN_KEY = 'campus-market:token'

export const tokenStore = {
  get() {
    try {
      return localStorage.getItem(TOKEN_KEY) || ''
    } catch {
      return ''
    }
  },
  set(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token)
      else localStorage.removeItem(TOKEN_KEY)
    } catch {
      /* 隐私模式下忽略 */
    }
  },
}

export class ApiError extends Error {
  constructor(message, code, fields) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.fields = fields || null
  }
}

let onUnauthorized = null
/** 令牌失效时由 store 注册回调，统一清理登录态 */
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn
}

export async function request(method, path, body, options = {}) {
  const { auth = true, query } = options
  let url = BASE + path
  if (query) {
    const qs = new URLSearchParams(
      Object.entries(query).filter(([, v]) => v !== undefined && v !== null),
    ).toString()
    if (qs) url += (url.includes('?') ? '&' : '?') + qs
  }

  const headers = { 'Content-Type': 'application/json' }
  const token = tokenStore.get()
  if (auth && token) headers.Authorization = `Bearer ${token}`

  let resp
  try {
    resp = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (e) {
    throw new ApiError('网络异常，请确认后端服务已启动（127.0.0.1:8000）', -1)
  }

  let payload = null
  try {
    payload = await resp.json()
  } catch {
    throw new ApiError(`服务返回异常（HTTP ${resp.status}）`, -1)
  }

  if (payload.code !== 0) {
    if (payload.code === 40101 && onUnauthorized) onUnauthorized()
    throw new ApiError(payload.message || '请求失败', payload.code, payload.data?.fields)
  }
  return payload.data
}

export const get = (path, query) => request('GET', path, undefined, { query })
export const post = (path, body) => request('POST', path, body ?? {})
export const patch = (path, body) => request('PATCH', path, body ?? {})
export const del = (path) => request('DELETE', path)
