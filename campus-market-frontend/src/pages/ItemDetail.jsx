import { useEffect, useMemo, useRef, useState } from 'react'
import { itemApi, tradeApi } from '../api'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useApp, useCurrentUser, useDerived } from '../store/AppContext'
import { Avatar, Badge, Cover, Empty, Icon, Modal, Stars } from '../components/ui'
import ItemCard from '../components/ItemCard'
import { REPORT_REASONS, SAFETY_TIPS } from '../data/mock'
import { formatTime, ITEM_STATUS, categoryVisual, money } from '../lib/utils'

export default function ItemDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { state, actions, toast } = useApp()
  const user = useCurrentUser()
  const { userById, isFav } = useDerived()

  const cached = state.items.find((i) => String(i.id) === id)
  const [remote, setRemote] = useState(null)
  const item = remote?.item || cached
  const [reportOpen, setReportOpen] = useState(false)
  const [tradeOpen, setTradeOpen] = useState(false)
  const [reason, setReason] = useState(REPORT_REASONS[0])
  const [detail, setDetail] = useState('')
  const [note, setNote] = useState('')
  const [activeImg, setActiveImg] = useState(0)

  const fetchedRef = useRef(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    setActiveImg(0)
    setRemote(null)
  }, [id])

  useEffect(() => {
    // 详情接口会顺带累加浏览量，StrictMode 下只发一次，避免重复计数
    if (fetchedRef.current === id) return
    fetchedRef.current = id
    let alive = true
    itemApi
      .detail(id)
      .then((data) => {
        if (alive) setRemote({ item: data, seller: data.seller })
      })
      .catch(() => {
        /* 商品不存在时渲染下方空状态 */
      })
    return () => {
      alive = false
    }
  }, [id])

  const seller = remote?.seller || (item ? userById(item.seller_id) : null)
  const isOwner = user && item && user.id === item.seller_id
  const fav = item ? isFav(item.id) : false
  const st = item ? ITEM_STATUS[item.status] : null
  const gallery = item.image_urls || []

  const [sellerReviews, setSellerReviews] = useState([])
  useEffect(() => {
    const sellerId = seller?.id
    if (!sellerId) {
      setSellerReviews([])
      return undefined
    }
    let alive = true
    tradeApi
      .reviewsOf(sellerId)
      .then((rows) => {
        if (alive) setSellerReviews(rows)
      })
      .catch(() => {
        if (alive) setSellerReviews([])
      })
    return () => {
      alive = false
    }
  }, [seller?.id])

  const similar = useMemo(() => {
    if (!item) return []
    return state.items
      .filter((i) => i.category === item.category && i.id !== item.id && i.status === 'on_sale')
      .slice(0, 4)
  }, [state.items, item])

  if (!item) {
    return (
      <div className="container page">
        <div className="card">
          <Empty
            icon="🫥"
            title="商品不存在或已被删除"
            desc="它可能已经被卖家下架，或者链接有误。"
            action={<Link className="btn btn-primary" to="/search">去看看别的</Link>}
          />
        </div>
      </div>
    )
  }

  const v = categoryVisual(item.category)
  const discount = item.original_price > item.price ? Math.round((1 - item.price / item.original_price) * 100) : 0
  const available = item.status === 'on_sale'
  const myIntent = state.trades.find(
    (t) => t.item_id === item.id && t.buyer_id === user?.id && ['intent', 'confirmed'].includes(t.status),
  )

  const requireLogin = () => {
    toast('请先登录校内账号', 'error')
    navigate('/login', { state: { from: `/item/${item.id}` } })
    return false
  }

  const handleFav = async () => {
    if (!user) return requireLogin()
    const res = await actions.toggleFavorite(item.id)
    toast(res.ok ? (res.data.favorited ? '已加入收藏' : '已取消收藏') : res.message, res.ok ? 'success' : 'error')
    return true
  }

  const handleChat = () => {
    if (!user) return requireLogin()
    if (isOwner) return toast('不能和自己聊天', 'error')
    navigate(`/messages?item=${item.id}`)
    return true
  }

  const submitReport = async () => {
    if (!detail.trim()) return toast('请填写举报说明', 'error')
    const dup = state.reports.some(
      (r) =>
        r.reporter_id === user?.id &&
        String(r.target_id) === String(item.id) &&
        r.target_type === 'item' &&
        ['pending', 'processing'].includes(r.status),
    )
    if (dup) {
      setReportOpen(false)
      return toast('你已提交过针对该商品的举报，请等待处理', 'error')
    }
    const res = await actions.createReport({ target_type: 'item', target_id: item.id, reason, detail })
    if (!res.ok) {
      toast(res.message, 'error')
      return false
    }
    setReportOpen(false)
    setDetail('')
    toast('举报已提交，管理员会尽快核查', 'success')
    return true
  }

  const submitIntent = async () => {
    if (!user) return requireLogin()
    if (myIntent) return toast('你已登记过该商品的交易意向', 'error')
    const res = await actions.createTrade({
      item_id: item.id,
      note: note.trim() || '线下当面交易',
    })
    if (!res.ok) {
      toast(res.message, 'error')
      return false
    }
    setTradeOpen(false)
    setNote('')
    toast('交易意向已登记，商品已标记为已预订', 'success')
    setTimeout(() => navigate('/my/trades'), 600)
    return true
  }

  return (
    <div className="container page">
      <div className="text-sm text-3 row gap-6" style={{ marginBottom: 14 }}>
        <Link to="/" style={{ color: 'inherit' }}>首页</Link>
        <Icon name="chevronRight" size={11} />
        <Link to={`/search?cat=${encodeURIComponent(item.category)}`} style={{ color: 'inherit' }}>
          {item.category}
        </Link>
        <Icon name="chevronRight" size={11} />
        <span className="ellipsis" style={{ maxWidth: 300 }}>{item.title}</span>
      </div>

      <div className="detail-grid">
        {/* ---------- 左：图片 ---------- */}
        <div>
          <div className="detail-cover">
            <Cover item={item} image={gallery[activeImg]} statusOverlay={false} emojiSize={118} />
          </div>
          {gallery.length > 1 && (
            <div className="detail-thumbs">
              {gallery.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  className={i === activeImg ? 'active' : ''}
                  onClick={() => setActiveImg(i)}
                  aria-label={`查看第 ${i + 1} 张实拍图`}
                >
                  <img src={src} alt="" />
                </button>
              ))}
            </div>
          )}
          <div className="row-between" style={{ marginTop: 10 }}>
            <span className="text-sm text-3 row gap-6">
              <Icon name="eye" size={13} /> {item.views} 次浏览 · {item.favorite_count} 人收藏
            </span>
            <span className="text-sm text-3">共 {gallery.length} 张实拍图</span>
          </div>
        </div>

        {/* ---------- 右：信息 ---------- */}
        <div className="detail-main">
          <div className="detail-price-box">
            <div className="row-between" style={{ alignItems: 'flex-start' }}>
              <div>
                <span className="detail-price">{money(item.price)}</span>
                {item.original_price > item.price && (
                  <span className="text-sm text-3" style={{ marginLeft: 10 }}>
                    原价 <span style={{ textDecoration: 'line-through' }}>¥{item.original_price}</span>
                  </span>
                )}
                {discount > 0 && <Badge tone="orange" className="ml-8" style={{ marginLeft: 10 }}>省 {discount}%</Badge>}
              </div>
              <Badge tone={st.tone}>{st.label}</Badge>
            </div>
            <div className="text-sm text-2" style={{ marginTop: 6 }}>
              平台仅做信息撮合，不介入付款；请当面验货后交易
            </div>
          </div>

          <div>
            <h1 className="detail-title">{item.title}</h1>
            <div className="row gap-8" style={{ marginTop: 8, flexWrap: 'wrap' }}>
              <Badge tone="green">{item.condition}</Badge>
              <Badge tone="gray">{item.category}</Badge>
              <span className="text-sm text-3">发布于 {formatTime(item.created_at)}</span>
            </div>
          </div>

          <div className="meta-list">
            <div className="meta-item">
              <span className="meta-key">交易地点</span>
              <span>{item.trade_place}</span>
            </div>
            <div className="meta-item">
              <span className="meta-key">交易方式</span>
              <span>校内当面交易</span>
            </div>
            <div className="meta-item">
              <span className="meta-key">商品编号</span>
              <span className="mono">#{item.id}</span>
            </div>
            <div className="meta-item">
              <span className="meta-key">更新时间</span>
              <span>{formatTime(item.updated_at)}</span>
            </div>
          </div>

          {/* 卖家 */}
          <div className="seller-box">
            <Avatar user={seller} size="lg" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="row gap-6">
                <span style={{ fontWeight: 700 }}>{seller?.nickname}</span>
                <Badge tone="green">
                  <Icon name="shield" size={11} /> 已认证
                </Badge>
              </div>
              <div className="text-sm text-3" style={{ marginTop: 2 }}>
                {seller?.college} · {seller?.grade} · 信用分 {seller?.credit_score}
              </div>
              <div className="row gap-6" style={{ marginTop: 4 }}>
                <Stars value={sellerReviews.length ? Math.round(sellerReviews.reduce((s, r) => s + r.rating, 0) / sellerReviews.length) : 5} size={12} />
                <span className="text-sm text-3">{sellerReviews.length} 条评价</span>
              </div>
            </div>
            {!isOwner && (
              <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/me?user=${seller?.id}`)}>
                主页
              </button>
            )}
          </div>

          {/* 操作 */}
          {isOwner ? (
            <div className="action-bar">
              <Link to={`/publish?id=${item.id}`} className="btn btn-primary" style={{ flex: 1 }}>
                <Icon name="edit" size={15} /> 编辑商品
              </Link>
              <Link to="/my/items" className="btn btn-ghost" style={{ flex: 1 }}>
                管理我的闲置
              </Link>
            </div>
          ) : (
            <div className="action-bar">
              <button
                className={`btn ${fav ? 'btn-soft' : 'btn-ghost'}`}
                style={{ width: 100 }}
                onClick={handleFav}
              >
                <Icon name="heart" size={15} /> {fav ? '已收藏' : '收藏'}
              </button>
              <button className="btn btn-ghost" style={{ flex: 1 }} onClick={handleChat}>
                <Icon name="message" size={15} /> 私信卖家
              </button>
              <button
                className="btn btn-primary"
                style={{ flex: 1.2 }}
                disabled={!available}
                onClick={() => {
                  if (!user) return requireLogin()
                  setTradeOpen(true)
                }}
              >
                {available ? '我想要 · 登记意向' : st.label}
              </button>
            </div>
          )}

          {myIntent && (
            <div className="notice">
              <Icon name="info" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
              你已就该商品登记交易意向，可在「交易与评价」中查看进度或取消。
            </div>
          )}
          {item.status === 'rejected' && item.reject_reason && (
            <div className="notice danger">
              <Icon name="alert" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
              审核未通过：{item.reject_reason}
            </div>
          )}
          {item.status === 'pending' && (
            <div className="notice warn">
              <Icon name="clock" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
              该商品正在等待管理员审核，审核通过后才会出现在检索结果中。
            </div>
          )}

          <button
            className="text-sm text-3 row gap-4"
            style={{ alignSelf: 'flex-start' }}
            onClick={() => (user ? setReportOpen(true) : requireLogin())}
          >
            <Icon name="flag" size={13} /> 举报该商品
          </button>
        </div>
      </div>

      {/* ---------- 描述 ---------- */}
      <div className="detail-section">
        <h3 className="panel-title">商品描述</h3>
        <p className="detail-desc">{item.description}</p>
        <div className="divider" style={{ margin: '18px 0 14px' }} />
        <div className="row gap-16 text-sm text-3" style={{ flexWrap: 'wrap' }}>
          <span className="row gap-4"><Icon name="tag" size={13} /> {item.category}</span>
          <span className="row gap-4"><Icon name="box" size={13} /> {item.condition}</span>
          <span className="row gap-4"><Icon name="location" size={13} /> {item.trade_place}</span>
          <span className="row gap-4"><Icon name="clock" size={13} /> {formatTime(item.created_at)}</span>
        </div>
      </div>

      <div className="detail-section">
        <h3 className="panel-title">交易须知</h3>
        <ul className="safety-list" style={{ gap: 10 }}>
          {SAFETY_TIPS.map((t) => (
            <li key={t}>
              <Icon name="check" size={14} style={{ color: 'var(--primary)', marginTop: 3, flexShrink: 0 }} />
              {t}
            </li>
          ))}
        </ul>
      </div>

      {/* ---------- 相似推荐 ---------- */}
      {similar.length > 0 && (
        <div style={{ marginTop: 26 }}>
          <div className="row-between" style={{ marginBottom: 12 }}>
            <h2 style={{ fontSize: 16, fontWeight: 750 }}>同类闲置</h2>
            <Link to={`/search?cat=${encodeURIComponent(item.category)}`} className="text-sm text-2 row gap-4">
              更多 {item.category} <Icon name="chevronRight" size={13} />
            </Link>
          </div>
          <div className="item-grid">
            {similar.map((i) => (
              <ItemCard key={i.id} item={i} seller={userById(i.seller_id)} />
            ))}
          </div>
        </div>
      )}

      {/* ---------- 举报弹窗 ---------- */}
      <Modal
        open={reportOpen}
        title="举报商品"
        onClose={() => setReportOpen(false)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setReportOpen(false)}>取消</button>
            <button className="btn btn-danger" onClick={submitReport}>提交举报</button>
          </>
        }
      >
        <div className="field">
          <label className="label">举报原因</label>
          <div className="chip-group">
            {REPORT_REASONS.map((r) => (
              <button key={r} className={`chip ${reason === r ? 'active' : ''}`} onClick={() => setReason(r)}>
                {r}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label className="label">
            情况说明 <span className="req">*</span>
          </label>
          <textarea
            className="textarea"
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            placeholder="请描述具体问题，例如与描述不符的细节、沟通记录等，便于管理员核查。"
            maxLength={300}
          />
          <div className="hint">最多 300 字。恶意举报会影响你的信用分。</div>
        </div>
        <div className="notice">
          <Icon name="shield" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
          举报提交后生成工单，管理员核查后会在站内通知处理结论。
        </div>
      </Modal>

      {/* ---------- 登记意向弹窗 ---------- */}
      <Modal
        open={tradeOpen}
        title="登记交易意向"
        onClose={() => setTradeOpen(false)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setTradeOpen(false)}>再想想</button>
            <button className="btn btn-primary" onClick={submitIntent}>确认登记</button>
          </>
        }
      >
        <div className="notice warn" style={{ marginBottom: 16 }}>
          <Icon name="alert" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
          意向登记只做备忘，平台不担保交易。登记后商品会标记为「已预订」，
          若最终未成交，请双方在交易记录中取消意向。
        </div>
        <div className="field">
          <label className="label">约定时间与地点</label>
          <textarea
            className="textarea"
            style={{ minHeight: 76 }}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="例如：周六上午 10 点，图书馆前当面验货"
            maxLength={120}
          />
        </div>
        <div className="row gap-10" style={{ fontSize: 12.5, color: 'var(--text-2)' }}>
          <Cover item={item} statusOverlay={false} className="row-thumb" />
          <div>
            <div style={{ fontWeight: 600 }}>{item.title}</div>
            <div className="price" style={{ fontSize: 16 }}>{item.price}</div>
          </div>
        </div>
      </Modal>
    </div>
  )
}
