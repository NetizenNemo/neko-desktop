import { useState, useEffect } from 'react'

/** 是否为移动端布局（屏幕窄于 820px 或粗指针设备） */
export function useIsMobile() {
  const query = '(max-width: 820px), (pointer: coarse) and (max-width: 1024px)'
  const [mobile, setMobile] = useState(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia(query).matches
  })
  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = (e) => setMobile(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return mobile
}
