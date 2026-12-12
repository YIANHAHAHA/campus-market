import { Link } from 'react-router-dom'
import { useApp, useCurrentUser } from '../store/AppContext'
import { Badge, Cover, Empty, Icon } from '../components/ui'
import { formatTime, ITEM_STATUS } from '../lib/utils'

export default function Favorites() {
  const { state, actions, toast } = useApp()
  const user = useCurrentUser()

  const list = state.favorites
    .filter((f) => f.user_id === user?.id)
    .map((f) => ({ fav: f, item: state.items.find((i) => i.id === f.item_id) }))
    .filter((x) => x.item)
    .sort((a, b) => b.fav.created_at - a.fav.created_at)

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <h1 className="page-title">我的收藏</h1>
          <p className="page-desc">收藏的商品不会占用库存，卖家售出后会显示状态变化。</p>
        </div>
        <span className="text-sm text-3">共 {list.length} 件</span>
      </div>

      {list.length === 0 ? (
        <div className="card">
          <Empty
            icon="💛"
            title="还没有收藏任何商品"
            desc="看到喜欢的先收藏，方便之后对比价格和成色。"
            action={<Link className="btn btn-primary" to="/search">去逛逛</Link>}
          />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {list.map(({ item, fav }) => {
            const st = ITEM_STATUS[item.status]
            const seller = state.users.find((u) => u.id === item.seller_id)
            return (
              <div className="row-card" key={item.id}>
                <Link to={`/item/${item.id}`} style={{ flexShrink: 0 }}>
                  <Cover item={item} statusOverlay={false} className="row-thumb" />
                </Link>
                <div className="row-main">
                  <div className="row gap-8" style={{ alignItems: 'flex-start' }}>
                    <Link to={`/item/${item.id}`} className="row-title ellipsis" style={{ flex: 1 }}>
                      {item.title}
                    </Link>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </div>
                  <div className="row-meta">
                    <span className="price" style={{ fontSize: 17 }}>{item.price}</span>
                    <span>{item.category}</span>
                    <span>·</span>
                    <span>{item.condition}</span>
                    <span>·</span>
                    <span>{item.trade_place}</span>
                  </div>
                  <div className="row-meta">
                    <span>卖家 {seller?.nickname}</span>
                    <span>·</span>
                    <span>收藏于 {formatTime(fav.created_at)}</span>
                  </div>
                </div>
                <div className="row-actions">
                  <div className="row-actions-inline">
                    <Link to={`/item/${item.id}`} className="btn btn-ghost btn-sm">查看</Link>
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={async () => {
                        const res = await actions.toggleFavorite(item.id)
                        toast(res.ok ? '已取消收藏' : res.message, res.ok ? 'success' : 'error')
                      }}
                    >
                      取消收藏
                    </button>
                  </div>
                  <Link
                    to={`/messages?item=${item.id}`}
                    className="text-sm row gap-4"
                    style={{ color: 'var(--primary-dark)' }}
                  >
                    <Icon name="message" size={13} /> 联系卖家
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
