import { useEffect, useState } from 'react'
import { useApp } from '../store/AppContext'
import { categoryVisual, ITEM_STATUS } from '../lib/utils'

/* ================= 图标（内联 SVG，避免额外依赖） ================= */
const PATHS = {
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  message: <><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.6 9.6 0 0 1-3.3-.6L3 21l1.7-5.2A8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5Z" /></>,
  heart: <><path d="M20.8 5.6a5.1 5.1 0 0 0-7.2 0L12 7.2l-1.6-1.6a5.1 5.1 0 1 0-7.2 7.2L12 21l8.8-8.2a5.1 5.1 0 0 0 0-7.2Z" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6.5 8-6.5S20 17 20 21" /></>,
  chevronDown: <><path d="m6 9 6 6 6-6" /></>,
  chevronRight: <><path d="m9 6 6 6-6 6" /></>,
  chevronLeft: <><path d="m15 6-6 6 6 6" /></>,
  x: <><path d="M18 6 6 18M6 6l12 12" /></>,
  check: <><path d="m20 6-11 11-5-5" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  shield: <><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3Z" /><path d="m9 12 2 2 4-4" /></>,
  eye: <><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z" /><circle cx="12" cy="12" r="2.6" /></>,
  star: <><path d="m12 3 2.8 5.9 6.2.8-4.5 4.4 1.1 6.3-5.6-3.1-5.6 3.1 1.1-6.3L3 9.7l6.2-.8L12 3Z" /></>,
  edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z" /></>,
  trash: <><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></>,
  chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  flag: <><path d="M4 21V4M4 4h11l-1.5 4L15 12H4" /></>,
  tag: <><path d="M20.6 12.6 11 3H4v7l9.6 9.6a2 2 0 0 0 2.8 0l4.2-4.2a2 2 0 0 0 0-2.8Z" /><circle cx="7.5" cy="7.5" r="1.2" /></>,
  box: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4 7.5 8 4.5 8-4.5M12 12v9" /></>,
  alert: <><path d="M12 3 2.5 20h19L12 3Z" /><path d="M12 9v5M12 17.5v.5" /></>,
  filter: <><path d="M3 5h18l-7 8v6l-4 2v-8L3 5Z" /></>,
  send: <><path d="m21 3-9.5 18-2-7.5L2 11 21 3Z" /><path d="m21 3-11 11" /></>,
  location: <><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z" /><circle cx="12" cy="10" r="2.5" /></>,
  refresh: <><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" /><path d="M3 21v-5h5" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.5" /></>,
  arrowUp: <><path d="M12 19V5M6 11l6-6 6 6" /></>,
  arrowDown: <><path d="M12 5v14M6 13l6 6 6-6" /></>,
}

export function Icon({ name, size = 16, stroke = 1.8, className = '', style }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      {PATHS[name] || null}
    </svg>
  )
}

/* ================= 头像 ================= */
export function Avatar({ user, size = 'md', className = '' }) {
  const cls = size === 'lg' ? 'avatar lg' : size === 'sm' ? 'avatar sm' : 'avatar'
  return (
    <span className={`${cls} ${className}`} title={user?.nickname}>
      {user?.avatar_text || user?.nickname?.slice(0, 1) || '?'}
    </span>
  )
}

/* ================= 商品封面 ================= */
export function Cover({ item, statusOverlay = true, className = '', emojiSize, image }) {
  const v = categoryVisual(item.category)
  const st = ITEM_STATUS[item.status]
  const dimmed = ['sold', 'off_shelf', 'rejected'].includes(item.status)
  const firstImage = image || item.image_urls?.[0]
  // 图片加载失败（文件缺失 / 路径错误）时退回品类占位，避免出现浏览器破图标
  // 记录失败的具体地址，切换图片后自动重试
  const [failedSrc, setFailedSrc] = useState(null)
  const showImage = firstImage && failedSrc !== firstImage
  return (
    <div className={`cover ${className}`} style={v.style}>
      {showImage ? (
        <img
          src={firstImage}
          alt={item.title}
          loading="lazy"
          onError={() => setFailedSrc(firstImage)}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      ) : (
        <>
          <div className="cover-pattern" />
          <span className="cover-emoji" style={emojiSize ? { fontSize: emojiSize } : undefined}>
            {v.emoji}
          </span>
        </>
      )}
      {statusOverlay && st && (dimmed || item.status === 'reserved') && (
        <div className="cover-status">{st.label}</div>
      )}
    </div>
  )
}

/* ================= 徽章 ================= */
export function Badge({ tone = 'gray', children, className = '' }) {
  return <span className={`badge ${tone} ${className}`}>{children}</span>
}

/* ================= 星评 ================= */
export function Stars({ value = 5, onChange, size = 14 }) {
  return (
    <span className="stars" style={{ fontSize: size, cursor: onChange ? 'pointer' : 'default' }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          onClick={() => onChange && onChange(n)}
          style={{ opacity: n <= value ? 1 : 0.28 }}
          role={onChange ? 'button' : undefined}
        >
          ★
        </span>
      ))}
    </span>
  )
}

/* ================= 空状态 ================= */
export function Empty({ icon = '📭', title = '这里还什么都没有', desc, action }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <div className="empty-title">{title}</div>
      {desc && <div style={{ fontSize: 12.5, maxWidth: 320 }}>{desc}</div>}
      {action}
    </div>
  )
}

/* ================= 弹窗 ================= */
export function Modal({ open, title, onClose, children, footer, wide = false }) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="modal-mask" onClick={onClose}>
      <div className={`modal ${wide ? 'wide' : ''}`} onClick={(e) => e.stopPropagation()} role="dialog">
        <div className="modal-head">
          <span>{title}</span>
          <button className="icon-btn" onClick={onClose} aria-label="关闭">
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

/* ================= 分页 ================= */
export function Pagination({ page, total, pageSize = 12, onChange }) {
  const pages = Math.ceil(total / pageSize)
  if (pages <= 1) return null
  const list = []
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) list.push(i)
    else if (list[list.length - 1] !== '...') list.push('...')
  }
  return (
    <div className="pagination">
      <button className="page-btn" disabled={page === 1} onClick={() => onChange(page - 1)}>
        <Icon name="chevronLeft" size={15} />
      </button>
      {list.map((p, i) =>
        p === '...' ? (
          <span key={`e${i}`} className="text-3" style={{ padding: '0 2px' }}>…</span>
        ) : (
          <button key={p} className={`page-btn ${p === page ? 'active' : ''}`} onClick={() => onChange(p)}>
            {p}
          </button>
        ),
      )}
      <button className="page-btn" disabled={page === pages} onClick={() => onChange(page + 1)}>
        <Icon name="chevronRight" size={15} />
      </button>
    </div>
  )
}

/* ================= 全局提示 ================= */
export function Toasts() {
  const { toasts } = useApp()
  if (!toasts.length) return null
  return (
    <div className="toast-wrap">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type}`}>
          <Icon name={t.type === 'error' ? 'alert' : 'check'} size={15} />
          {t.message}
        </div>
      ))}
    </div>
  )
}
