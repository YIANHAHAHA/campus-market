/**
 * 后端字段 → 前端展示字段。
 *
 * 页面组件是围绕 mock 形状写的（时间戳用毫秒、价格为数字），
 * 后端返回的是 ISO 字符串与 DECIMAL 字符串，这里统一转换，
 * 避免每个页面各写一遍。
 */

export const toMs = (v) => (v ? new Date(v).getTime() : null)
export const toNum = (v) => (v === null || v === undefined || v === '' ? null : Number(v))

export function mapUser(u) {
  if (!u) return null
  return {
    ...u,
    joined_at: toMs(u.joined_at),
    last_login_at: toMs(u.last_login_at),
    updated_at: toMs(u.updated_at),
  }
}

export function mapCategory(c) {
  return { ...c }
}

export function mapItem(i) {
  if (!i) return null
  const urls = Array.isArray(i.image_urls) && i.image_urls.length
    ? i.image_urls
    : i.cover_url
      ? [i.cover_url]
      : []
  return {
    ...i,
    price: toNum(i.price) ?? 0,
    original_price: toNum(i.original_price),
    image_urls: urls,
    images: urls.length,
    created_at: toMs(i.created_at),
    updated_at: toMs(i.updated_at) ?? toMs(i.created_at),
    published_at: toMs(i.published_at),
  }
}

export function mapFavorite(f) {
  return { ...f, created_at: toMs(f.created_at) }
}

export function mapConversation(c, messages = []) {
  if (!c) return null
  return {
    ...c,
    updated_at: toMs(c.last_message_at) ?? toMs(c.created_at),
    created_at: toMs(c.created_at),
    messages,
  }
}

export function mapMessage(m) {
  return {
    id: m.id,
    conversation_id: m.conversation_id,
    sender_id: m.sender_id,
    content: m.content,
    read: !!m.is_read,
    created_at: toMs(m.created_at),
  }
}

export function mapTrade(t) {
  if (!t) return null
  return {
    ...t,
    created_at: toMs(t.created_at),
    updated_at: toMs(t.updated_at),
    completed_at: toMs(t.completed_at),
    confirmed_at: toMs(t.confirmed_at),
    cancelled_at: toMs(t.cancelled_at),
    my_review: t.my_review ? mapReview(t.my_review) : null,
    peer_review: t.peer_review ? mapReview(t.peer_review) : null,
  }
}

export function mapReview(r) {
  if (!r) return null
  return { ...r, created_at: toMs(r.created_at) }
}

export function mapReport(r) {
  if (!r) return null
  return {
    ...r,
    created_at: toMs(r.created_at),
    handled_at: toMs(r.handled_at),
  }
}
