import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../../store/AppContext'
import { Badge, Cover, Empty, Icon, Modal } from '../../components/ui'
import { formatTime, ITEM_STATUS } from '../../lib/utils'

const REJECT_PRESETS = [
  '图片与描述不匹配，请补充实物照片',
  '疑似广告或站外引流内容',
  '商品信息过于简略，无法判断实物情况',
  '价格明显异常，请核实后重新提交',
  '该品类属于平台禁止发布的违禁品',
]

export default function AdminReview() {
  const { state, actions, toast } = useApp()
  const [tab, setTab] = useState('pending')
  const [rejecting, setRejecting] = useState(null)
  const [reason, setReason] = useState(REJECT_PRESETS[0])

  const pending = useMemo(
    () => state.items.filter((i) => i.status === 'pending').sort((a, b) => a.created_at - b.created_at),
    [state.items],
  )
  const rejected = useMemo(
    () => state.items.filter((i) => i.status === 'rejected').sort((a, b) => b.updated_at - a.updated_at),
    [state.items],
  )
  const list = tab === 'pending' ? pending : rejected

  const approve = async (item) => {
    const res = await actions.reviewItem(item.id, 'approve')
    toast(res.ok ? `「${item.title}」已通过审核并上架` : res.message, res.ok ? 'success' : 'error')
  }

  const submitReject = async () => {
    if (!rejecting) return
    const res = await actions.reviewItem(rejecting.id, 'reject', reason)
    if (!res.ok) {
      toast(res.message, 'error')
      return
    }
    setRejecting(null)
    toast('已驳回，卖家可修改后重新提交', 'success')
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">商品审核</h1>
          <p className="page-desc">新发布与编辑后的商品需审核通过才对外展示。请在 2 小时内完成处置。</p>
        </div>
        <div className="row gap-8 text-sm text-3">
          <Icon name="clock" size={14} /> 审核时段 08:00 - 22:00
        </div>
      </div>

      <div className="stat-grid" style={{ marginBottom: 16, gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
        <div className="stat-card">
          <div className="stat-label">待审核</div>
          <div className="stat-value" style={{ color: pending.length ? 'var(--warning)' : undefined }}>{pending.length}</div>
          <div className="stat-sub">超过 2 小时未处置将标红提醒</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">已驳回</div>
          <div className="stat-value">{rejected.length}</div>
          <div className="stat-sub">卖家修改后可重新提交</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">在架商品</div>
          <div className="stat-value">{state.items.filter((i) => i.status === 'on_sale').length}</div>
          <div className="stat-sub">当前公开展示中</div>
        </div>
      </div>

      <div className="panel" style={{ padding: 0 }}>
        <div className="tabs" style={{ padding: '0 14px' }}>
          <button className={`tab ${tab === 'pending' ? 'active' : ''}`} onClick={() => setTab('pending')}>
            待审核 <span className="num">{pending.length}</span>
          </button>
          <button className={`tab ${tab === 'rejected' ? 'active' : ''}`} onClick={() => setTab('rejected')}>
            已驳回 <span className="num">{rejected.length}</span>
          </button>
        </div>

        <div style={{ padding: 16 }}>
          {list.length === 0 ? (
            <Empty icon="✅" title={tab === 'pending' ? '审核队列已清空' : '暂无驳回记录'} desc="所有提交都已处置，辛苦了。" />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(268px, 1fr))', gap: 14 }}>
              {list.map((item) => {
                const seller = state.users.find((u) => u.id === item.seller_id)
                const st = ITEM_STATUS[item.status]
                const waiting = Date.now() - item.created_at
                return (
                  <div className="review-card" key={item.id}>
                    <div style={{ position: 'relative' }}>
                      <Cover item={item} statusOverlay={false} className="review-cover" emojiSize={44} />
                      <span className="badge" style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(255,255,255,.92)' }}>
                        {item.category}
                      </span>
                    </div>
                    <div className="review-body">
                      <Link to={`/item/${item.id}`} className="row-title clamp-2" style={{ height: 40 }}>
                        {item.title}
                      </Link>
                      <div className="row-between">
                        <span className="price" style={{ fontSize: 17 }}>{item.price}</span>
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </div>
                      <div className="text-sm text-3">
                        {seller?.nickname} · {seller?.college}
                      </div>
                      <div className="text-sm text-3">
                        <Icon name="clock" size={11} style={{ marginRight: 3 }} />
                        提交于 {formatTime(item.created_at)}
                        {tab === 'pending' && waiting > 2 * 3600 * 1000 && (
                          <span style={{ color: 'var(--danger)', marginLeft: 6 }}>已超时</span>
                        )}
                      </div>
                      <p className="text-sm text-2 clamp-2" style={{ height: 38, lineHeight: '19px' }}>
                        {item.description}
                      </p>

                      {tab === 'rejected' ? (
                        <div className="notice danger" style={{ padding: '7px 9px', fontSize: 11.5, marginTop: 4 }}>
                          <Icon name="alert" size={13} style={{ marginTop: 2, flexShrink: 0 }} />
                          {item.reject_reason || '无驳回原因'}
                        </div>
                      ) : (
                        <div className="review-actions">
                          <button className="btn btn-ghost btn-sm" onClick={() => setRejecting(item)}>
                            驳回
                          </button>
                          <button className="btn btn-primary btn-sm" onClick={() => approve(item)}>
                            <Icon name="check" size={14} /> 通过
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <div className="notice" style={{ marginTop: 16 }}>
        <Icon name="info" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
        审核要点：图片是否为实物、描述是否包含违禁信息、价格是否异常、是否重复发布。
        通过后商品立即上架；驳回须填写具体原因，卖家在前台「我的闲置」可见。
      </div>

      <Modal
        open={!!rejecting}
        title="驳回商品"
        onClose={() => setRejecting(null)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setRejecting(null)}>取消</button>
            <button className="btn btn-danger" onClick={submitReject}>确认驳回</button>
          </>
        }
      >
        <div className="field">
          <label className="label">驳回原因（卖家可见）</label>
          <div className="chip-group">
            {REJECT_PRESETS.map((r) => (
              <button key={r} className={`chip ${reason === r ? 'active' : ''}`} onClick={() => setReason(r)}>
                {r}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label className="label">补充说明</label>
          <textarea className="textarea" style={{ minHeight: 72 }} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={120} />
          <div className="hint">请指出具体问题，避免使用「不符合要求」等笼统表述。</div>
        </div>
        {rejecting && (
          <div className="notice warn">
            <Icon name="alert" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
            驳回后「{rejecting.title}」将退回卖家，卖家修改后可重新提交审核。
          </div>
        )}
      </Modal>
    </>
  )
}
