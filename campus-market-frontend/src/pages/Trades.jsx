import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp, useCurrentUser } from '../store/AppContext'
import { Avatar, Badge, Cover, Empty, Icon, Modal, Stars } from '../components/ui'
import { REVIEW_TAGS } from '../data/mock'
import { formatDateTime, formatTime, TRADE_STATUS } from '../lib/utils'

export default function Trades() {
  const { state, actions, toast } = useApp()
  const user = useCurrentUser()
  const [role, setRole] = useState('all') // all | buyer | seller
  const [statusTab, setStatusTab] = useState('active') // active | completed | cancelled
  const [rateTarget, setRateTarget] = useState(null)
  const [rating, setRating] = useState(5)
  const [content, setContent] = useState('')
  const [tags, setTags] = useState([])

  const myTrades = useMemo(
    () =>
      state.trades
        .filter((t) => t.buyer_id === user?.id || t.seller_id === user?.id)
        .sort((a, b) => b.created_at - a.created_at),
    [state.trades, user?.id],
  )

  const list = useMemo(() => {
    let arr = myTrades
    if (role === 'buyer') arr = arr.filter((t) => t.buyer_id === user?.id)
    if (role === 'seller') arr = arr.filter((t) => t.seller_id === user?.id)
    if (statusTab === 'active') arr = arr.filter((t) => ['intent', 'confirmed'].includes(t.status))
    if (statusTab === 'completed') arr = arr.filter((t) => t.status === 'completed')
    if (statusTab === 'cancelled') arr = arr.filter((t) => t.status === 'cancelled')
    return arr
  }, [myTrades, role, statusTab, user?.id])

  // 后端「我的交易」已带出双方评价，直接用，避免再查评价表
  const reviewOf = (t, fromId) =>
    t.my_review && t.my_review.from_user_id === fromId
      ? t.my_review
      : t.peer_review && t.peer_review.from_user_id === fromId
        ? t.peer_review
        : null

  const openRate = (t) => {
    setRateTarget(t)
    setRating(5)
    setContent('')
    setTags([])
    return true
  }

  const submitRate = async () => {
    if (!rateTarget) return false
    if (!content.trim()) {
      toast('写两句评价吧，哪怕只有几个字', 'error')
      return false
    }
    const res = await actions.addReview({
      trade_id: rateTarget.id,
      rating,
      content: content.trim(),
      tags,
    })
    if (!res.ok) {
      toast(res.message, 'error')
      return false
    }
    setRateTarget(null)
    toast('评价已提交，感谢你的反馈', 'success')
    return true
  }

  const counts = {
    active: myTrades.filter((t) => ['intent', 'confirmed'].includes(t.status)).length,
    completed: myTrades.filter((t) => t.status === 'completed').length,
    cancelled: myTrades.filter((t) => t.status === 'cancelled').length,
  }

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <h1 className="page-title">交易与评价</h1>
          <p className="page-desc">
            意向登记仅作备忘，平台不担保交易。双方确认成交后开放互评，每笔交易仅一次评价机会。
          </p>
        </div>
        <div className="segmented">
          {[
            { key: 'all', label: '全部' },
            { key: 'buyer', label: '我买到的' },
            { key: 'seller', label: '我卖出的' },
          ].map((r) => (
            <button key={r.key} className={role === r.key ? 'active' : ''} onClick={() => setRole(r.key)}>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="panel" style={{ padding: 0 }}>
        <div className="tabs" style={{ padding: '0 14px' }}>
          {[
            { key: 'active', label: '进行中' },
            { key: 'completed', label: '已完成' },
            { key: 'cancelled', label: '已取消' },
          ].map((t) => (
            <button
              key={t.key}
              className={`tab ${statusTab === t.key ? 'active' : ''}`}
              onClick={() => setStatusTab(t.key)}
            >
              {t.label}
              <span className="num">{counts[t.key]}</span>
            </button>
          ))}
        </div>

        <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {list.length === 0 ? (
            <Empty
              icon="🤝"
              title="暂无相关交易记录"
              desc={
                statusTab === 'active'
                  ? '在商品详情页点击「我想要」，即可登记交易意向。'
                  : '完成交易后，这里会保留历史记录便于查询。'
              }
              action={<Link className="btn btn-primary" to="/search">去逛逛</Link>}
            />
          ) : (
            list.map((t) => {
              const isBuyer = t.buyer_id === user?.id
              const other = state.users.find((u) => u.id === (isBuyer ? t.seller_id : t.buyer_id))
              const item = state.items.find((i) => i.id === t.item_id)
              const st = TRADE_STATUS[t.status]
              const myReview = reviewOf(t, user.id)
              const theirReview = reviewOf(t, other?.id)
              return (
                <div className="trade-card" key={t.id}>
                  <div className="trade-head">
                    <span>
                      交易编号 <span className="mono">#{t.id}</span> · 登记于 {formatDateTime(t.created_at)}
                    </span>
                    <div className="row gap-8">
                      <Badge tone={isBuyer ? 'blue' : 'orange'}>{isBuyer ? '我是买家' : '我是卖家'}</Badge>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </div>
                  </div>

                  <div className="trade-body">
                    <Link to={item ? `/item/${item.id}` : '#'} style={{ flexShrink: 0 }}>
                      {item ? (
                        <Cover item={item} statusOverlay={false} className="row-thumb" />
                      ) : (
                        <div className="row-thumb" style={{ background: 'var(--surface-3)' }}>
                          🚫
                        </div>
                      )}
                    </Link>
                    <div className="row-main">
                      <Link to={item ? `/item/${item.id}` : '#'} className="row-title ellipsis">
                        {item?.title || '商品已被删除'}
                      </Link>
                      <div className="row-meta">
                        <span className="price" style={{ fontSize: 17 }}>{item?.price ?? '—'}</span>
                        <span>·</span>
                        <span>{isBuyer ? '卖家' : '买家'}：{other?.nickname}</span>
                        <span>·</span>
                        <span>{other?.college}</span>
                      </div>
                      <div className="text-sm text-2" style={{ marginTop: 3 }}>
                        <Icon name="location" size={12} style={{ marginRight: 4 }} />
                        {item?.trade_place || '—'} · {t.note || '未填写备注'}
                      </div>
                      {t.status === 'completed' && (
                        <div className="text-sm text-3" style={{ marginTop: 3 }}>
                          成交时间：{formatDateTime(t.completed_at)}
                        </div>
                      )}
                    </div>

                    <div className="row-actions" style={{ minWidth: 132 }}>
                      {t.status === 'intent' && (
                        <>
                          <button
                            className="btn btn-primary btn-sm btn-block"
                            onClick={async () => {
                              const res = await actions.updateTradeStatus(t.id, 'confirmed')
                              toast(res.ok ? '已确认成交，交易完成后可互评' : res.message, res.ok ? 'success' : 'error')
                            }}
                          >
                            确认成交
                          </button>
                          <button
                            className="btn btn-ghost btn-sm btn-block"
                            onClick={async () => {
                              const res = await actions.updateTradeStatus(t.id, 'cancelled')
                              toast(res.ok ? '意向已取消，商品恢复在售' : res.message, res.ok ? 'success' : 'error')
                            }}
                          >
                            取消意向
                          </button>
                        </>
                      )}

                      {t.status === 'confirmed' && (
                        <button
                          className="btn btn-primary btn-sm btn-block"
                          onClick={async () => {
                            const res = await actions.updateTradeStatus(t.id, 'completed')
                            toast(res.ok ? '已确认成交' : res.message, res.ok ? 'success' : 'error')
                          }}
                        >
                          {isBuyer ? '确认收货' : '确认成交'}
                        </button>
                      )}

                      {t.status === 'completed' && (
                        myReview ? (
                          <div style={{ textAlign: 'right' }}>
                            <div className="text-sm text-3">我的评价</div>
                            <Stars value={myReview.rating} size={13} />
                          </div>
                        ) : (
                          <button className="btn btn-soft btn-sm btn-block" onClick={() => openRate(t)}>
                            评价{isBuyer ? '卖家' : '买家'}
                          </button>
                        )
                      )}

                      {t.status === 'cancelled' && <span className="text-sm text-3">意向已作废</span>}
                    </div>
                  </div>

                  {(myReview || theirReview) && (
                    <div className="trade-foot" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                      {myReview && (
                        <div className="row gap-8" style={{ alignItems: 'flex-start' }}>
                          <span className="badge green">我的评价</span>
                          <div style={{ flex: 1 }}>
                            <Stars value={myReview.rating} size={12} />
                            <span className="text-sm text-2" style={{ marginLeft: 8 }}>{myReview.content}</span>
                          </div>
                        </div>
                      )}
                      {theirReview && (
                        <div className="row gap-8" style={{ alignItems: 'flex-start' }}>
                          <span className="badge gray">对方评价</span>
                          <div style={{ flex: 1 }}>
                            <Stars value={theirReview.rating} size={12} />
                            <span className="text-sm text-2" style={{ marginLeft: 8 }}>{theirReview.content}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      </div>

      <div className="notice warn" style={{ marginTop: 16 }}>
        <Icon name="alert" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
        交易意向超时未确认将自动失效（演示版未实现定时任务）。线下交易请当面验货，平台不对商品质量承担担保责任。
      </div>

      {/* 评价弹窗 */}
      <Modal
        open={!!rateTarget}
        title="交易评价"
        onClose={() => setRateTarget(null)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setRateTarget(null)}>取消</button>
            <button className="btn btn-primary" onClick={submitRate}>提交评价</button>
          </>
        }
      >
        <div className="field">
          <label className="label">整体评分</label>
          <div className="rate-picker">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                className={`rate-star ${n <= rating ? 'on' : ''}`}
                onClick={() => setRating(n)}
                aria-label={`${n} 星`}
              >
                ★
              </button>
            ))}
            <span className="text-sm text-2" style={{ marginLeft: 6 }}>
              {['很差', '较差', '一般', '不错', '非常好'][rating - 1]}
            </span>
          </div>
        </div>

        <div className="field">
          <label className="label">印象标签</label>
          <div className="tag-picker">
            {REVIEW_TAGS.map((t) => (
              <button
                key={t}
                className={`chip sm ${tags.includes(t) ? 'active' : ''}`}
                onClick={() => setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]))}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label className="label">
            评价内容 <span className="req">*</span>
          </label>
          <textarea
            className="textarea"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="说说商品是否与描述相符、对方是否准时守约。"
            maxLength={200}
          />
          <div className="row-between">
            <span className="hint">评价一经提交不可修改，请客观描述</span>
            <span className="hint">{content.length}/200</span>
          </div>
        </div>

        <div className="notice">
          <Icon name="info" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
          每笔交易仅有一次评价机会，评价会计入对方信用分并公开展示。
        </div>
      </Modal>
    </div>
  )
}
