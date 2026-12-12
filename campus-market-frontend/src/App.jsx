import { Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import Layout from './components/Layout'
import { Icon, Toasts } from './components/ui'
import { useApp, useCurrentUser } from './store/AppContext'

import Home from './pages/Home'
import Search from './pages/Search'
import ItemDetail from './pages/ItemDetail'
import Publish from './pages/Publish'
import MyItems from './pages/MyItems'
import Favorites from './pages/Favorites'
import Messages from './pages/Messages'
import Trades from './pages/Trades'
import Profile from './pages/Profile'
import Auth from './pages/Auth'
import AdminLogin from './pages/AdminLogin'
import NotFound from './pages/NotFound'

import AdminLayout from './pages/admin/AdminLayout'
import AdminReview from './pages/admin/AdminReview'
import AdminReports from './pages/admin/AdminReports'
import AdminCategories from './pages/admin/AdminCategories'
import AdminStats from './pages/admin/AdminStats'
import AdminSecurity from './pages/admin/AdminSecurity'

function SiteLayout() {
  return (
    <Layout>
      <Outlet />
    </Layout>
  )
}

/** 需要登录：记录来源路径，登录后回跳 */
function RequireAuth({ children }) {
  const user = useCurrentUser()
  const location = useLocation()
  if (!user) return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />
  return children
}

/** 无管理权限时的独立提示页（不套用前台布局） */
function AdminDenied({ user }) {
  const { actions } = useApp()
  const navigate = useNavigate()
  return (
    <div className="admin-denied">
      <div className="admin-denied-card">
        <span className="admin-denied-icon">
          <Icon name="shield" size={30} />
        </span>
        <h1>无访问权限</h1>
        <p>
          管理后台仅对平台管理员开放。当前登录的是学生账号「{user.nickname}」，
          请退出后使用管理员账号登录。
        </p>
        <div className="admin-denied-actions">
          <button
            className="btn btn-primary"
            onClick={() => {
              actions.logout()
              navigate('/admin/login', { replace: true })
            }}
          >
            退出并前往管理员登录
          </button>
          <Link to="/" className="btn btn-ghost">
            返回前台
          </Link>
        </div>
      </div>
    </div>
  )
}

/** 需要管理员角色 */
function RequireAdmin({ children }) {
  const user = useCurrentUser()
  const location = useLocation()
  if (!user) {
    return (
      <Navigate
        to="/admin/login"
        state={{ from: location.pathname + location.search }}
        replace
      />
    )
  }
  if (user.role !== 'admin') return <AdminDenied user={user} />
  return children
}

/** 学生专属页面：管理员没有这些业务，直接送回管理后台 */
function RequireStudent({ children }) {
  const user = useCurrentUser()
  if (user?.role === 'admin') return <Navigate to="/admin/review" replace />
  return children
}

export default function App() {
  const { state } = useApp()

  // 首屏正在从后端拉数据：先给一个轻量加载态，避免 RequireAuth 误判为未登录
  if (!state.ready) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: 12,
          color: 'var(--text-3)',
        }}
      >
        <div className="logo-mark" style={{ fontSize: 30 }}>♻</div>
        <div className="text-sm">{state.bootError ? state.bootError : '正在加载校园集市…'}</div>
      </div>
    )
  }

  return (
    <>
      <Toasts />
      <Routes>
        {/* 管理端登录：独立页面，不套用前台导航与页脚 */}
        <Route path="/admin/login" element={<AdminLogin />} />

        {/* 管理端：独立布局 */}
        <Route
          path="/admin"
          element={
            <RequireAdmin>
              <AdminLayout />
            </RequireAdmin>
          }
        >
          <Route index element={<Navigate to="/admin/review" replace />} />
          <Route path="review" element={<AdminReview />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="stats" element={<AdminStats />} />
          <Route path="security" element={<AdminSecurity />} />
        </Route>

        {/* 学生端 */}
        <Route element={<SiteLayout />}>
          <Route index element={<Home />} />
          <Route path="search" element={<Search />} />
          <Route path="item/:id" element={<ItemDetail />} />
          <Route
            path="publish"
            element={
              <RequireAuth>
                <RequireStudent>
                  <Publish />
                </RequireStudent>
              </RequireAuth>
            }
          />
          <Route
            path="my/items"
            element={
              <RequireAuth>
                <RequireStudent>
                  <MyItems />
                </RequireStudent>
              </RequireAuth>
            }
          />
          <Route
            path="my/favorites"
            element={
              <RequireAuth>
                <RequireStudent>
                  <Favorites />
                </RequireStudent>
              </RequireAuth>
            }
          />
          <Route
            path="messages"
            element={
              <RequireAuth>
                <Messages />
              </RequireAuth>
            }
          />
          <Route
            path="my/trades"
            element={
              <RequireAuth>
                <RequireStudent>
                  <Trades />
                </RequireStudent>
              </RequireAuth>
            }
          />
          <Route
            path="me"
            element={
              <RequireAuth>
                <Profile />
              </RequireAuth>
            }
          />
          <Route path="login" element={<Auth mode="login" />} />
          <Route path="register" element={<Auth mode="register" />} />

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  )
}
