import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useApp, useCurrentUser } from '../store/AppContext'
import { Badge, Cover, Icon } from '../components/ui'
import PlaceSelect from '../components/PlaceSelect'
import { CONDITIONS, SAFETY_TIPS } from '../data/mock'
import { compressImage } from '../lib/image'

const EMPTY = {
  title: '',
  category: '',
  price: '',
  original_price: '',
  condition: '几乎全新',
  trade_place: '',
  description: '',
  image_urls: [],
}

export default function Publish() {
  const { state, actions, toast } = useApp()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const editId = params.get('id')
  const fileRef = useRef(null)

  const editing = editId ? state.items.find((i) => String(i.id) === editId) : null
  // 新发布默认带出个人资料里的常驻交易地点，减少重复选择
  const [form, setForm] = useState(() => ({ ...EMPTY, trade_place: user?.trade_place || '' }))
  const [errors, setErrors] = useState({})
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    if (editing) {
      setForm({
        title: editing.title,
        category: editing.category,
        price: String(editing.price),
        original_price: editing.original_price ? String(editing.original_price) : '',
        condition: editing.condition,
        trade_place: editing.trade_place,
        description: editing.description,
        image_urls: editing.image_urls || [],
      })
    }
  }, [editing?.id])

  useEffect(() => {
    if (editId && !editing) {
      toast('商品不存在或已被删除', 'error')
      navigate('/my/items')
    }
    if (editing && editing.seller_id !== user?.id) {
      toast('只能编辑自己发布的商品', 'error')
      navigate('/my/items')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId])

  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }))
    setErrors((e) => {
      const next = { ...e }
      Object.keys(patch).forEach((k) => delete next[k])
      return next
    })
  }

  const validate = () => {
    const e = {}
    const t = form.title.trim()
    if (!t) e.title = '请填写商品标题'
    else if (t.length < 5) e.title = '标题至少 5 个字，写清楚型号和成色更好卖'
    else if (t.length > 40) e.title = '标题不超过 40 个字'

    if (!form.category) e.category = '请选择商品分类'

    const price = Number(form.price)
    if (!form.price) e.price = '请填写价格'
    else if (Number.isNaN(price) || price <= 0) e.price = '价格必须大于 0'
    else if (price > 50000) e.price = '价格过高，请确认是否填错'

    if (form.original_price) {
      const op = Number(form.original_price)
      if (Number.isNaN(op) || op <= 0) e.original_price = '原价需为有效数字'
      else if (op < price) e.original_price = '原价应不低于售价'
    }

    if (!form.trade_place) e.trade_place = '请选择或填写交易地点'

    const d = form.description.trim()
    if (!d) e.description = '请填写商品描述'
    else if (d.length < 10) e.description = '描述至少 10 个字，说明使用情况和瑕疵'
    else if (d.length > 800) e.description = '描述不超过 800 个字'

    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (!files.length) return
    if (form.image_urls.length + files.length > 5) {
      toast('最多上传 5 张图片', 'error')
      return
    }
    setUploading(true)
    try {
      const urls = []
      for (const f of files) {
        // eslint-disable-next-line no-await-in-loop
        urls.push(await compressImage(f))
      }
      set({ image_urls: [...form.image_urls, ...urls] })
      toast(`已添加 ${urls.length} 张图片`, 'success')
    } catch (err) {
      toast(err.message || '图片上传失败，请重试', 'error')
    } finally {
      setUploading(false)
    }
  }

  const submit = async (status) => {
    if (!validate()) {
      toast('请检查标红的表单项', 'error')
      return
    }
    const payload = {
      title: form.title.trim(),
      category: form.category,
      price: Number(form.price),
      original_price: form.original_price ? Number(form.original_price) : null,
      condition: form.condition,
      trade_place: form.trade_place,
      description: form.description.trim(),
      image_urls: form.image_urls,
    }

    const res = editing
      ? await actions.updateItem(editing.id, payload)
      : await actions.createItem({ ...payload, draft: status === 'draft' })

    if (!res.ok) {
      toast(res.message, 'error')
      return
    }
    toast(status === 'draft' ? '草稿已保存' : editing ? '修改已提交，等待重新审核' : '已提交审核，通过后将公开展示', 'success')
    setTimeout(() => navigate('/my/items'), 500)
  }

  const preview = useMemo(
    () => ({
      id: editing?.id || 0,
      title: form.title || '给你的闲置起一个清晰的标题',
      price: Number(form.price) || 0,
      original_price: Number(form.original_price) || 0,
      category: form.category || '其他杂货',
      condition: form.condition,
      status: 'on_sale',
      trade_place: form.trade_place || '待选择',
      image_urls: form.image_urls,
      seller_id: user?.id,
    }),
    [form, editing, user],
  )

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <h1 className="page-title">{editing ? '编辑商品' : '发布闲置'}</h1>
          <p className="page-desc">
            {editing
              ? '修改已上架的商品后，会重新进入审核队列，审核期间暂不对外展示。'
              : '填写真实信息并上传实拍图，审核通过后即可在校内展示。'}
          </p>
        </div>
        <div className="row gap-8 text-sm text-3">
          <Icon name="shield" size={14} />
          仅本校认证学生可发布
        </div>
      </div>

      <div className="publish-layout">
        {/* ---------- 表单 ---------- */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="panel">
            <h2 className="panel-title">基本信息</h2>

            <div className="field">
              <label className="label">
                商品标题 <span className="req">*</span>
              </label>
              <input
                className={`input ${errors.title ? 'error' : ''}`}
                value={form.title}
                onChange={(e) => set({ title: e.target.value })}
                placeholder="例如：iPad Air 4 64G 深空灰 带笔和键盘"
                maxLength={40}
              />
              <div className="row-between">
                {errors.title ? <span className="err-msg">{errors.title}</span> : <span className="hint">写清品牌、型号、容量或尺码，更容易被搜到</span>}
                <span className="hint">{form.title.length}/40</span>
              </div>
            </div>

            <div className="field">
              <label className="label">
                商品分类 <span className="req">*</span>
              </label>
              <div className="chip-group">
                {state.categories.filter((c) => c.enabled).map((c) => (
                  <button
                    key={c.id}
                    className={`chip ${form.category === c.name ? 'active' : ''}`}
                    onClick={() => set({ category: c.name })}
                  >
                    {c.emoji} {c.name}
                  </button>
                ))}
              </div>
              {errors.category && <span className="err-msg">{errors.category}</span>}
            </div>

            <div className="row gap-16" style={{ alignItems: 'flex-start' }}>
              <div className="field" style={{ flex: 1 }}>
                <label className="label">
                  售价（元） <span className="req">*</span>
                </label>
                <input
                  className={`input ${errors.price ? 'error' : ''}`}
                  inputMode="decimal"
                  value={form.price}
                  onChange={(e) => set({ price: e.target.value.replace(/[^\d.]/g, '') })}
                  placeholder="0.00"
                />
                {errors.price && <span className="err-msg">{errors.price}</span>}
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label className="label">原价（元，选填）</label>
                <input
                  className={`input ${errors.original_price ? 'error' : ''}`}
                  inputMode="decimal"
                  value={form.original_price}
                  onChange={(e) => set({ original_price: e.target.value.replace(/[^\d.]/g, '') })}
                  placeholder="填写后显示折扣"
                />
                {errors.original_price && <span className="err-msg">{errors.original_price}</span>}
              </div>
            </div>

            <div className="row gap-16" style={{ alignItems: 'flex-start' }}>
              <div className="field" style={{ flex: 1 }}>
                <label className="label">
                  成色 <span className="req">*</span>
                </label>
                <select className="select" value={form.condition} onChange={(e) => set({ condition: e.target.value })}>
                  {CONDITIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label className="label">
                  交易地点 <span className="req">*</span>
                </label>
                <PlaceSelect
                  value={form.trade_place}
                  onChange={(v) => set({ trade_place: v })}
                  error={!!errors.trade_place}
                />
                {errors.trade_place ? (
                  <span className="err-msg">{errors.trade_place}</span>
                ) : (
                  <span className="hint">可选校内预设地点，也可自定义填写</span>
                )}
              </div>
            </div>
          </div>

          <div className="panel">
            <h2 className="panel-title">商品图片</h2>
            <div className="upload-grid">
              {form.image_urls.map((url, i) => (
                <div className={`upload-slot ${i === 0 ? 'main' : ''}`} key={url.slice(-24) + i}>
                  <img src={url} alt={`图片 ${i + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 10 }} />
                  <button
                    className="del"
                    onClick={() => set({ image_urls: form.image_urls.filter((_, idx) => idx !== i) })}
                    aria-label="删除图片"
                  >
                    ×
                  </button>
                </div>
              ))}
              {form.image_urls.length < 5 && (
                <button className="upload-slot add" onClick={() => fileRef.current?.click()} disabled={uploading}>
                  <Icon name={uploading ? 'refresh' : 'plus'} size={20} />
                  <span>{uploading ? '处理中' : '添加图片'}</span>
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={handleFiles} />
            <div className="hint" style={{ marginTop: 10 }}>
              最多 5 张，第一张作为封面。建议上传实物照片，避免使用网图；
              演示环境中图片会被压缩后保存在本地浏览器，不写入服务器。
            </div>
          </div>

          <div className="panel">
            <h2 className="panel-title">商品描述</h2>
            <div className="field" style={{ marginBottom: 0 }}>
              <textarea
                className={`textarea ${errors.description ? 'error' : ''}`}
                style={{ minHeight: 150 }}
                value={form.description}
                onChange={(e) => set({ description: e.target.value })}
                placeholder={'建议写清楚：\n· 购买时间与使用情况\n· 有无划痕、配件是否齐全\n· 为什么出、可否小刀\n· 方便交易的时间段'}
                maxLength={800}
              />
              <div className="row-between">
                {errors.description ? <span className="err-msg">{errors.description}</span> : <span className="hint">真实描述能减少沟通成本，也能避免交易纠纷</span>}
                <span className="hint">{form.description.length}/800</span>
              </div>
            </div>
          </div>

          <div className="row gap-10" style={{ justifyContent: 'flex-end' }}>
            <button className="btn btn-ghost" onClick={() => submit('draft')}>存为草稿</button>
            <button className="btn btn-primary btn-lg" onClick={() => submit('pending')}>
              <Icon name="send" size={16} />
              {editing ? '保存并重新提交审核' : '提交审核'}
            </button>
          </div>
        </div>

        {/* ---------- 预览 ---------- */}
        <aside className="preview-card">
          <div className="panel" style={{ padding: 16 }}>
            <div className="row-between" style={{ marginBottom: 12 }}>
              <span style={{ fontWeight: 700, fontSize: 13.5 }}>发布效果预览</span>
              <Badge tone="gray">列表卡片</Badge>
            </div>
            <div className="item-card">
              <Cover item={preview} statusOverlay={false} />
              <div className="item-card-body">
                <div className="item-title">{preview.title}</div>
                <div className="item-price-row">
                  <span className="item-price">{preview.price || 0}</span>
                  {preview.original_price > preview.price && (
                    <span className="item-orig">¥{preview.original_price}</span>
                  )}
                </div>
                <div className="item-foot">
                  <span className="seller">
                    <Icon name="location" size={11} /> {preview.trade_place}
                  </span>
                  <span>{preview.condition}</span>
                </div>
              </div>
            </div>

            <div className="divider" style={{ margin: '16px 0' }} />

            <div className="text-sm" style={{ fontWeight: 700, marginBottom: 8 }}>发布规范</div>
            <ul className="safety-list" style={{ fontSize: 12 }}>
              <li><Icon name="check" size={13} style={{ color: 'var(--primary)', marginTop: 3, flexShrink: 0 }} />禁止发布违禁品、代写代考、广告等违规内容</li>
              <li><Icon name="check" size={13} style={{ color: 'var(--primary)', marginTop: 3, flexShrink: 0 }} />同一物品请勿重复发布，避免占用展示位</li>
              <li><Icon name="check" size={13} style={{ color: 'var(--primary)', marginTop: 3, flexShrink: 0 }} />交易完成后请及时将商品标记为已售出</li>
            </ul>

            <div className="notice warn" style={{ marginTop: 14, fontSize: 12 }}>
              <Icon name="alert" size={14} style={{ marginTop: 2, flexShrink: 0 }} />
              平台不介入资金流转，请勿在商品描述中留微信、QQ 等站外联系方式。
            </div>

            <div className="divider" style={{ margin: '16px 0' }} />
            <div className="text-sm text-3" style={{ lineHeight: 1.7 }}>
              发布即表示你承诺对商品信息的真实性负责。虚假信息可能被驳回，严重者将限制账号发布权限。
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
