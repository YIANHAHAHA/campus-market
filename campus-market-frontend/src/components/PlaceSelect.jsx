import { useEffect, useRef, useState } from 'react'
import { PLACES } from '../data/mock'

const CUSTOM = '__custom__'

/**
 * 交易地点选择器：7 个校内预设地点 + 自定义地点。
 * 受控用法与原生 select 一致（value / onChange），发布页与个人资料页共用。
 */
export default function PlaceSelect({
  value = '',
  onChange,
  error = false,
  placeholder = '请选择校内地点',
  customPlaceholder = '填写自定义地点，如：3 号教学楼大厅',
  maxLength = 24,
  disabled = false,
}) {
  const [custom, setCustom] = useState(() => Boolean(value) && !PLACES.includes(value))
  const inputRef = useRef(null)
  const focusNext = useRef(false)

  // 外部把值重置为预设地点（如「撤销修改」）时，退出自定义模式
  useEffect(() => {
    if (PLACES.includes(value)) setCustom(false)
  }, [value])

  useEffect(() => {
    if (custom && focusNext.current) {
      focusNext.current = false
      inputRef.current?.focus()
    }
  }, [custom])

  const selectValue = custom ? CUSTOM : PLACES.includes(value) ? value : ''

  return (
    <div className="place-select">
      <select
        className={`select ${error ? 'error' : ''}`}
        value={selectValue}
        disabled={disabled}
        onChange={(e) => {
          const next = e.target.value
          if (next === CUSTOM) {
            focusNext.current = true
            setCustom(true)
            onChange('')
            return
          }
          setCustom(false)
          onChange(next)
        }}
      >
        <option value="">{placeholder}</option>
        {PLACES.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
        <option value={CUSTOM}>自定义地点…</option>
      </select>

      {custom && (
        <input
          ref={inputRef}
          className={`input ${error ? 'error' : ''}`}
          style={{ marginTop: 8 }}
          value={value}
          maxLength={maxLength}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder={customPlaceholder}
        />
      )}
    </div>
  )
}
