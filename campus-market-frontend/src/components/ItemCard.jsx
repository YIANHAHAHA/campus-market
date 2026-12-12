import { Link } from 'react-router-dom'
import { Cover, Icon } from './ui'
import { formatTime } from '../lib/utils'

export default function ItemCard({ item, seller, showStatus = false }) {
  return (
    <Link to={`/item/${item.id}`} className="item-card">
      <Cover item={item} statusOverlay={showStatus} />
      <div className="item-card-body">
        <div className="item-title">{item.title}</div>
        <div className="item-price-row">
          <span className="item-price">{item.price}</span>
          {item.original_price > item.price && (
            <span className="item-orig">¥{item.original_price}</span>
          )}
        </div>
        <div className="item-foot">
          <span className="seller ellipsis">
            <span
              className="avatar sm"
              style={{ width: 18, height: 18, fontSize: 9.5, flexShrink: 0 }}
            >
              {seller?.avatar_text || '?'}
            </span>
            <span className="ellipsis">{seller?.nickname || '已注销用户'}</span>
          </span>
          <span className="row gap-4" style={{ flexShrink: 0 }}>
            <Icon name="location" size={11} />
            {item.trade_place}
          </span>
        </div>
      </div>
    </Link>
  )
}
