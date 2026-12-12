import { useState } from 'react'
import { useApp } from '../store/AppContext'
import { Icon } from './ui'

const EMPTY = { old: '', next: '', confirm: '' }

/**
 * 修改登录密码表单。
 * 学生端放在「个人中心 → 账号与安全」，管理端放在「后台 → 账号与安全」，共用同一套校验。
 *
 * props:
 *   onDone  —— 修改成功后的回调（一般是收起表单）
 *   dense   —— 用于窄容器时压缩下边距
 */
export default function ChangePasswordCard({ onDone, dense = false }) {
  const { actions, toast } = useApp()
  const [form, setForm] = useState(EMPTY)
  const [errs, setErrs] = useState({})
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)

  const bind = (k) => (e) => {
    const value = e.target.value
    setForm((f) => ({ ...f, [k]: value }))
    setErrs((s) => (s[k] ? { ...s, [k]: '' } : s))
  }

  // 与后端 ChangePasswordIn 一致：old 1–64、new 6–64、新旧不能相同
  const validate = () => {
    const next = {}
    if (!form.old) next.old = '请输入当前密码'
    else if (form.old.length > 64) next.old = '当前密码不超过 64 位'

    if (!form.next) next.next = '请输入新密码'
    else if (form.next.length < 6) next.next = '新密码至少 6 位'
    else if (form.next.length > 64) next.next = '新密码不超过 64 位'
    else if (form.next === form.old) next.next = '新密码不能与当前密码相同'

    if (!form.confirm) next.confirm = '请再次输入新密码'
    else if (form.confirm !== form.next) next.confirm = '两次输入的新密码不一致'

    return next
  }

  const submit = async (e) => {
    e.preventDefault()
    const found = validate()
    setErrs(found)
    if (Object.keys(found).length) return false

    setBusy(true)
    const res = await actions.changePassword({
      oldPassword: form.old,
      newPassword: form.next,
    })
    setBusy(false)

    if (!res.ok) {
      // 后端会返回「原密码不正确」「新密码不能与旧密码相同」等文案，落到对应输入框
      if (/原密码|旧密码/.test(res.message)) setErrs({ old: res.message })
      else if (/新密码/.test(res.message)) setErrs({ next: res.message })
      else toast(res.message, 'error')
      return false
    }

    setForm(EMPTY)
    setErrs({})
    setShow(false)
    toast('密码已修改，下次登录请使用新密码', 'success')
    onDone?.()
    return true
  }

  const fieldStyle = dense ? { marginBottom: 12 } : undefined

  return (
    <form onSubmit={submit} style={{ marginTop: 14 }}>
      <div className="field" style={fieldStyle}>
        <label className="label">当前密码</label>
        <input
          className={`input ${errs.old ? 'error' : ''}`}
          type={show ? 'text' : 'password'}
          value={form.old}
          onChange={bind('old')}
          placeholder="请输入当前登录密码"
          autoComplete="current-password"
        />
        {errs.old && <span className="err-msg">{errs.old}</span>}
      </div>

      <div className="field" style={fieldStyle}>
        <label className="label">新密码</label>
        <div className="pwd-wrap">
          <input
            className={`input ${errs.next ? 'error' : ''}`}
            type={show ? 'text' : 'password'}
            value={form.next}
            onChange={bind('next')}
            placeholder="6–64 位，建议字母与数字组合"
            autoComplete="new-password"
          />
          <button
            type="button"
            className="pwd-eye"
            onClick={() => setShow((v) => !v)}
            title={show ? '隐藏密码' : '显示密码'}
            aria-label={show ? '隐藏密码' : '显示密码'}
          >
            <Icon name="eye" size={16} />
          </button>
        </div>
        {errs.next && <span className="err-msg">{errs.next}</span>}
      </div>

      <div className="field" style={fieldStyle}>
        <label className="label">确认新密码</label>
        <input
          className={`input ${errs.confirm ? 'error' : ''}`}
          type={show ? 'text' : 'password'}
          value={form.confirm}
          onChange={bind('confirm')}
          placeholder="再次输入新密码"
          autoComplete="new-password"
        />
        {errs.confirm && <span className="err-msg">{errs.confirm}</span>}
      </div>

      <div className="row gap-10" style={{ justifyContent: 'flex-end' }}>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={busy}
          onClick={() => {
            setForm(EMPTY)
            setErrs({})
          }}
        >
          清空
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? '提交中…' : '确认修改'}
        </button>
      </div>

      <div className="hint">修改成功后当前登录状态保持不变，下次登录请使用新密码。</div>
    </form>
  )
}
