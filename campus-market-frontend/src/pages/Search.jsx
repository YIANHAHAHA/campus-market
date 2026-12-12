import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useApp, useDerived } from '../store/AppContext'
import ItemCard from '../components/ItemCard'
import { Empty, Icon, Pagination } from '../components/ui'
import { CONDITIONS, PLACES } from '../data/mock'
import { categoryVisual } from '../lib/utils'

const SORTS = [
  { key: 'default', label: '综合' },
  { key: 'new', label: '最新发布' },
  { key: 'price_asc', label: '价格升序' },
  { key: 'price_desc', label: '价格降序' },
]

const PRICE_RANGES = [
  { label: '50 元以下', min: 0, max: 50 },
  { label: '50 - 200', min: 50, max: 200 },
  { label: '200 - 500', min: 200, max: 500 },
  { label: '500 元以上', min: 500, max: '' },
]

const PAGE_SIZE = 12

export default function Search() {
  const { state } = useApp()
  const { userById } = useDerived()
  const [params, setParams] = useSearchParams()

  const q = params.get('q') || ''
  const cat = params.get('cat') || ''
  const cond = params.get('cond') || ''
  const place = params.get('place') || ''
  const sort = params.get('sort') || 'default'
  const min = params.get('min') || ''
  const max = params.get('max') || ''
  const page = Number(params.get('page') || 1)

  const [minInput, setMinInput] = useState(min)
  const [maxInput, setMaxInput] = useState(max)

  // 筛选地点 = 7 个校内预设 + 商品里实际出现过的自定义地点
  const placeOptions = useMemo(() => {
    const custom = Array.from(
      new Set(
        state.items
          .map((i) => i.trade_place)
          .filter((p) => p && !PLACES.includes(p)),
      ),
    )
    return [...PLACES, ...custom]
  }, [state.items])

  useEffect(() => {
    setMinInput(min)
    setMaxInput(max)
  }, [min, max])

  const update = (patch, resetPage = true) => {
    const next = new URLSearchParams(params)
    Object.entries(patch).forEach(([k, v]) => {
      if (v === '' || v == null) next.delete(k)
      else next.set(k, String(v))
    })
    if (resetPage) next.delete('page')
    setParams(next, { replace: true })
  }

  const applyPrice = () => {
    update({ min: minInput, max: maxInput })
  }

  const list = useMemo(() => {
    let arr = state.items.filter((i) => ['on_sale', 'reserved'].includes(i.status))

    if (q.trim()) {
      const key = q.trim().toLowerCase()
      arr = arr.filter(
        (i) =>
          i.title.toLowerCase().includes(key) ||
          i.description.toLowerCase().includes(key) ||
          i.category.includes(key),
      )
    }
    if (cat) arr = arr.filter((i) => i.category === cat)
    if (cond) arr = arr.filter((i) => i.condition === cond)
    if (place) arr = arr.filter((i) => i.trade_place === place)
    if (min !== '') arr = arr.filter((i) => i.price >= Number(min))
    if (max !== '') arr = arr.filter((i) => i.price <= Number(max))

    switch (sort) {
      case 'new':
        arr = [...arr].sort((a, b) => b.created_at - a.created_at)
        break
      case 'price_asc':
        arr = [...arr].sort((a, b) => a.price - b.price)
        break
      case 'price_desc':
        arr = [...arr].sort((a, b) => b.price - a.price)
        break
      default:
        arr = [...arr].sort(
          (a, b) =>
            b.favorite_count * 12 + b.views * 0.4 - (a.favorite_count * 12 + a.views * 0.4),
        )
    }
    return arr
  }, [state.items, q, cat, cond, place, sort, min, max])

  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE))
  const current = Math.min(page, totalPages)
  const pageItems = list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  const hasFilter = q || cat || cond || place || min !== '' || max !== ''
  const catCount = (name) => state.items.filter((i) => i.category === name && ['on_sale', 'reserved'].includes(i.status)).length

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <h1 className="page-title">
            {q ? (
              <>
                “<span style={{ color: 'var(--primary-dark)' }}>{q}</span>” 的搜索结果
              </>
            ) : cat ? (
              cat
            ) : (
              '逛逛校园闲置'
            )}
          </h1>
          <p className="page-desc">
            共找到 <b>{list.length}</b> 件在售商品
            {cat && ` · 分类：${cat}`}
            {cond && ` · 成色：${cond}`}
            {place && ` · 地点：${place}`}
          </p>
        </div>
      </div>

      {/* 小屏横向分类 */}
      <div className="row gap-6 hide-lg" style={{ overflowX: 'auto', paddingBottom: 10, marginBottom: 8 }}>
        <button className={`chip sm ${!cat ? 'active' : ''}`} onClick={() => update({ cat: '' })}>
          全部
        </button>
        {state.categories.filter((c) => c.enabled).map((c) => (
          <button
            key={c.id}
            className={`chip sm ${cat === c.name ? 'active' : ''}`}
            onClick={() => update({ cat: c.name })}
            style={{ whiteSpace: 'nowrap' }}
          >
            {c.emoji} {c.name}
          </button>
        ))}
      </div>

      <div className="list-layout">
        {/* ---------- 筛选侧栏 ---------- */}
        <aside className="card filter-panel" style={{ padding: 16 }}>
          <div className="row-between" style={{ marginBottom: 4 }}>
            <span style={{ fontWeight: 750, fontSize: 13.5 }}>筛选条件</span>
            {hasFilter && (
              <button
                className="text-sm"
                style={{ color: 'var(--primary-dark)' }}
                onClick={() => setParams({}, { replace: true })}
              >
                重置
              </button>
            )}
          </div>

          <div className="filter-group">
            <div className="filter-label">商品分类</div>
            <div className="cat-filter">
              <button className={`cat-filter-item ${!cat ? 'active' : ''}`} onClick={() => update({ cat: '' })}>
                <span>全部分类</span>
                <span className="n">{state.items.filter((i) => ['on_sale', 'reserved'].includes(i.status)).length}</span>
              </button>
              {state.categories.filter((c) => c.enabled).map((c) => (
                <button
                  key={c.id}
                  className={`cat-filter-item ${cat === c.name ? 'active' : ''}`}
                  onClick={() => update({ cat: c.name })}
                >
                  <span className="row gap-6">
                    <span style={{ fontSize: 14 }}>{c.emoji}</span>
                    {c.name}
                  </span>
                  <span className="n">{catCount(c.name)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="filter-group">
            <div className="filter-label">价格区间</div>
            <div className="price-range">
              <input
                className="input"
                placeholder="最低"
                inputMode="numeric"
                value={minInput}
                onChange={(e) => setMinInput(e.target.value.replace(/\D/g, ''))}
                onBlur={applyPrice}
                onKeyDown={(e) => e.key === 'Enter' && applyPrice()}
              />
              <span className="text-3">—</span>
              <input
                className="input"
                placeholder="最高"
                inputMode="numeric"
                value={maxInput}
                onChange={(e) => setMaxInput(e.target.value.replace(/\D/g, ''))}
                onBlur={applyPrice}
                onKeyDown={(e) => e.key === 'Enter' && applyPrice()}
              />
            </div>
            <div className="filter-opts" style={{ marginTop: 8 }}>
              {PRICE_RANGES.map((r) => (
                <button
                  key={r.label}
                  className={`chip sm ${String(min) === String(r.min) && String(max) === String(r.max) ? 'active' : ''}`}
                  onClick={() => update({ min: r.min, max: r.max })}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="filter-group">
            <div className="filter-label">成色</div>
            <div className="filter-opts">
              {CONDITIONS.map((c) => (
                <button
                  key={c}
                  className={`chip sm ${cond === c ? 'active' : ''}`}
                  onClick={() => update({ cond: cond === c ? '' : c })}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="filter-group">
            <div className="filter-label">交易地点</div>
            <div className="filter-opts">
              {placeOptions.map((p) => (
                <button
                  key={p}
                  className={`chip sm ${place === p ? 'active' : ''}`}
                  onClick={() => update({ place: place === p ? '' : p })}
                  style={{ maxWidth: '100%' }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* ---------- 结果区 ---------- */}
        <main>
          <div className="toolbar">
            <div className="toolbar-sort">
              {SORTS.map((s) => (
                <button
                  key={s.key}
                  className={`sort-btn ${sort === s.key ? 'active' : ''}`}
                  onClick={() => update({ sort: s.key })}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="result-count">
              共 <b>{list.length}</b> 件 · 第 {current}/{totalPages} 页
            </div>
          </div>

          {hasFilter && (
            <div className="active-filters">
              {q && (
                <span className="filter-tag">
                  关键词：{q}
                  <button onClick={() => update({ q: '' })}>×</button>
                </span>
              )}
              {cat && (
                <span className="filter-tag">
                  {cat}
                  <button onClick={() => update({ cat: '' })}>×</button>
                </span>
              )}
              {cond && (
                <span className="filter-tag">
                  {cond}
                  <button onClick={() => update({ cond: '' })}>×</button>
                </span>
              )}
              {place && (
                <span className="filter-tag">
                  {place}
                  <button onClick={() => update({ place: '' })}>×</button>
                </span>
              )}
              {(min !== '' || max !== '') && (
                <span className="filter-tag">
                  ¥{min || 0} - {max || '不限'}
                  <button onClick={() => update({ min: '', max: '' })}>×</button>
                </span>
              )}
            </div>
          )}

          {pageItems.length === 0 ? (
            <div className="card">
              <Empty
                icon="🔍"
                title="没有找到符合条件的商品"
                desc="试试减少筛选条件，或者换一个关键词。好物可能还没被发出来。"
                action={
                  <button className="btn btn-ghost" onClick={() => setParams({}, { replace: true })}>
                    清空筛选条件
                  </button>
                }
              />
            </div>
          ) : (
            <>
              <div className="item-grid">
                {pageItems.map((item) => (
                  <ItemCard key={item.id} item={item} seller={userById(item.seller_id)} showStatus />
                ))}
              </div>
              <Pagination
                page={current}
                total={list.length}
                pageSize={PAGE_SIZE}
                onChange={(p) => update({ page: p }, false)}
              />
            </>
          )}

          <div className="notice" style={{ marginTop: 22 }}>
            <Icon name="info" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
            <span>
              检索结果按发布时间与热度综合排序，默认只展示在售与已预订商品。
              已售出、下架商品不再出现在列表中，但仍保留在交易记录里可查。
            </span>
          </div>
        </main>
      </div>
    </div>
  )
}
