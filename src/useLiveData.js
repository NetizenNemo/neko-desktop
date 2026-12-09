import { useState, useEffect } from 'react'

const UA = 'nomi-homepage'
const sleep = (ms) => new Promise(r => setTimeout(r, ms))

async function gh(url) {
  const r = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } })
  if (!r.ok) throw new Error(`GH ${r.status}`)
  return r.json()
}

/**
 * 实时拉取 GitHub 数据（CORS 全开，浏览器可直接请求）。
 * 返回 { repos, user, updated, loading, error }，失败时保留静态快照 P.repos。
 */
export function useLiveGithub(fallback) {
  const [state, setState] = useState({
    repos: fallback.repos,
    user: fallback.github,
    updated: null,
    loading: true,
    error: null,
    live: false,
  })

  useEffect(() => {
    let alive = true
    async function load() {
      try {
        // 1) 用户 + 仓库列表
        const [user, repoList] = await Promise.all([
          gh('https://api.github.com/users/NetizenNemo'),
          gh('https://api.github.com/users/NetizenNemo/repos?per_page=100&sort=updated'),
        ])
        if (!alive) return

        const orig = repoList.filter(r => !r.fork)
        // 2) 每个仓库拉文件树（并发，限时）
        const repos = await Promise.all(orig.map(async (r) => {
          let paths = []
          try {
            const tree = await gh(`https://api.github.com/repos/NetizenNemo/${r.name}/git/trees/${r.default_branch}?recursive=1`)
            paths = (tree.tree || []).filter(x => x.type === 'blob').map(x => x.path).slice(0, 60)
          } catch (e) { /* 保留空树 */ }
          // 继承静态快照里的人工标注（中文名/分类/图标）
          const fb = fallback.repos.find(x => x.name === r.name) || {}
          const tree = {}
          paths.forEach(f => {
            const top = f.includes('/') ? f.split('/')[0] : '(根目录)'
            ;(tree[top] ||= []).push(f)
          })
          return {
            name: r.name,
            name_cn: fb.name_cn || r.description || '',
            desc: r.description,
            lang: r.language,
            stars: r.stargazers_count,
            forks: r.forks_count,
            url: r.html_url,
            branch: r.default_branch,
            license: (r.license || {}).spdx_id,
            updated: r.updated_at?.slice(0, 10),
            topics: r.topics || [],
            category: fb.category || '开源',
            icon: fb.icon || '📁',
            file_count: paths.length,
            tree,
          }
        }))
        if (!alive) return
        setState({
          repos, user, updated: new Date(), loading: false, error: null, live: true,
        })
      } catch (e) {
        if (!alive) return
        setState(s => ({ ...s, loading: false, error: e.message, live: false }))
      }
    }
    load()
    return () => { alive = false }
  }, [])

  return state
}

/** 实时拉 README（每个仓库），失败回退静态 */
export function useLiveReadmes(repos, fallback) {
  const [readmes, setReadmes] = useState(fallback)
  useEffect(() => {
    let alive = true
    async function load() {
      const entries = await Promise.all(repos.map(async (r) => {
        try {
          const url = `https://raw.githubusercontent.com/NetizenNemo/${r.name}/${r.branch}/README.md`
          const resp = await fetch(url)
          if (!resp.ok) return [r.name, fallback[r.name] || '']
          return [r.name, (await resp.text()).slice(0, 3000)]
        } catch (e) { return [r.name, fallback[r.name] || ''] }
      }))
      if (!alive) return
      setReadmes(Object.fromEntries(entries))
    }
    if (repos.length) load()
    return () => { alive = false }
  }, [repos])
  return readmes
}

/**
 * 酷安实时数据：走本站服务端 /api/coolapk（服务端带签名 + 5 分钟缓存）。
 * 每 5 分钟自动刷新一次；失败保留上一次数据。
 */
export function useCoolapkLive(fallback) {
  const [data, setData] = useState(fallback)
  const [live, setLive] = useState(false)

  useEffect(() => {
    let alive = true
    async function load() {
      try {
        const r = await fetch('/api/coolapk', { signal: AbortSignal.timeout(15000) })
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        const d = await r.json()
        // 服务端拉取失败且无缓存时会带 error 字段，此时保留现有快照
        if (!alive || d.error) return
        setData(prev => ({ ...prev, ...d }))
        setLive(true)
      } catch (e) { /* 保留快照 */ }
    }
    load()
    const t = setInterval(load, 5 * 60 * 1000)
    return () => { alive = false; clearInterval(t) }
  }, [])

  return { data, live }
}
