import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useApp, useCurrentUser } from '../store/AppContext'
import { tradeApi } from '../api'
import ItemCard from '../components/ItemCard'
import PlaceSelect from '../components/PlaceSelect'
import { COLLEGES } from '../data/mock'
import { Avatar, Badge, Empty, Icon, Stars } from '../components/ui'
import ChangePasswordCard from '../components/ChangePasswordCard'
import { formatDate, formatTime, ITEM_STATUS, REPORT_STATUS } from '../lib/utils'

const MENU = [
  { key: 'profile', label: '账号资料', icon: 'user' },
  { key: 'reviews', label: '收到的评价', icon: 'star' },
  { key: 'reports', label: '我的举报', icon: 'flag' },
  { key: 'security', label: '账号与安全', icon: 'shield' },
]

export default function Profile() {
  const { state, actions, toast } = useApp()
  const me = useCurrentUser()
  const [params] = useSearchParams()
  const viewId = params.get('user') ? Number(params.get('user')) : null
  const target = viewId ? state.users.find((u) => u.id === viewId) : me
  const isSelf = !viewId || viewId === me?.id
  // 管理员没有闲置/收藏/交易业务，个人中心里的对应入口一并隐藏
  const isAdmin = me?.role === 'admin'

  const [tab, setTab] = useState('profile')
  const [form, setForm] = useState({
    nickname: target?.nickname || '',
    college: target?.college || '',
    grade: target?.grade || '',
    trade_place: target?.trade_place || '',
    bio: target?.bio || '',
  })
  const [saving, setSaving] = useState(false)
  const [pwdOpen, setPwdOpen] = useState(false)

  // 兼容历史数据：学院不在现行清单里时，把它作为临时选项保留，避免一打开就被清空
  const collegeOptions = useMemo(
    () => (form.college && !COLLEGES.includes(form.college) ? [form.college, ...COLLEGES] : COLLEGES),
    [form.college],
  )

  // 评价按被查看者拉取：看自己用 store 里已加载的，看别人则按需请求
  const [theirReviews, setTheirReviews] = useState(null)
  useEffect(() => {
    const id = target?.id
    if (!id) return undefined
    let alive = true
    tradeApi
      .reviewsOf(id)
      .then((rows) => {
        if (alive) setTheirReviews(rows)
      })
      .catch(() => {
        if (alive) setTheirReviews(null)
      })
    return () => {
      alive = false
    }
  }, [target?.id])

  const reviews = useMemo(() => {
    if (isSelf) return state.reviews.filter((r) => r.to_user_id === target?.id)
    return theirReviews || []
  }, [state.reviews, target?.id, isSelf, theirReviews])
  const myReports = useMemo(
    () => state.reports.filter((r) => r.reporter_id === me?.id),
    [state.reports, me?.id],
  )
  const theirItems = useMemo(
    () => state.items.filter((i) => i.seller_id === target?.id && ['on_sale', 'reserved'].includes(i.status)),
    [state.items, target?.id],
  )
  const avgRating = reviews.length ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : '5.0'
  const soldCount = state.trades.filter(
    (t) => (t.buyer_id === target?.id || t.seller_id === target?.id) && t.status === 'completed',
  ).length

  if (!target) {
    return (
      <div className="container page">
        <div className="card">
          <Empty icon="🫥" title="用户不存在" desc="该账号可能已注销。" action={<Link className="btn btn-primary" to="/">返回首页</Link>} />
        </div>
      </div>
    )
  }

  const save = () => {
    if (!form.nickname.trim()) return toast('昵称不能为空', 'error')
    if (form.nickname.length > 16) return toast('昵称不超过 16 个字', 'error')
    if (!form.college) return toast('请选择所属学院', 'error')
    if (!form.trade_place.trim()) return toast('请选择或填写常驻交易地点', 'error')
    if (form.bio.length > 80) return toast('简介不超过 80 个字', 'error')
    setSaving(true)
    actions
      .updateProfile({
        nickname: form.nickname.trim(),
        college: form.college,
        grade: form.grade.trim(),
        trade_place: form.trade_place.trim(),
        bio: form.bio.trim(),
        avatar_text: form.nickname.trim().slice(0, 1),
      })
      .then((res) => toast(res.ok ? '资料已更新' : res.message, res.ok ? 'success' : 'error'))
      .finally(() => setSaving(false))
    return true
  }

  const showTab = isSelf ? tab : 'items'

  return (
    <div className="container page">
      <div className="profile-grid">
        {/* ---------- 左侧 ---------- */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="profile-hero">
            <Avatar user={target} />
            <div className="profile-name">{target.nickname}</div>
            <div className="profile-meta">
              {target.college} · {target.grade}
            </div>
            <div className="row gap-6" style={{ marginTop: 8 }}>
              <span className="badge" style={{ background: 'rgba(255,255,255,.16)', color: '#fff', height: 20 }}>
                <Icon name="shield" size={11} /> 已认证
              </span>
              {target.status === 'limited' && (
                <span className="badge" style={{ background: 'rgba(255,180,120,.22)', color: '#ffd9b8', height: 20 }}>
                  账号受限
                </span>
              )}
            </div>
            <div className="profile-stats">
              <div>
                <div className="profile-stat-num">{theirItems.length}</div>
                <div className="profile-stat-label">在售</div>
              </div>
              <div>
                <div className="profile-stat-num">{soldCount}</div>
                <div className="profile-stat-label">成交</div>
              </div>
              <div>
                <div className="profile-stat-num">{target.credit_score}</div>
                <div className="profile-stat-label">信用分</div>
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: 12 }}>
            {isSelf ? (
              <div className="menu-list">
                {MENU.map((m) => (
                  <button key={m.key} className={`menu-item ${tab === m.key ? 'active' : ''}`} onClick={() => setTab(m.key)}>
                    <Icon name={m.icon} size={16} />
                    {m.label}
                    <Icon name="chevronRight" size={14} className="arrow" />
                  </button>
                ))}
                {!isAdmin && (
                  <>
                    <div className="divider" style={{ margin: '8px 0' }} />
                    <Link to="/my/items" className="menu-item">
                      <Icon name="box" size={16} /> 我的闲置
                      <Icon name="chevronRight" size={14} className="arrow" />
                    </Link>
                    <Link to="/my/favorites" className="menu-item">
                      <Icon name="heart" size={16} /> 我的收藏
                      <Icon name="chevronRight" size={14} className="arrow" />
                    </Link>
                    <Link to="/my/trades" className="menu-item">
                      <Icon name="tag" size={16} /> 交易与评价
                      <Icon name="chevronRight" size={14} className="arrow" />
                    </Link>
                  </>
                )}
              </div>
            ) : (
              <div className="menu-list">
                <Link to="/search" className="menu-item">
                  <Icon name="grid" size={16} /> 全部商品
                  <Icon name="chevronRight" size={14} className="arrow" />
                </Link>
                {!isAdmin && (
                  <Link to="/my/trades" className="menu-item">
                    <Icon name="tag" size={16} /> 我的交易
                    <Icon name="chevronRight" size={14} className="arrow" />
                  </Link>
                )}
              </div>
            )}
          </div>

          <div className="card" style={{ padding: 16 }}>
            <div className="text-sm" style={{ fontWeight: 700, marginBottom: 10 }}>信用概览</div>
            <div className="row-between" style={{ marginBottom: 8 }}>
              <span className="text-sm text-2">综合评分</span>
              <span className="row gap-6">
                <Stars value={Math.round(Number(avgRating))} size={13} />
                <b style={{ fontSize: 13 }}>{avgRating}</b>
              </span>
            </div>
            <div className="row-between" style={{ marginBottom: 8 }}>
              <span className="text-sm text-2">评价数量</span>
              <b style={{ fontSize: 13 }}>{reviews.length} 条</b>
            </div>
            <div className="row-between">
              <span className="text-sm text-2">加入时间</span>
              <span className="text-sm text-3">{formatDate(target.joined_at)}</span>
            </div>
            <div className="hint" style={{ marginTop: 10, lineHeight: 1.7 }}>
              信用分由成交流程与评价综合计算，违规行为会导致扣分与权限限制。
            </div>
          </div>
        </aside>

        {/* ---------- 右侧 ---------- */}
        <main style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {showTab === 'profile' && (
            <div className="panel">
              <h2 className="panel-title">账号资料</h2>
              <div className="row gap-10" style={{ marginBottom: 20, padding: 14, background: 'var(--surface-2)', borderRadius: 12 }}>
                <Avatar user={target} size="lg" />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{target.real_name}</div>
                  <div className="text-sm text-3">
                    学号 {target.student_no} · {target.email}
                  </div>
                  <div className="text-sm" style={{ color: 'var(--primary-dark)', marginTop: 2 }}>
                    校内身份已认证，学号与邮箱不可修改
                  </div>
                </div>
              </div>

              <div className="row gap-16" style={{ alignItems: 'flex-start' }}>
                <div className="field" style={{ flex: 1 }}>
                  <label className="label">昵称</label>
                  <input className="input" value={form.nickname} maxLength={16} onChange={(e) => setForm({ ...form, nickname: e.target.value })} />
                  <div className="hint">展示在商品与聊天中的名字</div>
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label className="label">学院</label>
                  <select className="select" value={form.college} onChange={(e) => setForm({ ...form, college: e.target.value })}>
                    <option value="">请选择所属学院</option>
                    {collegeOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="row gap-16" style={{ alignItems: 'flex-start' }}>
                <div className="field" style={{ flex: 1 }}>
                  <label className="label">年级</label>
                  <input className="input" value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label className="label">常驻交易地点</label>
                  <PlaceSelect
                    value={form.trade_place}
                    onChange={(v) => setForm({ ...form, trade_place: v })}
                    placeholder="请选择常驻地点"
                    customPlaceholder="填写常驻地点，如：3 号教学楼大厅"
                  />
                  <div className="hint">发布商品时默认带出该地点</div>
                </div>
              </div>

              <div className="field">
                <label className="label">个人简介</label>
                <textarea
                  className="textarea"
                  style={{ minHeight: 84 }}
                  maxLength={80}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  placeholder="介绍一下你常出的闲置类型，或交易习惯。"
                />
                <div className="row-between">
                  <span className="hint">公开显示在你的主页</span>
                  <span className="hint">{form.bio.length}/80</span>
                </div>
              </div>

              <div className="row gap-10" style={{ justifyContent: 'flex-end' }}>
                <button className="btn btn-ghost" onClick={() => setForm({
                  nickname: target.nickname, college: target.college, grade: target.grade,
                  trade_place: target.trade_place || '', bio: target.bio || '',
                })}>
                  撤销修改
                </button>
                <button className="btn btn-primary" onClick={save} disabled={saving}>
                  {saving ? '保存中…' : '保存资料'}
                </button>
              </div>
            </div>
          )}

          {showTab === 'security' && (
            <div className="panel">
              <h2 className="panel-title">账号与安全</h2>
              <div className="row-between" style={{ padding: '14px 0', borderBottom: '1px solid var(--border)' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>校内身份认证</div>
                  <div className="text-sm text-3">学号 {target.student_no} 已通过校园身份核验</div>
                </div>
                <Badge tone="green">已认证</Badge>
              </div>
              <div className="row-between" style={{ padding: '14px 0', borderBottom: '1px solid var(--border)' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>校园邮箱</div>
                  <div className="text-sm text-3">{target.email}</div>
                </div>
                <span className="text-sm text-3">绑定于 {formatDate(target.joined_at)}</span>
              </div>
              <div style={{ padding: '14px 0', borderBottom: '1px solid var(--border)' }}>
                <div className="row-between">
                  <div>
                    <div style={{ fontWeight: 600 }}>登录密码</div>
                    <div className="text-sm text-3">建议每 6 个月更换一次，修改后立即生效</div>
                  </div>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => setPwdOpen((v) => !v)}
                  >
                    {pwdOpen ? '收起' : '修改'}
                  </button>
                </div>
                {pwdOpen && (
                  <div style={{ maxWidth: 420 }}>
                    <ChangePasswordCard onDone={() => setPwdOpen(false)} />
                  </div>
                )}
              </div>
              <div className="row-between" style={{ padding: '14px 0' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>数据同步</div>
                  <div className="text-sm text-3">从后端重新拉取商品、会话与交易记录</div>
                </div>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={async () => {
                    const res = await actions.resetDemo()
                    toast(res.ok ? '已从数据库重新加载' : res.message, res.ok ? 'success' : 'error')
                  }}
                >
                  重新加载数据
                </button>
              </div>
            </div>
          )}

          {showTab === 'reviews' && (
            <div className="panel">
              <h2 className="panel-title">收到的评价（{reviews.length}）</h2>
              {reviews.length === 0 ? (
                <Empty icon="⭐" title="还没有收到评价" desc="完成一笔交易后，对方可以给你评价。" />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {reviews.map((r) => {
                    const from = state.users.find((u) => u.id === r.from_user_id)
                    return (
                      <div key={r.id} style={{ paddingBottom: 14, borderBottom: '1px solid var(--border)' }}>
                        <div className="row gap-8">
                          <Avatar user={from} size="sm" />
                          <span style={{ fontWeight: 600, fontSize: 13 }}>{from?.nickname}</span>
                          <Stars value={r.rating} size={12} />
                          <span className="text-sm text-3" style={{ marginLeft: 'auto' }}>{formatTime(r.created_at)}</span>
                        </div>
                        <p style={{ fontSize: 13.5, marginTop: 6, lineHeight: 1.7 }}>{r.content}</p>
                        <div className="row gap-6" style={{ marginTop: 6, flexWrap: 'wrap' }}>
                          {r.tags?.map((t) => (
                            <span className="badge green" key={t}>{t}</span>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {showTab === 'reports' && (
            <div className="panel">
              <h2 className="panel-title">我的举报（{myReports.length}）</h2>
              {myReports.length === 0 ? (
                <Empty icon="🚩" title="没有举报记录" desc="遇到违规商品或用户时，可在详情页发起举报。" />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {myReports.map((r) => {
                    const st = REPORT_STATUS[r.status]
                    const targetItem = r.target_type === 'item' ? state.items.find((i) => i.id === r.target_id) : null
                    const targetUser = r.target_type === 'user' ? state.users.find((u) => u.id === r.target_id) : null
                    return (
                      <div key={r.id} className="row-card" style={{ alignItems: 'flex-start' }}>
                        <div style={{ flex: 1 }}>
                          <div className="row gap-8">
                            <span style={{ fontWeight: 650 }}>
                              {targetItem ? targetItem.title : targetUser ? `用户：${targetUser.nickname}` : '对象已删除'}
                            </span>
                            <Badge tone={st.tone}>{st.label}</Badge>
                          </div>
                          <div className="text-sm text-3" style={{ marginTop: 3 }}>
                            {r.reason} · {formatTime(r.created_at)}
                          </div>
                          <div className="text-sm text-2" style={{ marginTop: 5 }}>{r.detail}</div>
                          {r.result && (
                            <div className="notice" style={{ marginTop: 8, padding: '8px 10px' }}>
                              <Icon name="check" size={13} style={{ marginTop: 2, flexShrink: 0 }} />
                              处理结果：{r.result}
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {showTab === 'items' && (
            <div className="panel">
              <h2 className="panel-title">{isSelf ? '我的在售商品' : `${target.nickname} 的在售商品`}（{theirItems.length}）</h2>
              {theirItems.length === 0 ? (
                <Empty icon="📦" title="暂无在售商品" />
              ) : (
                <div className="item-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
                  {theirItems.map((i) => (
                    <ItemCard key={i.id} item={i} seller={target} showStatus />
                  ))}
                </div>
              )}
            </div>
          )}

          {isSelf && (
            <div className="panel" style={{ padding: 16 }}>
              <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>账号状态正常</div>
                  <div className="text-sm text-3">认证学生 · 可正常发布与交易</div>
                </div>
                <span className="badge green"><span className="dot" /> 正常</span>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* 状态说明 */}
      <div className="text-sm text-3" style={{ marginTop: 14 }}>
        商品状态说明：{Object.values(ITEM_STATUS).map((s) => s.label).join(' / ')}
      </div>
    </div>
  )
}
