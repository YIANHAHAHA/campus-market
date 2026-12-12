import { Link, useNavigate } from 'react-router-dom'
import { useApp, useCurrentUser, useDerived } from '../store/AppContext'
import ItemCard from '../components/ItemCard'
import { Empty, Icon } from '../components/ui'
import { SAFETY_TIPS } from '../data/mock'
import { categoryVisual } from '../lib/utils'

export default function Home() {
  const { state } = useApp()
  const user = useCurrentUser()
  const { userById } = useDerived()
  const navigate = useNavigate()

  const onSale = state.items
    .filter((i) => i.status === 'on_sale')
    .sort((a, b) => b.created_at - a.created_at)

  const startOfToday = new Date().setHours(0, 0, 0, 0)
  const pub = state.publicStats
  const todayNew = pub?.today ?? state.items.filter((i) => i.created_at >= startOfToday).length
  const studentCount = pub?.users ?? state.users.filter((u) => u.role === 'student').length
  const doneCount = pub?.completed ?? state.trades.filter((t) => t.status === 'completed').length

  const catCount = (name) => state.items.filter((i) => i.category === name && i.status === 'on_sale').length
  const hotTags = ['考研资料', 'iPad', '山地车', '宿舍神器', '毕业清仓', '四六级']

  return (
    <div className="container page">
      {/* ---------- Hero ---------- */}
      <section className="hero">
        <span className="hero-kicker">
          <Icon name="shield" size={13} /> 仅限本校认证学生 · 校内当面交易
        </span>
        <h1>
          毕业带不走的，<br className="hide-sm" />
          留给下一个宿舍。
        </h1>
        <p>
          教材、数码、小家电、运动装备 —— 校内闲置在这里重新流转。平台只做信息撮合，
          不收中间费，交易当面验货。
        </p>
        <div className="row gap-12" style={{ marginTop: 20, position: 'relative', zIndex: 1 }}>
          <button className="btn btn-lg" style={{ background: '#fff', color: '#0a7a5f' }} onClick={() => navigate('/search')}>
            去逛逛
            <Icon name="chevronRight" size={16} />
          </button>
          <button
            className="btn btn-lg"
            style={{ background: 'rgba(255,255,255,.14)', color: '#fff', border: '1px solid rgba(255,255,255,.3)' }}
            onClick={() => navigate(user ? (user.role === 'admin' ? '/admin/review' : '/publish') : '/login')}
          >
            <Icon name={user?.role === 'admin' ? 'shield' : 'plus'} size={16} />
            {user?.role === 'admin' ? '管理后台' : '发布闲置'}
          </button>
        </div>
        <div className="hero-stats">
          <div>
            <div className="hero-stat-num">{onSale.length}</div>
            <div className="hero-stat-label">在售闲置</div>
          </div>
          <div>
            <div className="hero-stat-num">{studentCount}</div>
            <div className="hero-stat-label">认证同学</div>
          </div>
          <div>
            <div className="hero-stat-num">{todayNew}</div>
            <div className="hero-stat-label">今日上新</div>
          </div>
          <div>
            <div className="hero-stat-num">{doneCount}</div>
            <div className="hero-stat-label">已成交</div>
          </div>
        </div>
      </section>

      {/* ---------- 分类 ---------- */}
      <section style={{ marginBottom: 26 }}>
        <div className="row-between" style={{ marginBottom: 12 }}>
          <h2 style={{ fontSize: 16, fontWeight: 750 }}>按分类逛</h2>
          <Link to="/search" className="text-sm text-2 row gap-4">
            全部分类 <Icon name="chevronRight" size={13} />
          </Link>
        </div>
        <div className="cat-grid">
          {state.categories
            .filter((c) => c.enabled)
            .map((c) => {
              const v = categoryVisual(c.name)
              return (
                <Link key={c.id} to={`/search?cat=${encodeURIComponent(c.name)}`} className="cat-tile">
                  <span className="cat-emoji" style={v.softStyle}>
                    {v.emoji}
                  </span>
                  <span className="cat-name">{c.name}</span>
                  <span className="cat-count">{catCount(c.name)} 件</span>
                </Link>
              )
            })}
        </div>
      </section>

      {/* ---------- 最新上架 + 侧栏 ---------- */}
      <div className="home-layout">
        <section>
          <div className="row-between" style={{ marginBottom: 12 }}>
            <h2 style={{ fontSize: 16, fontWeight: 750 }}>
              最新上架
              <span className="text-sm text-3" style={{ fontWeight: 500, marginLeft: 8 }}>
                校园里刚放出来的
              </span>
            </h2>
            <Link to="/search?sort=new" className="text-sm text-2 row gap-4">
              查看更多 <Icon name="chevronRight" size={13} />
            </Link>
          </div>

          {onSale.length === 0 ? (
            <Empty title="还没有在售商品" desc="成为第一个发布闲置的人吧" action={<Link className="btn btn-primary" to="/publish">发布闲置</Link>} />
          ) : (
            <div className="item-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
              {onSale.slice(0, 6).map((item) => (
                <ItemCard key={item.id} item={item} seller={userById(item.seller_id)} />
              ))}
            </div>
          )}

          {onSale.length > 6 && (
            <div style={{ textAlign: 'center', marginTop: 20 }}>
              <Link to="/search" className="btn btn-ghost">
                查看全部 {onSale.length} 件闲置
                <Icon name="chevronRight" size={15} />
              </Link>
            </div>
          )}
        </section>

        <aside style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="panel" style={{ padding: 18 }}>
            <div className="row gap-8" style={{ marginBottom: 10 }}>
              <span style={{ fontSize: 15 }}>📢</span>
              <h3 style={{ fontSize: 13.5, fontWeight: 750 }}>平台公告</h3>
            </div>
            <p style={{ fontSize: 12.5, color: 'var(--text-2)', lineHeight: 1.8 }}>
              新发布的商品需经管理员审核后才会公开展示，通常在 2 小时内完成。
              发布时请使用真实实物照片与准确描述，避免被驳回。
            </p>
            <div className="divider" style={{ margin: '12px 0' }} />
            <div className="row-between text-sm text-3">
              <span>审核时间 08:00 - 22:00</span>
              <span className="badge green">正常</span>
            </div>
          </div>

          <div className="panel" style={{ padding: 18 }}>
            <div className="row gap-8" style={{ marginBottom: 12 }}>
              <span style={{ fontSize: 15 }}>🛡️</span>
              <h3 style={{ fontSize: 13.5, fontWeight: 750 }}>交易安全须知</h3>
            </div>
            <ul className="safety-list">
              {SAFETY_TIPS.map((t, i) => (
                <li key={t}>
                  <span
                    style={{
                      width: 16, height: 16, borderRadius: '50%', background: 'var(--primary-soft)',
                      color: 'var(--primary-dark)', fontSize: 10, fontWeight: 700, display: 'flex',
                      alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 2,
                    }}
                  >
                    {i + 1}
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="panel" style={{ padding: 18 }}>
            <div className="row gap-8" style={{ marginBottom: 10 }}>
              <span style={{ fontSize: 15 }}>🔥</span>
              <h3 style={{ fontSize: 13.5, fontWeight: 750 }}>大家在找</h3>
            </div>
            <div className="row gap-6" style={{ flexWrap: 'wrap' }}>
              {hotTags.map((t) => (
                <Link key={t} to={`/search?q=${encodeURIComponent(t)}`} className="chip sm">
                  {t}
                </Link>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
