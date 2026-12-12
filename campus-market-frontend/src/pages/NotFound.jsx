import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="container page">
      <div className="card" style={{ padding: '70px 24px', textAlign: 'center', maxWidth: 520, margin: '30px auto' }}>
        <div style={{ fontSize: 44, marginBottom: 10 }}>🧭</div>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>页面走丢了</h1>
        <p className="text-2" style={{ marginTop: 8 }}>
          你访问的地址不存在，或者商品已经被下架删除。
        </p>
        <div className="row gap-10" style={{ justifyContent: 'center', marginTop: 22 }}>
          <Link to="/" className="btn btn-primary">回到首页</Link>
          <Link to="/search" className="btn btn-ghost">去逛逛</Link>
        </div>
      </div>
    </div>
  )
}
