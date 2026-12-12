import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../../store/AppContext'
import { Badge, Icon } from '../../components/ui'
import { ITEM_STATUS, TRADE_STATUS, categoryVisual } from '../../lib/utils'

const DAY = 24 * 3600 * 1000

export default function AdminStats() {
  const { state, actions } = useApp()

  // 统计口径由后端聚合，进页面拉一次最新数据
  useEffect(() => {
    actions.refreshStats()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const stats = useMemo(() => {
    const s = state.stats
    const ov = s?.overview
    const byItem = ov?.items?.by_status || {}
    const byTrade = ov?.trades?.by_status || {}
    const byReport = ov?.reports?.by_status || {}

    const days = (s?.trend?.items || []).map((d) => ({
      label: `${Number(d.date.slice(5, 7))}/${Number(d.date.slice(8, 10))}`,
      value: d.items,
    }))
    const catStats = (s?.categories || [])
      .map((c) => ({ name: c.name, emoji: c.emoji, count: c.count }))
      .sort((a, b) => b.count - a.count)
    const tradeStats = Object.keys(TRADE_STATUS).map((k) => ({
      key: k,
      label: TRADE_STATUS[k].label,
      count: byTrade[k] || 0,
    }))
    const topItems = s?.hotItems || []
    const totalReports = ov?.reports?.total || 0
    const doneReports = byReport.done || 0

    return {
      onSale: byItem.on_sale || 0,
      pending: byItem.pending || 0,
      sold: byItem.sold || 0,
      rejected: byItem.rejected || 0,
      completed: ov?.trades?.completed || 0,
      totalTrades: ov?.trades?.total || 0,
      students: ov?.users?.total || 0,
      doneReports,
      totalReports,
      pendingReports: byReport.pending || 0,
      days,
      catStats,
      tradeStats,
      topItems,
      totalItems: ov?.items?.total || 0,
      gmv: ov?.trades?.gmv || '0.00',
      reportRate: totalReports ? Math.round((doneReports / totalReports) * 100) : 100,
    }
  }, [state.stats])

  const maxDay = Math.max(1, ...stats.days.map((d) => d.value))
  const maxCat = Math.max(1, ...stats.catStats.map((c) => c.count))

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">运营统计</h1>
          <p className="page-desc">平台发布、成交、审核与举报的总体运行情况（演示数据实时计算）。</p>
        </div>
        <div className="row gap-8 text-sm text-3">
          <Icon name="refresh" size={14} /> 数据随操作实时更新
        </div>
      </div>

      <div className="stat-grid" style={{ marginBottom: 16 }}>
        <div className="stat-card">
          <div className="stat-label">商品总数</div>
          <div className="stat-value">{stats.totalItems}</div>
          <div className="stat-sub">在售 {stats.onSale} · 待审核 {stats.pending}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">累计成交</div>
          <div className="stat-value">{stats.completed}</div>
          <div className="stat-sub">已售出商品 {stats.sold} 件</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">认证学生</div>
          <div className="stat-value">{stats.students}</div>
          <div className="stat-sub">全部通过学号核验</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">举报处置率</div>
          <div className="stat-value">{stats.reportRate}%</div>
          <div className="stat-sub">共 {stats.totalReports} 条工单</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.35fr) minmax(0,1fr)', gap: 16, alignItems: 'start' }}>
        {/* 发布趋势 */}
        <div className="panel">
          <div className="row-between" style={{ marginBottom: 6 }}>
            <h2 className="panel-title" style={{ marginBottom: 0 }}>近 7 天发布量</h2>
            <Badge tone="green">按创建时间统计</Badge>
          </div>
          <div className="bar-chart">
            {stats.days.map((d) => (
              <div className="bar-col" key={d.label}>
                <span className="bar-value">{d.value}</span>
                <div
                  className="bar"
                  style={{ height: `${Math.max(4, (d.value / maxDay) * 108)}px` }}
                  title={`${d.label}：${d.value} 件`}
                />
                <span className="bar-label">{d.label}</span>
              </div>
            ))}
          </div>
          <div className="divider" style={{ margin: '14px 0' }} />
          <div className="row gap-16 text-sm text-3" style={{ flexWrap: 'wrap' }}>
            <span>7 天合计 {stats.days.reduce((s, d) => s + d.value, 0)} 件</span>
            <span>日均 {(stats.days.reduce((s, d) => s + d.value, 0) / 7).toFixed(1)} 件</span>
            <span>成交额 ¥{stats.gmv}</span>
          </div>
        </div>

        {/* 交易状态 */}
        <div className="panel">
          <h2 className="panel-title">交易状态分布</h2>
          {stats.tradeStats.map((t) => {
            const total = Math.max(1, stats.totalTrades)
            return (
              <div key={t.key} style={{ marginBottom: 14 }}>
                <div className="row-between text-sm" style={{ marginBottom: 5 }}>
                  <span className="text-2">{t.label}</span>
                  <span style={{ fontWeight: 700 }}>{t.count}</span>
                </div>
                <div style={{ height: 7, borderRadius: 4, background: 'var(--surface-3)', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${(t.count / total) * 100}%`,
                      background: t.key === 'completed' ? 'var(--primary)' : t.key === 'intent' ? '#60a5fa' : 'var(--border-strong)',
                      borderRadius: 4,
                      transition: 'width .4s ease',
                    }}
                  />
                </div>
              </div>
            )
          })}
          <div className="hint" style={{ marginTop: 4 }}>共 {stats.totalTrades} 笔交易记录</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 16, marginTop: 16, alignItems: 'start' }}>
        {/* 分类分布 */}
        <div className="panel">
          <h2 className="panel-title">分类商品分布</h2>
          {stats.catStats.map((c) => {
            const v = categoryVisual(c.name)
            return (
              <div key={c.name} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 11 }}>
                <span style={{ fontSize: 16, width: 22 }}>{c.emoji}</span>
                <span className="text-sm text-2" style={{ width: 74, flexShrink: 0 }}>{c.name}</span>
                <div style={{ flex: 1, height: 8, borderRadius: 4, background: 'var(--surface-3)', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${(c.count / maxCat) * 100}%`, background: v.accent, borderRadius: 4 }} />
                </div>
                <span className="text-sm mono" style={{ width: 26, textAlign: 'right' }}>{c.count}</span>
              </div>
            )
          })}
        </div>

        {/* 热门商品 */}
        <div className="panel">
          <h2 className="panel-title">浏览量 TOP 5</h2>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>商品</th>
                  <th style={{ textAlign: 'right' }}>浏览</th>
                  <th style={{ textAlign: 'right' }}>收藏</th>
                  <th style={{ textAlign: 'right' }}>状态</th>
                </tr>
              </thead>
              <tbody>
                {stats.topItems.map((i) => {
                  const st = ITEM_STATUS[i.status]
                  return (
                    <tr key={i.id}>
                      <td>
                        <Link to={`/item/${i.id}`} className="ellipsis" style={{ display: 'block', maxWidth: 220, fontWeight: 550 }}>
                          {i.title}
                        </Link>
                      </td>
                      <td style={{ textAlign: 'right' }} className="mono">{i.views}</td>
                      <td style={{ textAlign: 'right' }} className="mono">{i.favorite_count}</td>
                      <td style={{ textAlign: 'right' }}>
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <h2 className="panel-title">平台健康度</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 14 }}>
          {[
            { label: '商品审核积压', value: stats.pending, unit: '件', ok: stats.pending <= 5, hint: '待审核商品数量' },
            { label: '待受理举报', value: stats.pendingReports, unit: '条', ok: stats.pendingReports <= 2, hint: '24 小时内应响应' },
            { label: '违规驳回占比', value: `${Math.round((stats.rejected / (stats.totalItems || 1)) * 100)}%`, unit: '', ok: true, hint: '越低说明发布质量越好' },
            { label: '成交转化', value: `${Math.round((stats.completed / (stats.totalItems || 1)) * 100)}%`, unit: '', ok: true, hint: '成交量 / 商品总量' },
          ].map((k) => (
            <div key={k.label} style={{ padding: 14, border: '1px solid var(--border)', borderRadius: 12 }}>
              <div className="row-between">
                <span className="text-sm text-2">{k.label}</span>
                <Badge tone={k.ok ? 'green' : 'yellow'}>{k.ok ? '正常' : '关注'}</Badge>
              </div>
              <div style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>
                {k.value}
                <span style={{ fontSize: 12, fontWeight: 500, marginLeft: 3, color: 'var(--text-3)' }}>{k.unit}</span>
              </div>
              <div className="hint">{k.hint}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
