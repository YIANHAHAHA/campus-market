import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useApp, useCurrentUser } from '../store/AppContext'
import { Icon } from '../components/ui'
import { COLLEGES } from '../data/mock'
import { validateCampusEmail, validateStudentNo } from '../lib/utils'

export default function Auth({ mode = 'login' }) {
  const { actions, toast } = useApp()
  const currentUser = useCurrentUser()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from

  const [account, setAccount] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')

  const [reg, setReg] = useState({
    student_no: '',
    real_name: '',
    nickname: '',
    email: '',
    college: '',
    grade: '2023 级',
    password: '',
    confirm: '',
  })
  const [regErr, setRegErr] = useState({})

  useEffect(() => {
    setErr('')
    setPassword('')
  }, [mode])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [mode])

  const goAfterLogin = (user) => {
    navigate(from || '/', { replace: true })
  }

  const submitLogin = async (e) => {
    e.preventDefault()
    setErr('')
    const acc = account.trim()
    if (!acc) return setErr('请输入学号或校园邮箱')
    if (!password) return setErr('请输入密码')
    if (password.length < 6) return setErr('密码至少 6 位')

    const lower = acc.toLowerCase()
    const res = await actions.login({
      account: lower.includes('@') ? lower : acc,
      password,
    })
    if (!res.ok) {
      setErr(res.message)
      return false
    }
    toast(`欢迎回来，${res.data.nickname}`, 'success')
    goAfterLogin(res.data)
    return true
  }

  const quickFill = () => {
    setAccount('20221101')
    setPassword('123456')
    setErr('')
  }

  const submitRegister = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!validateStudentNo(reg.student_no)) errs.student_no = '学号为 8 位数字'
    if (!reg.real_name.trim()) errs.real_name = '请填写真实姓名（仅管理员可见）'
    if (!reg.nickname.trim()) errs.nickname = '请设置昵称'
    else if (reg.nickname.length > 12) errs.nickname = '昵称不超过 12 个字'
    if (!validateCampusEmail(reg.email)) errs.email = '请填写 @campus.edu.cn 校园邮箱'
    if (!reg.college) errs.college = '请选择所属学院'
    if (reg.password.length < 6) errs.password = '密码至少 6 位'
    if (reg.password !== reg.confirm) errs.confirm = '两次输入的密码不一致'

    setRegErr(errs)
    if (Object.keys(errs).length) return false

    const res = await actions.register({
      student_no: reg.student_no,
      real_name: reg.real_name.trim(),
      nickname: reg.nickname.trim(),
      email: reg.email.trim().toLowerCase(),
      password: reg.password,
      college: reg.college,
      grade: reg.grade,
      trade_place: '图书馆前',
    })
    if (!res.ok) {
      setRegErr(res.fields || { student_no: res.message })
      return false
    }
    toast('注册成功，校内身份已核验', 'success')
    navigate('/', { replace: true })
    return true
  }

  /* ================= 登录 ================= */
  if (mode === 'login') {
    return (
      <div className="auth-page">
        <div style={{ width: '100%', maxWidth: 420 }}>
          <Link to="/" className="logo" style={{ justifyContent: 'center', marginBottom: 20 }}>
            <span className="logo-mark">♻</span>
            <span>
              <span className="logo-text">校园集市</span>
              <span className="logo-sub">Campus Market</span>
            </span>
          </Link>

          <div className="auth-card">
            <div className="auth-head">
              <h1>登录校内账号</h1>
              <p>仅限本校认证学生使用，管理员请走管理端入口</p>
            </div>

            {currentUser && (
              <div className="notice warn" style={{ marginBottom: 16, alignItems: 'center' }}>
                <Icon name="user" size={15} style={{ flexShrink: 0 }} />
                <span style={{ flex: 1 }}>
                  当前已登录为 <b>{currentUser.nickname}</b>（{currentUser.student_no}），可直接返回继续浏览，或先退出再切换账号。
                </span>
                <button
                  className="btn btn-ghost btn-sm"
                  type="button"
                  onClick={() => {
                    actions.logout()
                    toast('已退出登录', 'success')
                  }}
                >
                  退出
                </button>
              </div>
            )}

            <form onSubmit={submitLogin}>
              <div className="field">
                <label className="label">学号 / 校园邮箱</label>
                <input
                  className={`input ${err ? 'error' : ''}`}
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                  placeholder="20221101 或 name@campus.edu.cn"
                  autoComplete="username"
                />
              </div>

              <div className="field">
                <div className="row-between">
                  <label className="label">密码</label>
                  <span className="text-sm text-3">忘记密码请联系管理员</span>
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
                登录
              </button>
            </form>

            <div className="auth-switch">
              还没有账号？<Link to="/register">用学号注册</Link>
            </div>

            <div className="divider" style={{ margin: '18px 0 14px' }} />
            <div className="text-sm text-3" style={{ marginBottom: 8 }}>演示账号（点击填入）：</div>
            <div className="row gap-8">
              <button type="button" className="chip sm" onClick={quickFill}>
                20221101
              </button>
            </div>
            <div className="hint" style={{ marginTop: 8 }}>点击后自动填入账号与密码，可直接登录。</div>
          </div>

          <div style={{ textAlign: 'center', marginTop: 16 }}>
            <Link to="/" className="text-sm text-3">← 返回首页浏览商品</Link>
            <span className="text-sm text-3" style={{ margin: '0 8px' }}>·</span>
            <Link to="/admin/login" className="text-sm" style={{ color: 'var(--primary-dark)', fontWeight: 600 }}>
              管理员入口
            </Link>
          </div>
        </div>
      </div>
    )
  }

  /* ================= 注册 ================= */
  return (
    <div className="auth-page">
      <div style={{ width: '100%', maxWidth: 520 }}>
        <Link to="/" className="logo" style={{ justifyContent: 'center', marginBottom: 20 }}>
          <span className="logo-mark">♻</span>
          <span>
            <span className="logo-text">校园集市</span>
            <span className="logo-sub">Campus Market</span>
          </span>
        </Link>

        <div className="auth-card wide">
          <div className="auth-head">
            <h1>注册校内账号</h1>
            <p>通过学号与校园邮箱完成校内身份核验，校外人员无法注册</p>
          </div>

          <form onSubmit={submitRegister}>
            <div className="row gap-16" style={{ alignItems: 'flex-start' }}>
              <div className="field" style={{ flex: 1 }}>
                <label className="label">学号 <span className="req">*</span></label>
                <input
                  className={`input ${regErr.student_no ? 'error' : ''}`}
                  value={reg.student_no}
                  maxLength={8}
                  onChange={(e) => setReg({ ...reg, student_no: e.target.value.replace(/\D/g, '') })}
                  placeholder="8 位数字"
                />
                {regErr.student_no && <span className="err-msg">{regErr.student_no}</span>}
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label className="label">真实姓名 <span className="req">*</span></label>
                <input
                  className={`input ${regErr.real_name ? 'error' : ''}`}
                  value={reg.real_name}
                  onChange={(e) => setReg({ ...reg, real_name: e.target.value })}
                  placeholder="仅管理员可见"
                />
                {regErr.real_name && <span className="err-msg">{regErr.real_name}</span>}
              </div>
            </div>

            <div className="row gap-16" style={{ alignItems: 'flex-start' }}>
              <div className="field" style={{ flex: 1 }}>
                <label className="label">昵称 <span className="req">*</span></label>
                <input
                  className={`input ${regErr.nickname ? 'error' : ''}`}
                  value={reg.nickname}
                  maxLength={12}
                  onChange={(e) => setReg({ ...reg, nickname: e.target.value })}
                  placeholder="展示给其他同学"
                />
                {regErr.nickname && <span className="err-msg">{regErr.nickname}</span>}
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label className="label">年级</label>
                <select className="select" value={reg.grade} onChange={(e) => setReg({ ...reg, grade: e.target.value })}>
                  {['2021 级', '2022 级', '2023 级', '2024 级', '2025 级', '2026 级'].map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label className="label">校园邮箱 <span className="req">*</span></label>
              <input
                className={`input ${regErr.email ? 'error' : ''}`}
                value={reg.email}
                onChange={(e) => setReg({ ...reg, email: e.target.value })}
                placeholder="name@campus.edu.cn"
              />
              {regErr.email ? (
                <span className="err-msg">{regErr.email}</span>
              ) : (
                <span className="hint">用于接收审核结果与交易通知</span>
              )}
            </div>

            <div className="field">
              <label className="label">所属学院 <span className="req">*</span></label>
              <select
                className={`select ${regErr.college ? 'error' : ''}`}
                value={reg.college}
                onChange={(e) => setReg({ ...reg, college: e.target.value })}
              >
                <option value="">请选择所属学院</option>
                {COLLEGES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              {regErr.college ? (
                <span className="err-msg">{regErr.college}</span>
              ) : (
                <span className="hint">按学校现行二级学院设置，用于校内身份核验</span>
              )}
            </div>

            <div className="row gap-16" style={{ alignItems: 'flex-start' }}>
              <div className="field" style={{ flex: 1 }}>
                <label className="label">设置密码 <span className="req">*</span></label>
                <input
                  className={`input ${regErr.password ? 'error' : ''}`}
                  type="password"
                  value={reg.password}
                  onChange={(e) => setReg({ ...reg, password: e.target.value })}
                  placeholder="至少 6 位"
                  autoComplete="new-password"
                />
                {regErr.password && <span className="err-msg">{regErr.password}</span>}
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label className="label">确认密码 <span className="req">*</span></label>
                <input
                  className={`input ${regErr.confirm ? 'error' : ''}`}
                  type="password"
                  value={reg.confirm}
                  onChange={(e) => setReg({ ...reg, confirm: e.target.value })}
                  placeholder="再次输入"
                  autoComplete="new-password"
                />
                {regErr.confirm && <span className="err-msg">{regErr.confirm}</span>}
              </div>
            </div>

            <div className="verify-box" style={{ marginBottom: 16 }}>
              <Icon name="shield" size={15} style={{ marginTop: 2, flexShrink: 0 }} />
              <span>
                提交后系统会校验学号与校园邮箱的匹配关系。一个学号仅能绑定一个账号，
                请勿代他人注册。注册成功即写入数据库并完成校内身份核验。
              </span>
            </div>

            <button type="submit" className="btn btn-primary btn-lg btn-block">
              注册并完成身份核验
            </button>
          </form>

          <div className="auth-switch">
            已经有账号了？<Link to="/login">直接登录</Link>
          </div>
        </div>

        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <Link to="/" className="text-sm text-3">← 返回首页</Link>
        </div>
      </div>
    </div>
  )
}
