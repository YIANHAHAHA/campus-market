import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useApp, useCurrentUser } from '../store/AppContext'
import { Icon } from '../components/ui'

export default function AdminLogin() {
  const { actions, toast } = useApp()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from

  const [account, setAccount] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')

  // 已是管理员则直接进入后台
  useEffect(() => {
    if (user?.role === 'admin') {
      navigate(from || '/admin/review', { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const studentUser = user && user.role !== 'admin' ? user : null

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    const acc = account.trim()
    if (!acc) return setErr('请输入管理员账号')
    if (!password) return setErr('请输入密码')
    if (password.length < 6) return setErr('密码至少 6 位')

    const res = await actions.login({ account: acc, password, admin: true })
    if (!res.ok) {
      setErr(res.message)
      return false
    }
    toast('管理员登录成功', 'success')
    navigate(from || '/admin/review', { replace: true })
    return true
  }

  return (
    <div className="admin-login">
      <div className="admin-login-card">
        <aside className="admin-login-brand">
          <div className="admin-brand-logo">
            <span className="logo-mark">♻</span>
            <span>
              <b>校园集市</b>
              <i>CAMPUS MARKET</i>
            </span>
          </div>

          <div className="admin-brand-main">
            <span className="admin-kicker">管理后台</span>
            <h1>
              把好校园交易的
              <br />
              每一道关
            </h1>
            <p>商品审核、举报处置、分类维护与运营数据，都在这里完成。</p>
          </div>

          <ul className="admin-feature">
            <li>
              <Icon name="shield" size={16} /> 商品审核与违规驳回
            </li>
            <li>
              <Icon name="flag" size={16} /> 举报工单受理与处置
            </li>
            <li>
              <Icon name="chart" size={16} /> 发布、成交与治理数据
            </li>
          </ul>

          <div className="admin-brand-foot">XQ-HLD-002 · 校园二手交易平台</div>
        </aside>

        <section className="admin-login-form">
          <div className="admin-form-head">
            <span className="admin-badge">仅限管理员</span>
            <h2>管理员登录</h2>
            <p>学生账号请返回前台登录</p>
          </div>

          {studentUser && (
            <div className="notice" style={{ marginBottom: 16 }}>
              <Icon name="info" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
              <span style={{ flex: 1 }}>
                当前已登录学生账号「{studentUser.nickname}」，请先退出后再登录管理员账号。
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  actions.logout()
                  toast('已退出学生账号', 'success')
                }}
              >
                退出
              </button>
            </div>
          )}

          <form onSubmit={submit}>
            <div className="field">
              <label className="label">管理员账号</label>
              <input
                className={`input ${err ? 'error' : ''}`}
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                placeholder="ADMIN001"
                autoComplete="username"
              />
            </div>

            <div className="field">
              <div className="row-between">
                <label className="label">密码</label>
                <span className="text-sm text-3">忘记密码请联系系统管理员</span>
              </div>
              <input
                className={`input ${err ? 'error' : ''}`}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入密码"
                autoComplete="current-password"
              />
            </div>

            {err && (
              <div className="notice danger" style={{ marginBottom: 14 }}>
                <Icon name="alert" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
                {err}
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-lg btn-block">
              进入管理后台
            </button>
          </form>

          <div className="admin-demo">
            <span className="text-sm text-3">演示账号</span>
            <button
              type="button"
              className="chip sm"
              onClick={() => {
                setAccount('ADMIN001')
                setPassword('zxcv1234.')
                setErr('')
              }}
            >
              ADMIN001
            </button>
          </div>
          <div className="text-sm text-3" style={{ marginTop: 6 }}>点击后自动填入账号与密码，可直接登录。</div>

          <div className="admin-login-links">
            <Link to="/">← 返回前台</Link>
            <Link to="/login">学生登录入口</Link>
          </div>
        </section>
      </div>
    </div>
  )
}
