import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp, useCurrentUser } from '../store/AppContext'
import { Badge, Cover, Empty, Icon, Modal } from '../components/ui'
import { formatTime, ITEM_STATUS } from '../lib/utils'

const TABS = [
  { key: 'all', label: '全部' },
  { key: 'pending', label: '待审核' },
  { key: 'on_sale', label: '在售中' },
  { key: 'reserved', label: '已预订' },
  { key: 'sold', label: '已售出' },
  { key: 'off_shelf', label: '已下架' },
  { key: 'rejected', label: '未通过' },
  { key: 'draft', label: '草稿' },
]

export default function MyItems() {
  const { state, actions, toast } = useApp()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const [tab, setTab] = useState('all')
  const [confirm, setConfirm] = useState(null) // {title, desc, danger, onOk}

  const mine = useMemo(
    () => state.items.filter((i) => i.seller_id === user?.id).sort((a, b) => b.updated_at - a.updated_at),
    [state.items, user],
  )

  const count = (key) => (key === 'all' ? mine.length : mine.filter((i) => i.status === key).length)
  const list = tab === 'all' ? mine : mine.filter((i) => i.status === tab)

  const stats = {
    onSale: count('on_sale'),
    reserved: count('reserved'),
    sold: count('sold'),
    views: mine.reduce((s, i) => s + i.views, 0),
    favs: mine.reduce((s, i) => s + i.favorite_count, 0),
  }

  const doAction = async (item, action) => {
    const map = {
      off: ['off_shelf', '商品已下架，不再对外展示'],
      on: ['pending', '已重新提交审核'],
      sold: ['sold', '已标记为售出'],
      submit: ['pending', '已提交审核'],
      draft: ['draft', '已撤回，商品回到草稿箱'],
    }
    if (action === 'delete') {
      const res = await actions.deleteItem(item.id)
      toast(res.ok ? '商品已删除' : res.message, res.ok ? 'success' : 'error')
      return
    }
    const [status, message] = map[action] || []
    if (!status) return
    const res = await actions.setItemStatus(item.id, status)
    toast(res.ok ? message : res.message, res.ok ? 'success' : 'error')
  }

  const ask = (item, action) => {
    const map = {
      off: {
        title: '下架该商品？',
        desc: '下架后商品不再出现在检索结果中，你可以随时重新上架（需再次审核）。',
      },
      delete: {
        title: '删除该商品？',
        desc: '删除后不可恢复，相关收藏记录也会一并清除。',
        danger: true,
      },
      sold: {
        title: '标记为已售出？',
        desc: '标记后商品将结束展示，并按当前成交记录保留在历史中。',
      },
    }
    const conf = map[action]
    if (!conf) return doAction(item, action)
    setConfirm({
      ...conf,
      onOk: () => {
        doAction(item, action)
        setConfirm(null)
      },
    })
    return true
  }

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <h1 className="page-title">我的闲置</h1>
          <p className="page-desc">管理你发布的商品：编辑、下架、标记售出，或查看审核状态。</p>
        </div>
        <Link to="/publish" className="btn btn-primary">
          <Icon name="plus" size={15} /> 发布新闲置
        </Link>
      </div>

      {/* 概览 */}
      <div className="stat-grid" style={{ marginBottom: 18, gridTemplateColumns: 'repeat(4, minmax(0,1fr))' }}>
        <div className="stat-card">
          <div className="stat-label">在售中</div>
          <div className="stat-value">{stats.onSale}</div>
          <div className="stat-sub">已预订 {stats.reserved} 件</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">累计浏览</div>
          <div className="stat-value">{stats.views}</div>
          <div className="stat-sub">所有发布商品合计</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">被收藏</div>
          <div className="stat-value">{stats.favs}</div>
          <div className="stat-sub">收藏数越高越容易成交</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">已售出</div>
          <div className="stat-value">{stats.sold}</div>
          <div className="stat-sub">记得邀请买家互评</div>
        </div>
      </div>

      <div className="panel" style={{ padding: 0 }}>
        <div className="tabs" style={{ padding: '0 14px' }}>
          {TABS.map((t) => (
            <button key={t.key} className={`tab ${tab === t.key ? 'active' : ''}`} onClick={() => setTab(t.key)}>
              {t.label}
              <span className="num">{count(t.key)}</span>
            </button>
          ))}
        </div>

        <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {list.length === 0 ? (
            <Empty
              icon="📦"
              title={tab === 'all' ? '你还没有发布过闲置' : '这个分类下暂时没有商品'}
              desc="毕业清仓、换季整理，都可以把用不上的东西挂上来。"
              action={<Link className="btn btn-primary" to="/publish">去发布</Link>}
            />
          ) : (
            list.map((item) => {
              const st = ITEM_STATUS[item.status]
              return (
                <div className="row-card" key={item.id}>
                  <div style={{ position: 'relative', flexShrink: 0 }}>
                    <Cover item={item} statusOverlay={false} className="row-thumb" />
                  </div>

                  <div className="row-main">
                    <div className="row gap-8" style={{ alignItems: 'flex-start' }}>
                      <Link to={`/item/${item.id}`} className="row-title ellipsis" style={{ flex: 1 }}>
                        {item.title}
                      </Link>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </div>

                    <div className="row-meta">
                      <span className="price" style={{ fontSize: 16 }}>{item.price}</span>
                      {item.original_price > 0 && (
                        <span style={{ textDecoration: 'line-through' }}>¥{item.original_price}</span>
                      )}
                      <span>·</span>
                      <span>{item.category}</span>
                      <span>·</span>
                      <span>{item.condition}</span>
                    </div>

                    {item.status === 'rejected' && item.reject_reason && (
                      <div className="text-sm" style={{ color: 'var(--danger)' }}>
                        驳回原因：{item.reject_reason}
                      </div>
                    )}

                    <div className="row-meta" style={{ marginTop: 2 }}>
                      <span className="row gap-4"><Icon name="eye" size={12} /> {item.views}</span>
                      <span className="row gap-4"><Icon name="heart" size={12} /> {item.favorite_count}</span>
                      <span className="row gap-4"><Icon name="clock" size={12} /> {formatTime(item.updated_at)}</span>
                    </div>
                  </div>

                  <div className="row-actions">
                    <div className="row-actions-inline">
                      {['draft', 'rejected', 'off_shelf', 'on_sale', 'reserved'].includes(item.status) && (
                        <Link className="btn btn-ghost btn-sm" to={`/publish?id=${item.id}`}>
                          编辑
                        </Link>
                      )}

                      {item.status === 'draft' && (
                        <button className="btn btn-primary btn-sm" onClick={() => doAction(item, 'submit')}>
                          提交审核
                        </button>
                      )}
                      {item.status === 'pending' && (
                        <>
                          <span className="btn btn-ghost btn-sm" style={{ cursor: 'default', color: 'var(--text-3)' }}>
                            审核中
                          </span>
                          <button className="btn btn-ghost btn-sm" onClick={() => doAction(item, 'draft')}>
                            撤回
                          </button>
                        </>
                      )}
                      {item.status === 'on_sale' && (
                        <>
                          <button className="btn btn-ghost btn-sm" onClick={() => ask(item, 'off')}>下架</button>
                          <button className="btn btn-soft btn-sm" onClick={() => ask(item, 'sold')}>标记售出</button>
                        </>
                      )}
                      {item.status === 'off_shelf' && (
                        <button className="btn btn-primary btn-sm" onClick={() => doAction(item, 'on')}>重新上架</button>
                      )}
                      {item.status === 'rejected' && (
                        <button className="btn btn-primary btn-sm" onClick={() => navigate(`/publish?id=${item.id}`)}>
                          修改后重提
                        </button>
                      )}
                      {item.status === 'reserved' && (
                        <button className="btn btn-soft btn-sm" onClick={() => ask(item, 'sold')}>确认售出</button>
                      )}
                      {['draft', 'rejected'].includes(item.status) && (
                        <button className="btn btn-danger btn-sm" onClick={() => ask(item, 'delete')}>删除</button>
                      )}
                    </div>
                    <Link to={`/item/${item.id}`} className="text-sm text-3 row gap-4">
                      查看详情 <Icon name="chevronRight" size={12} />
                    </Link>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>

      <div className="notice" style={{ marginTop: 16 }}>
        <Icon name="info" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
        商品状态口径：草稿 → 待审核 → 在售 → 已预订 → 已售出；审核驳回后可修改重提，下架商品可重新上架。
      </div>

      <Modal
        open={!!confirm}
        title={confirm?.title}
        onClose={() => setConfirm(null)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setConfirm(null)}>取消</button>
            <button className={`btn ${confirm?.danger ? 'btn-danger' : 'btn-primary'}`} onClick={confirm?.onOk}>
              确认
            </button>
          </>
        }
      >
        <p className="text-2" style={{ lineHeight: 1.8, paddingBottom: 8 }}>{confirm?.desc}</p>
      </Modal>
    </div>
  )
}
