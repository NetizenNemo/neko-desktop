import { useState, useEffect, useRef, useCallback } from 'react'

const API = '/api/caomao'
const LOCAL_KEY = 'nekonemo.caomao.local'
const MINE_KEY = 'nekonemo.caomao.mine'

/**
 * 草猫猫共享计数器 —— 不限次数，可狂点。
 * 策略：点击立即本地 +1（乐观），后台串行 flush 到服务器，避免并发打爆。
 * 显示值 = 服务器值 + 未同步的 pending 数。
 */
export function useCaomao() {
  const [serverCount, setServerCount] = useState(0)   // 服务器权威值
  const [pending, setPending] = useState(0)           // 待同步的点击数
  const [mine, setMine] = useState(0)                 // 我累计点击（本地）
  const [loading, setLoading] = useState(true)
  const [offline, setOffline] = useState(false)
  const [bump, setBump] = useState(0)                 // 动画触发器
  const flushing = useRef(false)
  const queue = useRef(0)                             // 待发送到服务器的次数

  // 读本地记录
  useEffect(() => {
    try {
      const m = parseInt(localStorage.getItem(MINE_KEY) || '0', 10)
      if (!Number.isNaN(m)) setMine(m)
    } catch (e) { /* ignore */ }
  }, [])

  // 首次拉总数
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const r = await fetch(API, { signal: AbortSignal.timeout(6000) })
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        const d = await r.json()
        if (alive) { setServerCount(d.count || 0); setLoading(false) }
      } catch (e) {
        if (!alive) return
        let local = 0
        try { local = parseInt(localStorage.getItem(LOCAL_KEY) || '0', 10) || 0 } catch (_) {}
        setServerCount(local); setOffline(true); setLoading(false)
      }
    })()
    return () => { alive = false }
  }, [])

  // 串行把队列里的点击发给服务器
  const flush = useCallback(async () => {
    if (flushing.current) return
    flushing.current = true
    try {
      while (queue.current > 0) {
        const batch = queue.current
        queue.current = 0
        try {
          // 一次打卡请求 = +1；多次点击则循环发
          for (let i = 0; i < batch; i++) {
            const r = await fetch(`${API}/checkin`, { method: 'POST', signal: AbortSignal.timeout(8000) })
            if (!r.ok) throw new Error(`HTTP ${r.status}`)
            const d = await r.json()
            setServerCount(d.count || 0)
            setPending(p => Math.max(0, p - 1))
          }
          setOffline(false)
        } catch (e) {
          // 失败：把这批退回队列，标记离线，稍后重试
          queue.current += batch
          setOffline(true)
          flushing.current = false
          setTimeout(flush, 4000)
          return
        }
      }
    } finally {
      flushing.current = false
    }
  }, [])

  const checkin = useCallback(() => {
    // 立即反馈：本地 +1
    setPending(p => p + 1)
    setMine(m => {
      const n = m + 1
      try { localStorage.setItem(MINE_KEY, String(n)) } catch (e) { /* ignore */ }
      return n
    })
    setBump(b => b + 1)
    queue.current += 1
    flush()
  }, [flush])

  const count = serverCount + pending
  return { count, mine, loading, offline, bump, checkin }
}
