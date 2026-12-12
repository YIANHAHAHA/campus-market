import { useState } from 'react'
import { useApp } from '../../store/AppContext'
import { Badge, Empty, Icon, Modal } from '../../components/ui'
import { categoryVisual } from '../../lib/utils'

const EMOJIS = ['💻', '📚', '🛏️', '🏀', '👕', '🧴', '🎸', '📦', '🎧', '🚲', '🪑', '🎨', '🧸', '🍳']

export default function AdminCategories() {
  const { state, actions, toast } = useApp()
  const [editing, setEditing] = useState(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ name: '', emoji: '🏷️' })
  const [confirm, setConfirm] = useState(null)

  // 分类接口已带 item_count，直接取，避免前端再按商品列表数
  const itemCount = (name) => state.categories.find((c) => c.name === name)?.item_count || 0
  const onSaleCount = (name) => state.categories.find((c) => c.name === name)?.on_sale_count ?? '—'
  const totalItems = state.categories.reduce((n, c) => n + (c.item_count || 0), 0)

  const openCreate = () => {
    setForm({ name: '', emoji: '🏷️' })
    setCreating(true)
  }

  const openEdit = (c) => {
    setForm({ name: c.name, emoji: c.emoji })
    setEditing(c)
    return true
  }

  const save = async () => {
    const name = form.name.trim()
    if (!name) {
      toast('请填写分类名称', 'error')
      return false
    }
    if (name.length > 8) {
      toast('分类名称不超过 8 个字', 'error')
      return false
    }
    const dup = state.categories.some((c) => c.name === name && c.id !== editing?.id)
    if (dup) {
      toast('已存在同名分类', 'error')
      return false
    }

    const res = editing
      ? await actions.updateCategory(editing.id, { name, emoji: form.emoji })
      : await actions.addCategory({ name, emoji: form.emoji })
    if (!res.ok) {
      toast(res.message, 'error')
      return false
    }
    setEditing(null)
    setCreating(false)
    toast(editing ? '分类已更新' : '分类已添加', 'success')
    return true
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">分类维护</h1>
          <p className="page-desc">维护商品分类字典。停用分类后，前台不再展示该分类入口，已发布商品不受影响。</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <Icon name="plus" size={15} /> 新增分类
        </button>
      </div>

      <div className="stat-grid" style={{ marginBottom: 16, gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
        <div className="stat-card">
          <div className="stat-label">分类总数</div>
          <div className="stat-value">{state.categories.length}</div>
          <div className="stat-sub">启用 {state.categories.filter((c) => c.enabled).length} 个</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">商品总量</div>
          <div className="stat-value">{totalItems}</div>
          <div className="stat-sub">含各状态商品</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">在售商品</div>
          <div className="stat-value">{state.stats?.overview?.items?.by_status?.on_sale ?? '—'}</div>
          <div className="stat-sub">公开展示中</div>
        </div>
      </div>

      <div className="panel" style={{ padding: '6px 18px 10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 4px', borderBottom: '1px solid var(--border)', fontSize: 12, color: 'var(--text-3)', fontWeight: 700 }}>
          <span style={{ width: 40 }}>图标</span>
          <span style={{ flex: 1 }}>分类名称</span>
          <span style={{ width: 80, textAlign: 'right' }}>商品数</span>
          <span style={{ width: 80, textAlign: 'right' }}>在售</span>
          <span style={{ width: 90, textAlign: 'center' }}>状态</span>
          <span style={{ width: 140, textAlign: 'right' }}>操作</span>
        </div>

        {state.categories.length === 0 ? (
          <Empty icon="🏷️" title="还没有分类" action={<button className="btn btn-primary" onClick={openCreate}>新增分类</button>} />
        ) : (
          state.categories
            .slice()
            .sort((a, b) => a.sort - b.sort)
            .map((c) => {
              const v = categoryVisual(c.name)
              return (
                <div className="cat-row" key={c.id}>
                  <span
                    style={{ width: 40, height: 40, borderRadius: 11, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, ...v.softStyle }}
                  >
                    {c.emoji}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 650 }}>{c.name}</div>
                    <div className="text-sm text-3">排序 {c.sort} · 分类标识 {c.id}</div>
                  </div>
                  <span style={{ width: 80, textAlign: 'right' }} className="mono">{itemCount(c.name)}</span>
                  <span style={{ width: 80, textAlign: 'right' }} className="mono text-2">{onSaleCount(c.name)}</span>
                  <span style={{ width: 90, textAlign: 'center' }}>
                    <Badge tone={c.enabled ? 'green' : 'gray'}>{c.enabled ? '启用中' : '已停用'}</Badge>
                  </span>
                  <div style={{ width: 140, display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => openEdit(c)}>编辑</button>
                    <button
                      className="btn btn-sm"
                      style={{ background: c.enabled ? 'var(--surface-3)' : 'var(--primary-soft)', color: c.enabled ? 'var(--text-2)' : 'var(--primary-dark)' }}
                      onClick={() =>
                        setConfirm({
                          title: c.enabled ? '停用该分类？' : '启用该分类？',
                          desc: c.enabled
                            ? `停用后「${c.name}」不再出现在发布页与筛选条件中，已有 ${itemCount(c.name)} 件商品仍可正常访问。`
                            : `启用后「${c.name}」重新出现在前台分类入口与筛选项中。`,
                          onOk: () => {
                            actions
                              .updateCategory(c.id, { enabled: !c.enabled })
                              .then((r) => {
                                if (!r.ok) toast(r.message, 'error')
                              })
                            setConfirm(null)
                            toast(c.enabled ? '分类已停用' : '分类已启用', 'success')
                          },
                        })
                      }
                    >
                      {c.enabled ? '停用' : '启用'}
                    </button>
                  </div>
                </div>
              )
            })
        )}
      </div>

      <div className="notice" style={{ marginTop: 16 }}>
        <Icon name="info" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
        分类名称会作为商品的分类字段保存。修改名称时，该分类下所有商品会同步更新，不会产生脏数据。
        演示版本不支持删除分类，避免历史商品失去归属。
      </div>

      {/* 新增 / 编辑弹窗 */}
      <Modal
        open={creating || !!editing}
        title={editing ? '编辑分类' : '新增分类'}
        onClose={() => {
          setCreating(false)
          setEditing(null)
        }}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => { setCreating(false); setEditing(null) }}>
              取消
            </button>
            <button className="btn btn-primary" onClick={save}>保存</button>
          </>
        }
      >
        <div className="field">
          <label className="label">分类名称 <span className="req">*</span></label>
          <input
            className="input"
            value={form.name}
            maxLength={8}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="例如：数码电子"
          />
          <div className="hint">不超过 8 个字，建议使用通用名词</div>
        </div>

        <div className="field">
          <label className="label">分类图标</label>
          <div className="row gap-6" style={{ flexWrap: 'wrap' }}>
            {EMOJIS.map((e) => (
              <button
                key={e}
                className={`chip ${form.emoji === e ? 'active' : ''}`}
                style={{ width: 38, height: 38, padding: 0, fontSize: 19, justifyContent: 'center' }}
                onClick={() => setForm({ ...form, emoji: e })}
              >
                {e}
              </button>
            ))}
          </div>
        </div>

        <div className="notice">
          <Icon name="info" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
          分类图标与配色由前端按名称自动匹配，未匹配的分类使用「其他杂货」样式。
        </div>
      </Modal>

      <Modal
        open={!!confirm}
        title={confirm?.title}
        onClose={() => setConfirm(null)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setConfirm(null)}>取消</button>
            <button className="btn btn-primary" onClick={confirm?.onOk}>确认</button>
          </>
        }
      >
        <p className="text-2" style={{ lineHeight: 1.8, paddingBottom: 8 }}>{confirm?.desc}</p>
      </Modal>
    </>
  )
}
