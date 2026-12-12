import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useApp, useCurrentUser, useDerived } from '../../store/AppContext'
import { Avatar, Icon } from '../../components/ui'

const NAV = [
  { to: '/admin/review', label: '商品审核', icon: 'shield', countKey: 'pendingReviewCount' },
  { to: '/admin/reports', label: '举报工单', icon: 'flag', countKey: 'pendingReportCount' },
  { to: '/admin/categories', label: '分类维护', icon: 'tag' },
  { to: '/admin/stats', label: '运营统计', icon: 'chart' },
  { to: '/admin/security', label: '账号与安全', icon: 'user' },
]

export default function AdminLayout() {
  const { pendingReviewCount, pendingReportCount } = useDerived()
  const { actions } = useApp()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const counts = { pendingReviewCount, pendingReportCount }

  return (
    <div className="admin-app">
      <header className="admin-top">
        <Link to="/admin/review" className="admin-top-brand">
          <span className="admin-top-mark">♻</span>
          <span className="admin-top-name">
            校园集市
            <span>管理后台</span>
          </span>
        </Link>

        <div className="admin-top-right">
          <Link to="/" className="admin-top-link">
            返回前台
          </Link>
          <span className="admin-top-user">
            <Avatar user={user} size="sm" />
            <span>{user?.nickname}</span>
          </span>
          <button
            type="button"
            className="admin-top-logout"
            onClick={() => {
              actions.logout()
              navigate('/admin/login')
            }}
          >
            <Icon name="logout" size={15} />
            退出
          </button>
        </div>
      </header>

      <div className="admin-body">
        <aside className="admin-side">
          <div className="admin-side-title">管理菜单</div>
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <Icon name={n.icon} size={16} />
              {n.label}
              {n.countKey && counts[n.countKey] > 0 && <span className="count">{counts[n.countKey]}</span>}
            </NavLink>
          ))}
          <div className="divider" style={{ margin: '10px 8px' }} />
          <Link to="/" className="admin-nav-item">
            <Icon name="grid" size={16} />
            返回前台
          </Link>
        </aside>

        <main className="admin-main">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
