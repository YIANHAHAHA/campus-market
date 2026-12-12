import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useApp, useCurrentUser, useDerived } from '../store/AppContext'
import { Avatar, Icon } from './ui'
import { SAFETY_TIPS } from '../data/mock'

export default function Layout({ children }) {
  const { actions } = useApp()
  const user = useCurrentUser()
  // 管理员没有闲置/收藏/交易这些学生业务，前台入口统一隐藏
  const isAdmin = user?.role === 'admin'
  const { unreadCount } = useDerived()
  const [keyword, setKeyword] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const navigate = useNavigate()
  const location = useLocation()

  // 切换路由时收起用户菜单
  useEffect(() => setMenuOpen(false), [location.pathname])

  useEffect(() => {
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const submitSearch = (e) => {
    e.preventDefault()
    const q = keyword.trim()
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search')
  }

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="logo">
            <span className="logo-mark">♻</span>
            <span>
              <span className="logo-text">校园集市</span>
              <span className="logo-sub">Campus Market</span>
            </span>
          </Link>

          <form className="header-search" onSubmit={submitSearch}>
            <span className="s-icon">
              <Icon name="search" size={17} />
            </span>
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜索教材、数码、生活用品…"
              aria-label="搜索商品"
            />
            <button type="submit" className="s-btn">
              搜索
            </button>
          </form>

          <nav className="nav-links">
            <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              首页
            </NavLink>
            <NavLink to="/search" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              逛一逛
            </NavLink>
            {!isAdmin && (
              <NavLink
                to="/my/items"
                className={({ isActive }) => `nav-link hide-md ${isActive ? 'active' : ''}`}
              >
                我的闲置
              </NavLink>
            )}

            <div className="header-msg">
              <Link to="/messages" className="icon-btn" aria-label="消息">
                <Icon name="message" size={19} />
                {unreadCount > 0 && <span className="badge-count">{unreadCount}</span>}
              </Link>
            </div>

            <Link to={user?.role === 'admin' ? '/admin/review' : '/publish'} className="btn btn-primary hide-md" style={{ height: 36, padding: '0 14px' }}>
              <Icon name={user?.role === 'admin' ? 'shield' : 'plus'} size={15} />
              {user?.role === 'admin' ? '管理后台' : '发布闲置'}
            </Link>

            {user ? (
              <div style={{ position: 'relative' }} ref={menuRef}>
                <button className="user-menu-btn" onClick={() => setMenuOpen((v) => !v)}>
                  <Avatar user={user} />
                  <span className="user-name" style={{ fontSize: 13, fontWeight: 600 }}>
                    {user.nickname}
                  </span>
                  <Icon name="chevronDown" size={14} className="user-caret" />
                </button>

                {menuOpen && (
                  <div className="dropdown">
                    <div style={{ padding: '8px 10px 10px' }}>
                      <div style={{ fontSize: 13, fontWeight: 700 }}>{user.real_name}</div>
                      <div className="text-sm text-3">
                        {user.student_no} · {user.college}
                      </div>
                    </div>
                    <div className="dropdown-sep" />
                    <Link to="/me" className="dropdown-item">
                      <Icon name="user" size={15} /> 个人中心
                    </Link>
                    {!isAdmin && (
                      <>
                        <Link to="/my/items" className="dropdown-item">
                          <Icon name="box" size={15} /> 我的闲置
                        </Link>
                        <Link to="/my/favorites" className="dropdown-item">
                          <Icon name="heart" size={15} /> 我的收藏
                        </Link>
                        <Link to="/my/trades" className="dropdown-item">
                          <Icon name="tag" size={15} /> 交易与评价
                        </Link>
                      </>
                    )}
                    {user.role === 'admin' && (
                      <>
                        <div className="dropdown-sep" />
                        <Link to="/admin/review" className="dropdown-item">
                          <Icon name="shield" size={15} /> 管理后台
                        </Link>
                      </>
                    )}
                    <div className="dropdown-sep" />
                    <button
                      className="dropdown-item"
                      style={{ color: 'var(--danger)' }}
                      onClick={() => {
                        const toAdmin = user.role === 'admin'
                        actions.logout()
                        navigate(toAdmin ? '/admin/login' : '/login')
                      }}
                    >
                      <Icon name="logout" size={15} /> 退出登录
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/login" className="btn btn-ghost btn-sm">
                登录 / 注册
              </Link>
            )}
          </nav>
        </div>
      </header>

      {children}

      {/* 移动端底部导航 */}
      <nav className="mobile-tabbar">
        <NavLink to="/" end className={({ isActive }) => `mt-item ${isActive ? 'active' : ''}`}>
          <Icon name="grid" size={19} />
          首页
        </NavLink>
        <NavLink to="/search" className={({ isActive }) => `mt-item ${isActive ? 'active' : ''}`}>
          <Icon name="search" size={19} />
          逛逛
        </NavLink>
        <Link to={user?.role === 'admin' ? '/admin/review' : '/publish'} className="mt-pub" aria-label="发布闲置">
          <span>
            <Icon name={user?.role === 'admin' ? 'shield' : 'plus'} size={22} />
          </span>
        </Link>
        <NavLink to="/messages" className={({ isActive }) => `mt-item ${isActive ? 'active' : ''}`}>
          <Icon name="message" size={19} />
          消息
          {unreadCount > 0 && <span className="mt-dot">{unreadCount}</span>}
        </NavLink>
        <NavLink to="/me" className={({ isActive }) => `mt-item ${isActive ? 'active' : ''}`}>
          <Icon name="user" size={19} />
          我的
        </NavLink>
      </nav>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-inner">
            <div className="footer-col" style={{ maxWidth: 300 }}>
              <div className="logo" style={{ marginBottom: 10 }}>
                <span className="logo-mark" style={{ width: 30, height: 30, fontSize: 15 }}>
                  ♻
                </span>
                <span className="logo-text" style={{ fontSize: 15 }}>
                  校园集市
                </span>
              </div>
              <p style={{ lineHeight: 1.75 }}>
                校内认证学生专属的闲置流转平台。让毕业季的书和台灯，去到下一个宿舍。
              </p>
            </div>

            <div className="footer-col">
              <h5>交易须知</h5>
              {SAFETY_TIPS.slice(0, 3).map((t) => (
                <p key={t} style={{ maxWidth: 320 }}>
                  {t}
                </p>
              ))}
            </div>

            <div className="footer-col">
              <h5>快速入口</h5>
              <Link to="/search">全部商品</Link>
              {!isAdmin && (
                <>
                  <Link to="/publish">发布闲置</Link>
                  <Link to="/my/trades">交易与评价</Link>
                </>
              )}
              <Link to="/me">个人中心</Link>
              <Link to="/admin/login">管理员入口</Link>
            </div>

            <div className="footer-col">
              <h5>平台说明</h5>
              <p>平台仅提供信息撮合</p>
              <p>不介入资金流转与物流</p>
              <p>违规内容可发起举报</p>
            </div>
          </div>

          <div className="footer-note">
            <span>© 2026 校园集市 · 校内二手交易平台（课程设计演示项目）</span>
            <span>免责声明：线下交易风险由交易双方自行承担，请当面验货后再付款。</span>
          </div>
        </div>
      </footer>
    </>
  )
}
