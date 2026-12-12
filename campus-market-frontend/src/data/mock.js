/**
 * 前端静态字典（不参与任何业务数据）
 *
 * 业务数据（用户、商品、收藏、会话、交易、评价、举报）全部来自 FastAPI 后端
 * `/api/v1`，见 src/api/。本文件只保留不随数据库变化的常量：
 * 分类视觉、成色、校内交易地点、学院清单、举报原因、评价标签、安全须知。
 *
 * 原始演示数据已迁移到后端 scripts/mock_dump.json，由 scripts/seed.py 灌入 MySQL。
 */

export const CATEGORY_META = {
  数码电子: { emoji: '💻', from: '#dbeafe', to: '#bfdbfe', accent: '#2563eb' },
  书籍教材: { emoji: '📚', from: '#fef3c7', to: '#fde68a', accent: '#d97706' },
  生活用品: { emoji: '🛏️', from: '#e0f2fe', to: '#bae6fd', accent: '#0284c7' },
  运动户外: { emoji: '🏀', from: '#dcfce7', to: '#bbf7d0', accent: '#16a34a' },
  服饰鞋包: { emoji: '👕', from: '#fae8ff', to: '#f5d0fe', accent: '#c026d3' },
  美妆个护: { emoji: '🧴', from: '#ffe4e6', to: '#fecdd3', accent: '#e11d48' },
  乐器文娱: { emoji: '🎸', from: '#ede9fe', to: '#ddd6fe', accent: '#7c3aed' },
  其他杂货: { emoji: '📦', from: '#e7e5e4', to: '#d6d3d1', accent: '#57534e' },
}

/** 分类视觉的兜底由 utils 处理：未命中的分类回落到「其他杂货」 */

export const CONDITIONS = ['全新', '几乎全新', '轻微使用痕迹', '明显使用痕迹']

export const PLACES = ['图书馆前', '一食堂前', '二食堂前', '1号楼前', '2号楼前', '5号楼前', '菜鸟驿站前']

// 学院按学校现行二级学院设置，注册与资料页共用同一份清单
export const COLLEGES = [
  '人工智能学院',
  '教师教育学院',
  '马克思主义学院',
  '食品工程学院',
  '文法学院',
  '体育学院',
  '音乐与舞蹈学院',
  '智能建造学院',
  '地理与旅游学院',
]

export const REPORT_REASONS = ['违规内容', '虚假交易', '描述不实', '辱骂骚扰', '疑似诈骗', '其他']

export const REVIEW_TAGS = ['描述相符', '沟通顺畅', '准时', '态度友好', '价格合理']

/** 平台公告 / 使用须知 */
export const SAFETY_TIPS = [
  '仅与本校认证同学交易，线下当面验货后再付款。',
  '平台只做信息撮合，不介入资金流转，请勿提前转账。',
  '约定在图书馆、食堂等公共场所交易，避免单独进入宿舍。',
  '发现违规商品或可疑行为，可在详情页发起举报。',
]
