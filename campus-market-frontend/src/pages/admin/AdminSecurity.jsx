import { useCurrentUser } from '../../store/AppContext'
import { Badge, Icon } from '../../components/ui'
import ChangePasswordCard from '../../components/ChangePasswordCard'

/**
 * 管理端「账号与安全」：查看当前管理员身份，修改后台登录密码。
 * 后端接口与学生端共用 POST /api/v1/auth/password（令牌有效即可，不限角色）。
 */
export default function AdminSecurity() {
  const me = useCurrentUser()

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">账号与安全</h1>
          <p className="page-desc">
            查看当前管理员身份并修改后台登录密码。修改后令牌仍然有效，下次登录需使用新密码。
          </p>
        </div>
      </div>

      <div className="panel" style={{ marginBottom: 14 }}>
        <h2 className="panel-title">当前账号</h2>

        <div className="row-between" style={{ padding: '14px 0', borderBottom: '1px solid var(--border)' }}>
          <div>
            <div style={{ fontWeight: 600 }}>管理员账号</div>
            <div className="text-sm text-3">{me?.student_no}</div>
          </div>
          <Badge tone="green">
            <Icon name="shield" size={12} /> 平台管理员
          </Badge>
        </div>

        <div className="row-between" style={{ padding: '14px 0', borderBottom: '1px solid var(--border)' }}>
          <div>
            <div style={{ fontWeight: 600 }}>显示名称</div>
            <div className="text-sm text-3">{me?.nickname}</div>
          </div>
          <span className="text-sm text-3">后台导航栏展示</span>
        </div>

        <div className="row-between" style={{ padding: '14px 0' }}>
          <div>
            <div style={{ fontWeight: 600 }}>登录态有效期</div>
            <div className="text-sm text-3">管理员令牌签发后 2 小时失效，需重新登录</div>
          </div>
          <span className="text-sm text-3">ADMIN_TOKEN_EXPIRE_MINUTES=120</span>
        </div>
      </div>

      <div className="panel">
        <h2 className="panel-title">修改登录密码</h2>
        <p className="text-sm text-3" style={{ marginTop: -4 }}>
          需先验证当前密码。新密码 6–64 位，不能与当前密码相同。
        </p>
        <div style={{ maxWidth: 440 }}>
          <ChangePasswordCard />
        </div>
      </div>
    </>
  )
}
