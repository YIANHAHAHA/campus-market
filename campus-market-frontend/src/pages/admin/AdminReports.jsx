import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../../store/AppContext'
import { Avatar, Badge, Empty, Icon, Modal } from '../../components/ui'
import { formatTime, REPORT_STATUS } from '../../lib/utils'

export default function AdminReports() {
  const { state, actions, toast } = useApp()
  const [tab, setTab] = useState('pending')
  const [handling, setHandling] = useState(null)
  const [result, setResult] = useState('')
  const [action, setAction] = useState('none')

  const grouped = useMemo(() => {
    const g = { pending: [], processing: [], done: [], rejected: [] }
    state.reports.forEach((r) => g[r.status]?.push(r))
    return g
  }, [state.reports])

  const list = (grouped[tab] || []).sort((a, b) => b.created_at - a.created_at)
  const openHandle = (r) => {
    setHandling(r)
    setResult(r.result || '')
    setAction('none')
    return true
  }

  const submit = async () => {
    if (!handling) return false
    if (!result.trim()) {
      toast('请填写处理结论', 'error')
      return false
    }

    const res = await actions.updateReport(handling.id, { status: 'done', result: result.trim() })
    if (!res.ok) {
      toast(res.message, 'error')
      return false
    }

    // 联动处置：下架商品
    if (action === 'off_shelf' && handling.target_type === 'item') {
      const down = await actions.setItemStatus(handling.target_id, 'off_shelf')
      if (!down.ok) toast(`工单已处置，但商品下架失败：${down.message}`, 'error')
    }
    if (action === 'limit_user' && handling.target_type === 'user') {
      toast('工单已处置；账号限制请在用户管理中操作', 'default')
    }

    setHandling(null)
    toast('工单已处置，处理结果将通知举报人', 'success')
    return true
  }

  const accept = async (r) => {
    const res = await actions.updateReport(r.id, { status: 'processing' })
    toast(res.ok ? '已受理，工单进入处理中' : res.message, res.ok ? 'success' : 'error')
  }

  const counts = {
    pending: grouped.pending.length,
    processing: grouped.processing.length,
    done: grouped.done.length,
    rejected: grouped.rejected.length,
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">举报工单</h1>
          <p className="page-desc">受理用户举报，核查后处置违规商品或账号，并向举报人反馈结论。</p>
        </div>
        <div className="row gap-8">
          <Badge tone={counts.pending ? 'red' : 'green'}>
            {counts.pending ? `${counts.pending} 条待受理` : '无待受理工单'}
          </Badge>
        </div>
      </div>

      <div className="stat-grid" style={{ marginBottom: 16 }}>
        <div className="stat-card">
          <div className="stat-label">待受理</div>
          <div className="stat-value" style={{ color: counts.pending ? 'var(--danger)' : undefined }}>{counts.pending}</div>
          <div className="stat-sub">建议 24 小时内响应</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">处理中</div>
          <div className="stat-value">{counts.processing}</div>
          <div className="stat-sub">已受理，核查中</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">已完成</div>
          <div className="stat-value">{counts.done}</div>
          <div className="stat-sub">已反馈举报人</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">不予受理</div>
          <div className="stat-value">{counts.rejected}</div>
          <div className="stat-sub">证据不足或重复举报</div>
        </div>
      </div>

      <div className="panel" style={{ padding: 0 }}>
        <div className="tabs" style={{ padding: '0 14px' }}>
          {[
            { key: 'pending', label: '待受理' },
            { key: 'processing', label: '处理中' },
            { key: 'done', label: '已完成' },
            { key: 'rejected', label: '不予受理' },
          ].map((t) => (
            <button key={t.key} className={`tab ${tab === t.key ? 'active' : ''}`} onClick={() => setTab(t.key)}>
              {t.label} <span className="num">{counts[t.key]}</span>
            </button>
          ))}
        </div>

        <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {list.length === 0 ? (
            <Empty icon="🛡️" title="该分类下没有工单" desc="举报工单会按状态归类到这里。" />
          ) : (
            list.map((r) => {
              const reporter = state.users.find((u) => u.id === r.reporter_id)
              const item =
                r.target_type === 'item'
                  ? state.items.find((i) => i.id === r.target_id) || { title: r.target_title }
                  : null
              const targetUser =
                r.target_type === 'user'
                  ? state.users.find((u) => u.id === r.target_id) || { nickname: r.target_title }
                  : null
              const st = REPORT_STATUS[r.status]
              return (
                <div className="row-card" key={r.id} style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 10 }}>
                  <div className="row-between" style={{ width: '100%', gap: 12, flexWrap: 'wrap' }}>
                    <div className="row gap-8">
                      <span className="mono text-sm text-3">#{r.id}</span>
                      <Badge tone={st.tone}>{st.label}</Badge>
                      <Badge tone="gray">{r.target_type === 'item' ? '商品举报' : '用户举报'}</Badge>
                      <span className="text-sm text-3">{formatTime(r.created_at)}</span>
                    </div>
                    <div className="row gap-6">
                      <Avatar user={reporter} size="sm" />
                      <span className="text-sm text-3">举报人 {reporter?.nickname}</span>
                    </div>
                  </div>

                  <div style={{ width: '100%' }}>
                    <div className="row gap-8" style={{ marginBottom: 4 }}>
                      <span style={{ fontWeight: 650 }}>举报对象：</span>
                      {item ? (
                        <Link to={`/item/${item.id}`} style={{ color: 'var(--primary-dark)', fontWeight: 600 }}>
                          {item.title}
                        </Link>
                      ) : targetUser ? (
                        <Link to={`/me?user=${targetUser.id}`} style={{ color: 'var(--primary-dark)', fontWeight: 600 }}>
                          {targetUser.nickname}（{targetUser.student_no}）
                        </Link>
                      ) : (
                        <span className="text-3">对象已删除</span>
                      )}
                    </div>
                    <div className="text-sm" style={{ marginBottom: 4 }}>
                      <span className="text-3">举报原因：</span>
                      <Badge tone="orange">{r.reason}</Badge>
                    </div>
                    <p className="text-sm text-2" style={{ lineHeight: 1.7 }}>{r.detail}</p>
                  </div>

                  {r.status === 'done' && r.result && (
                    <div className="notice" style={{ width: '100%', padding: '8px 10px' }}>
                      <Icon name="check" size={13} style={{ marginTop: 2, flexShrink: 0 }} />
                      处理结果：{r.result}
                    </div>
                  )}

                  {(r.status === 'pending' || r.status === 'processing') && (
                    <div className="row gap-8" style={{ width: '100%', justifyContent: 'flex-end' }}>
                      {r.status === 'pending' && (
                        <button className="btn btn-ghost btn-sm" onClick={() => accept(r)}>
                          受理
                        </button>
                      )}
                      <button className="btn btn-primary btn-sm" onClick={() => openHandle(r)}>
                        处置并反馈
                      </button>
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
        处置须留痕：处理结论会同步给举报人与被举报人。同一对象被多次举报时，应优先核查历史工单，避免重复处置。
      </div>

      <Modal
        open={!!handling}
        title="处置举报工单"
        wide
        onClose={() => setHandling(null)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setHandling(null)}>取消</button>
            <button className="btn btn-primary" onClick={submit}>提交处置结果</button>
          </>
        }
      >
        {handling && (
          <>
            <div className="notice" style={{ marginBottom: 14 }}>
              <Icon name="info" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
              举报对象：{handling.target_type === 'item' ? '商品' : '用户'} #{handling.target_id} ·
              原因：{handling.reason}
            </div>

            <div className="field">
              <label className="label">处置动作</label>
              <div className="chip-group">
                {[
                  { key: 'none', label: '仅警告，不处置' },
                  { key: 'off_shelf', label: '下架违规商品' },
                  { key: 'limit_user', label: '限制账号权限' },
                ].map((a) => (
                  <button
                    key={a.key}
                    className={`chip ${action === a.key ? 'active' : ''}`}
                    onClick={() => setAction(a.key)}
                    disabled={a.key === 'off_shelf' && handling.target_type !== 'item'}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label className="label">处理结论 <span className="req">*</span></label>
              <textarea
                className="textarea"
                value={result}
                onChange={(e) => setResult(e.target.value)}
                placeholder="例如：经核查商品描述与实物不符，已下架处理，并提醒卖家规范发布。"
                maxLength={200}
              />
              <div className="row-between">
                <span className="hint">结论对双方可见，请客观描述</span>
                <span className="hint">{result.length}/200</span>
              </div>
            </div>
          </>
        )}
      </Modal>
    </>
  )
}
