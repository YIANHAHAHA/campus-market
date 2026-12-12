import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useApp, useCurrentUser } from '../store/AppContext'
import { Avatar, Cover, Empty, Icon } from '../components/ui'
import { formatClock, formatTime } from '../lib/utils'

export default function Messages() {
  const { state, actions, toast } = useApp()
  const user = useCurrentUser()
  const [params, setParams] = useSearchParams()
  const activeParam = params.get('c')
  const itemParam = params.get('item')

  const [activeId, setActiveId] = useState(activeParam ? Number(activeParam) : null)
  const [text, setText] = useState('')
  const scrollRef = useRef(null)

  const myConvs = useMemo(
    () =>
      state.conversations
        .filter((c) => c.buyer_id === user?.id || c.seller_id === user?.id)
        .sort((a, b) => b.updated_at - a.updated_at),
    [state.conversations, user?.id],
  )

  /** 从「私信卖家」进入时：找到或创建与该商品的会话 */
  useEffect(() => {
    if (!user) return
    if (activeParam) {
      setActiveId(Number(activeParam))
      return
    }
    if (itemParam) {
      const itemId = Number(itemParam)
      const existing = state.conversations.find(
        (c) => c.item_id === itemId && c.buyer_id === user.id,
      )
      if (existing) {
        setActiveId(existing.id)
        setParams({ c: existing.id }, { replace: true })
      } else {
        const item = state.items.find((i) => i.id === itemId)
        if (!item) {
          toast('商品不存在或已下架', 'error')
          return
        }
        if (item.seller_id === user.id) {
          toast('这是你自己发布的商品', 'error')
          return
        }
        actions.startConversation(itemId).then((res) => {
          if (!res.ok) {
            toast(res.message, 'error')
            return
          }
          setActiveId(res.data.id)
          setParams({ c: res.data.id }, { replace: true })
        })
      }
    }
    // 新会话创建后自动选中（取最新一条）
    if (!activeId && !activeParam && !itemParam && myConvs.length) {
      setActiveId(myConvs[0].id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeParam, itemParam, state.conversations.length, user?.id])

  const active = myConvs.find((c) => c.id === activeId) || myConvs[0] || null
  const activeItem = active ? state.items.find((i) => i.id === active.item_id) : null
  const other = active
    ? state.users.find((u) => u.id === (active.buyer_id === user?.id ? active.seller_id : active.buyer_id))
    : null
  const myRoleInConv = active && active.seller_id === user?.id ? 'seller' : 'buyer'

  /** 打开会话即标记已读 */
  useEffect(() => {
    if (active) actions.markRead(active.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id, active?.messages.length])

  /** 消息列表滚到底部 */
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [active?.messages.length, active?.id])

  const send = async () => {
    const content = text.trim()
    if (!content || !active) return false
    if (content.length > 500) {
      toast('消息不超过 500 字', 'error')
      return false
    }
    const res = await actions.sendMessage(active.id, content)
    if (!res.ok) {
      toast(res.message, 'error')
      return false
    }
    setText('')
    return true
  }

  const openConv = (conv) => {
    setActiveId(conv.id)
    setParams({ c: conv.id }, { replace: true })
  }

  const lastMsg = (c) => c.messages[c.messages.length - 1]
  const unreadOf = (c) => c.messages.filter((m) => m.sender_id !== user?.id && !m.read).length

  return (
    <div className="container page">
      <div className="page-head" style={{ marginBottom: 14 }}>
        <div>
          <h1 className="page-title">站内消息</h1>
          <p className="page-desc">仅交易双方可私信，聊天记录留痕，请勿发送站外联系方式。</p>
        </div>
      </div>

      {myConvs.length === 0 ? (
        <div className="card">
          <Empty
            icon="💬"
            title="还没有会话"
            desc="在商品详情页点击「私信卖家」，即可就交易细节沟通。"
            action={<Link className="btn btn-primary" to="/search">去逛逛</Link>}
          />
        </div>
      ) : (
        <div className="chat-layout">
          {/* 会话列表 */}
          <aside className="chat-side">
            <div className="chat-side-head row-between">
              <span>全部会话</span>
              <span className="text-sm text-3">{myConvs.length}</span>
            </div>
            <div className="conv-list">
              {myConvs.map((c) => {
                const item = state.items.find((i) => i.id === c.item_id)
                const otherUser = state.users.find(
                  (u) => u.id === (c.buyer_id === user?.id ? c.seller_id : c.buyer_id),
                )
                const lm = lastMsg(c)
                const unread = unreadOf(c)
                return (
                  <button
                    key={c.id}
                    className={`conv-item ${active?.id === c.id ? 'active' : ''}`}
                    onClick={() => openConv(c)}
                  >
                    <Avatar user={otherUser} />
                    <div className="conv-body">
                      <div className="conv-name">
                        <span className="ellipsis">
                          {otherUser?.nickname}
                          <span className="text-3" style={{ fontWeight: 400, marginLeft: 5, fontSize: 11 }}>
                            {c.seller_id === user?.id ? '买家' : '卖家'}
                          </span>
                        </span>
                        <span className="text-3" style={{ fontSize: 10.5, flexShrink: 0 }}>
                          {formatTime(c.updated_at)}
                        </span>
                      </div>
                      <div className="row-between gap-6" style={{ marginTop: 2 }}>
                        <span className="conv-preview ellipsis">{lm ? lm.content : '暂无消息'}</span>
                        {unread > 0 && <span className="unread-dot">{unread}</span>}
                      </div>
                      <div className="conv-preview ellipsis" style={{ color: 'var(--text-3)', opacity: 0.85 }}>
                        {item?.title || '商品已删除'}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </aside>

          {/* 聊天区 */}
          <section className="chat-main">
            {active ? (
              <>
                <div className="chat-head">
                  <div className="row gap-10" style={{ minWidth: 0 }}>
                    <Avatar user={other} />
                    <div style={{ minWidth: 0 }}>
                      <div className="row gap-6">
                        <span style={{ fontWeight: 700, fontSize: 14 }}>{other?.nickname}</span>
                        <span className="badge gray" style={{ height: 19, fontSize: 11 }}>
                          {myRoleInConv === 'seller' ? '对方是买家' : '对方是卖家'}
                        </span>
                      </div>
                      <div className="text-sm text-3">{other?.college} · 信用分 {other?.credit_score}</div>
                    </div>
                  </div>
                  <div className="chat-item-ref hide-sm">
                    <span style={{ fontSize: 17 }}>{activeItem ? '📦' : '🚫'}</span>
                    <div style={{ minWidth: 0 }}>
                      <div className="ellipsis" style={{ maxWidth: 210, fontWeight: 600 }}>
                        {activeItem?.title || '商品已删除'}
                      </div>
                      {activeItem && <div className="price" style={{ fontSize: 13 }}>{activeItem.price}</div>}
                    </div>
                    {activeItem && (
                      <Link to={`/item/${activeItem.id}`} className="text-sm" style={{ color: 'var(--primary-dark)', flexShrink: 0 }}>
                        查看
                      </Link>
                    )}
                  </div>
                </div>

                <div className="chat-scroll" ref={scrollRef}>
                  {active.messages.length === 0 && (
                    <div className="text-sm text-3" style={{ textAlign: 'center', margin: 'auto' }}>
                      这是你和「{other?.nickname}」的新会话，先打个招呼吧。
                    </div>
                  )}
                  {active.messages.map((m) => {
                    const mine = m.sender_id === user?.id
                    return (
                      <div key={m.id} className={`msg-row ${mine ? 'mine' : ''}`}>
                        <Avatar user={mine ? user : other} size="sm" />
                        <div className="bubble">{m.content}</div>
                        <span className="msg-time">{formatClock(m.created_at)}</span>
                      </div>
                    )
                  })}
                </div>

                <div className="chat-input">
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        send()
                      }
                    }}
                    placeholder="输入消息，Enter 发送，Shift + Enter 换行"
                    maxLength={500}
                  />
                  <button className="btn btn-primary" onClick={send} disabled={!text.trim()} style={{ height: 42 }}>
                    <Icon name="send" size={15} /> 发送
                  </button>
                </div>
              </>
            ) : (
              <Empty icon="👈" title="选择左侧会话开始沟通" />
            )}
          </section>
        </div>
      )}

      <div className="notice" style={{ marginTop: 14 }}>
        <Icon name="shield" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
        请勿在聊天中提前转账或发送身份证、银行卡信息。遇到要求站外付款、缴纳定金的情况，请立即停止交易并举报。
      </div>
    </div>
  )
}
