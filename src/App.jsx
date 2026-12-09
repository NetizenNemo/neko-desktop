import React, { useState, useEffect, useRef, createContext, useContext } from 'react'
import {
  Box, Paper, IconButton, Tooltip, Typography, Chip, Avatar, LinearProgress,
  TextField, InputAdornment, Collapse, Divider, Link, Button, Slider, Switch,
} from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'
import { PROFILE as P } from './data'
import { READMES } from './readmes'
import { COOLAPK_LIVE } from './coolapk-live'
import { GIFS } from './gifs'
import { useLiveGithub, useLiveReadmes, useCoolapkLive } from './useLiveData'
import { useCaomao } from './useCaomao'
import { useIsMobile } from './useIsMobile'
import palette from './palette.json'

// Material You：主色从壁纸提取（见 palette.json）
const BRAND = palette.primary
const BRAND_DARK = palette.primary
const BRAND_BG = palette.primaryContainer
const BRAND_SOFT = palette.primaryLight
import { APP_ICONS, AppIcon, LauncherIcon } from './AppIcons'

// 实时数据 Context：内容组件从这里读最新 GitHub 数据
const LiveCtx = createContext({ repos: P.repos, github: P.github, readmes: READMES, coolapk: COOLAPK_LIVE, coolapkLive: false, live: false, updated: null })
const useLive = () => useContext(LiveCtx)

/* ============ 窗口配置 ============ */
// 默认布局：错落堆叠 + 明确层级。about 最大最前作焦点，files 右侧为主体，
// 其余小窗叠在边缘/角落，形成"桌面摊开"但不互相挡死。
const WINDOWS = [
  { id: 'about',   title: '关于我',       icon: '👤', x: 0.04, y: 0.04, w: 0.34, h: 0.64, z: 26 }, // 焦点：左上大窗，最前
  { id: 'files',   title: '文件管理器',   icon: '📁', x: 0.40, y: 0.05, w: 0.44, h: 0.61, z: 22 }, // 主体：右侧，与 about 留缝
  { id: 'coolapk', title: '酷安',         icon: '💚', x: 0.62, y: 0.58, w: 0.36, h: 0.40, z: 24 }, // 右下，完整露出
  { id: 'dev',     title: '作品',         icon: '🚀', x: 0.06, y: 0.70, w: 0.30, h: 0.26, z: 25 }, // 左下独立小窗
  { id: 'skills',  title: '技能',         icon: '⚙️', x: 0.375, y: 0.72, w: 0.24, h: 0.24, z: 12 }, // dev 右侧，露边角
  { id: 'sys',     title: '系统属性',     icon: '💻', x: 0.245, y: 0.76, w: 0.255, h: 0.22, z: 11 }, // 垫底，露右下
  { id: 'caomao',  title: '草猫猫',       icon: '🐱', x: 0.755, y: 0.275, w: 0.225, h: 0.29, z: 27 }, // 右上中段
  { id: 'gifs',    title: '表情包',       icon: '🎬', x: 0.755, y: 0.015, w: 0.225, h: 0.25, z: 23 }, // 右上角
]

/* ============ 轻量 Markdown 渲染（标题/粗体/代码/列表/链接），零依赖 ============ */
function MiniMarkdown({ text }) {
  if (!text) return null
  const lines = text.split('\n')
  const nodes = []
  let inCode = false
  let codeBuf = []
  lines.forEach((line, i) => {
    if (/^```/.test(line)) {
      if (inCode) {
        nodes.push(<Box key={'c'+i} component="pre" sx={{ bgcolor: '#f6f8fa', borderRadius: 2, p: 1, fontSize: 10, overflowX: 'auto', my: .8, fontFamily: 'monospace' }}>{codeBuf.join('\n')}</Box>)
        codeBuf = []
      }
      inCode = !inCode
      return
    }
    if (inCode) { codeBuf.push(line); return }
    const h = line.match(/^(#{1,4})\s+(.*)/)
    if (h) {
      const lv = h[1].length
      nodes.push(<Typography key={i} sx={{ fontSize: lv === 1 ? 15 : lv === 2 ? 13 : 12, fontWeight: 700, color: '#202124', mt: lv <= 2 ? 1.4 : 1, mb: .5 }}>{h[2]}</Typography>)
      return
    }
    if (/^[-*]\s+/.test(line)) {
      nodes.push(<Box key={i} sx={{ display: 'flex', gap: .6, fontSize: 11, color: '#5f6368', lineHeight: 1.7 }}>
        <span style={{ color: BRAND }}>•</span><span>{inlineMd(line.replace(/^[-*]\s+/, ''))}</span></Box>)
      return
    }
    if (line.trim() === '') { nodes.push(<Box key={i} sx={{ height: 4 }} />); return }
    nodes.push(<Typography key={i} sx={{ fontSize: 11, color: '#3c4043', lineHeight: 1.75 }}>{inlineMd(line)}</Typography>)
  })
  return <Box>{nodes.slice(0, 60)}</Box>
}
function inlineMd(s) {
  // 链接、粗体、行内代码（简单正则，够用）
  const parts = []
  let re = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`)/g
  let last = 0, m, k = 0
  while ((m = re.exec(s)) !== null) {
    if (m.index > last) parts.push(s.slice(last, m.index))
    const t = m[0]
    if (t.startsWith('[')) {
      const mm = t.match(/\[([^\]]+)\]\(([^)]+)\)/)
      parts.push(<Link key={k++} href={mm[2]} target="_blank" sx={{ color: BRAND }}>{mm[1]}</Link>)
    } else if (t.startsWith('**')) {
      parts.push(<b key={k++}>{t.slice(2, -2)}</b>)
    } else {
      parts.push(<Box key={k++} component="code" sx={{ bgcolor: BRAND_BG, px: .4, borderRadius: .5, fontFamily: 'monospace', fontSize: 10 }}>{t.slice(1, -1)}</Box>)
    }
    last = m.index + t.length
  }
  parts.push(s.slice(last))
  return parts
}

/* ============ Material You 设置页骨架（左侧药丸导航 + 右侧白卡分区）============ */
function SettingCard({ title, side, children }) {
  return (
    <Paper elevation={0} sx={{ bgcolor: '#fff', borderRadius: '18px', p: 2.5, mb: 2, border: '1px solid rgba(60,64,67,.06)' }}>
      {title && <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Typography sx={{ fontSize: 14, fontWeight: 600, color: '#3c4043' }}>{title}</Typography>
        {side && <Chip size="small" label={side} sx={{ bgcolor: BRAND_BG, color: BRAND, fontWeight: 600 }} />}
      </Box>}
      {children}
    </Paper>
  )
}

function AboutContent() {
  const live = useLive()
  const ca = live.coolapk
  return (
    <Box>
      {/* 头像 + 名字（重点） */}
      <Box sx={{ textAlign: 'center', mb: 2.5 }}>
        <Avatar src="/avatar.jpg"
          sx={{ width: 72, height: 72, mx: 'auto', mb: 1.2, borderRadius: 3, boxShadow: '0 4px 16px rgba(149,81,181,.28)' }} />
        <Typography sx={{ fontSize: 20, fontWeight: 700 }}>{ca.name}</Typography>
        <Typography sx={{ fontSize: 11.5, color: '#80868b' }}>酷安 UID {ca.uid} · LV{ca.level} · {ca.location}</Typography>
      </Box>
      {/* 数据卡（一行 4 个） */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 1, mb: 2 }}>
        {[['粉丝', ca.fans], ['获赞', ca.likes], ['动态', ca.feeds], ['关注', ca.following]].map(([l, v]) => (
          <Paper key={l} elevation={0} sx={{ bgcolor: '#fff', borderRadius: 3, p: 1.3, textAlign: 'center', border: '1px solid rgba(60,64,67,.06)' }}>
            <Typography sx={{ fontSize: 17, fontWeight: 700, color: BRAND }}>{Number(v).toLocaleString()}</Typography>
            <Typography sx={{ fontSize: 10, color: '#80868b' }}>{l}</Typography>
          </Paper>
        ))}
      </Box>
      {/* 等级进度 */}
      <SettingCard side={`${ca.exp.toLocaleString()} EXP`}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box sx={{ width: 36, height: 36, borderRadius: '10px', bgcolor: BRAND_BG, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>🔋</Box>
          <Box sx={{ flex: 1 }}>
            <Typography sx={{ fontSize: 12.5, color: '#3c4043' }}>等级进度 · LV{ca.level} → LV{ca.level+1}</Typography>
            <Box sx={{ height: 5, bgcolor: BRAND_BG, borderRadius: 3, mt: .7, overflow: 'hidden' }}>
              <Box sx={{ height: '100%', width: `${Math.round(ca.exp/ca.next_exp*100)}%`, bgcolor: BRAND, borderRadius: 3 }} />
            </Box>
          </Box>
        </Box>
      </SettingCard>
      {/* 简介 */}
      <SettingCard title="简介">
        <Typography sx={{ fontSize: 12.5, whiteSpace: 'pre-line', lineHeight: 1.85, color: '#3c4043' }}>{ca.bio}</Typography>
      </SettingCard>
      {/* 链接 */}
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button fullWidth variant="contained" href="https://www.coolapk.com/u/22631148" target="_blank" sx={{ bgcolor: BRAND, borderRadius: 3 }}>酷安主页 ↗</Button>
        <Button fullWidth variant="outlined" href="https://github.com/NetizenNemo" target="_blank" sx={{ borderRadius: 3 }}>GitHub ↗</Button>
      </Box>
    </Box>
  )
}

function FilesContent() {
  const live = useLive()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(null)
  const [openFolders, setOpenFolders] = useState({})
  const [readmeOpen, setReadmeOpen] = useState(false)
  const allRepos = live.repos
  const curName = sel || allRepos[0]?.name
  const repos = allRepos.filter(r =>
    !q || (r.name + ' ' + r.name_cn + ' ' + (r.desc || '') + JSON.stringify(r.tree || {})).toLowerCase().includes(q.toLowerCase()))
  const repo = allRepos.find(r => r.name === curName)
  const readmes = live.readmes
  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <TextField size="small" fullWidth placeholder="搜索仓库 / 文件…" value={q}
        onChange={e => setQ(e.target.value)}
        InputProps={{
          startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" sx={{ color: '#80868b' }} /></InputAdornment>,
          sx: { borderRadius: '22px', bgcolor: '#fff', '& fieldset': { borderColor: '#e8eaed' } },
        }}
        sx={{ mb: 1 }} />
      {/* 实时状态指示 */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: .6, mb: 1, px: .5 }}>
        <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: live.loading ? '#fbbc05' : live.live ? '#34a853' : '#9aa0a6',
          animation: live.loading ? 'pulse 1s infinite' : 'none' }} />
        <Typography sx={{ fontSize: 10, color: '#80868b' }}>
          {live.loading ? '加载项目中…' : live.live
            ? `${allRepos.length} 个开源项目 · ${live.updated?.toLocaleTimeString('zh-CN')} 更新`
            : `${allRepos.length} 个开源项目`}
        </Typography>
      </Box>
      <Box className="m-files-2col" sx={{ display: 'flex', gap: 1.5, flex: 1, minHeight: 0 }}>
        <Box sx={{ width: '44%', overflowY: 'auto', pr: .5 }}>
          {repos.map(r => (
            <Box key={r.name} sx={{ mb: .4, borderRadius: 2.5, display: 'flex', alignItems: 'center',
              bgcolor: curName === r.name ? BRAND : '#fff',
              border: '1px solid ' + (curName === r.name ? BRAND : '#eef0f2'),
              color: curName === r.name ? '#fff' : '#202124',
              transition: 'background .15s, border-color .15s', overflow: 'hidden' }}>
              {/* 左侧：点选查看 */}
              <Box onClick={() => setSel(r.name)} sx={{ flex: 1, minWidth: 0, p: 1, cursor: 'pointer', display: 'flex', gap: 1, alignItems: 'flex-start',
                '&:hover': { bgcolor: curName === r.name ? BRAND_DARK : '#f8f9fa' } }}>
                <span style={{ fontSize: 16 }}>{r.icon}</span>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontSize: 12, fontWeight: 600 }} noWrap>{r.name}</Typography>
                  <Typography sx={{ fontSize: 10, opacity: .85 }} noWrap>★{r.stars} · {r.lang || '—'}</Typography>
                </Box>
              </Box>
              {/* 右侧：跳转 GitHub 按钮 */}
              <Tooltip title="在 GitHub 打开">
                <IconButton size="small" component="a" href={r.url} target="_blank" rel="noopener"
                  onClick={e => e.stopPropagation()}
                  sx={{ mr: .3, color: curName === r.name ? '#fff' : BRAND, '&:hover': { bgcolor: curName === r.name ? 'rgba(255,255,255,.2)' : BRAND_BG } }}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.4 7.4 0 0 1 8 3.8c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>
                </IconButton>
              </Tooltip>
            </Box>
          ))}
          {!repos.length && <Typography sx={{ fontSize: 11, color: '#80868b', p: 1 }}>没有匹配</Typography>}
        </Box>
        <Box sx={{ flex: 1, overflowY: 'auto', minWidth: 0 }}>
          {!repo ? <Typography sx={{ fontSize: 11, color: '#80868b' }}>← 选个仓库</Typography> : <>
            <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#202124' }}>{repo.name}</Typography>
            <Typography sx={{ fontSize: 11.5, color: '#5f6368', mt: .3 }}>{repo.name_cn}</Typography>
            <Box sx={{ display: 'flex', gap: .5, flexWrap: 'wrap', my: 1 }}>
              {[`★ ${repo.stars}`, `⑂ ${repo.forks}`, repo.lang || '—', repo.license].filter(Boolean).map(t => (
                <Chip key={t} size="small" label={t} sx={{ height: 20, fontSize: 10, bgcolor: BRAND_BG, color: BRAND, fontWeight: 600 }} />
              ))}
            </Box>
            {/* 打开仓库按钮（个人主页核心动作） */}
            <Button variant="contained" fullWidth component="a" href={repo.url} target="_blank" rel="noopener"
              startIcon={<svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.4 7.4 0 0 1 8 3.8c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>}
              sx={{ bgcolor: BRAND, borderRadius: 3, textTransform: 'none', fontWeight: 700, mb: 1.5, fontSize: 12 }}>
              在 GitHub 打开 {repo.name}
            </Button>
            {/* README 置顶卡片：真实内容，可展开 */}
            {(() => {
              const body = readmes[repo.name] || ''
              const readmeUrl = repo.url + '/blob/' + repo.branch + '/README.md'
              return <Paper elevation={0} sx={{ bgcolor: '#fff', borderRadius: 3, mb: 1.5, border: '1px solid #e8eaed', overflow: 'hidden' }}>
                <Box onClick={() => setReadmeOpen(o => !o)}
                  sx={{ display: 'flex', alignItems: 'center', gap: .8, p: 1.5, cursor: 'pointer', '&:hover': { bgcolor: '#fafafa' } }}>
                  <span style={{ fontSize: 15 }}>📄</span>
                  <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#202124' }}>README.md</Typography>
                  <Chip label="置顶" sx={{ height: 17, fontSize: 9, bgcolor: BRAND_BG, color: BRAND, fontWeight: 600 }} />
                  <Box sx={{ ml: 'auto', fontSize: 11, color: '#80868b', transform: readmeOpen ? 'rotate(90deg)' : 'none', transition: 'transform .2s' }}>▶</Box>
                </Box>
                {!body && <Box sx={{ px: 1.5, pb: 1.5 }}>
                  <Typography sx={{ fontSize: 11, color: '#5f6368', lineHeight: 1.65 }}>{repo.desc || '项目说明文档'}</Typography>
                  <Typography sx={{ fontSize: 10, color: '#9aa0a6', mt: .5 }}>（该仓库暂无 README 正文）</Typography>
                </Box>}
                <Collapse in={readmeOpen && !!body} unmountOnExit>
                  <Box sx={{ px: 1.5, pb: 1.5, borderTop: '1px solid #f1f3f4', pt: 1.2, maxHeight: 260, overflowY: 'auto' }}>
                    <MiniMarkdown text={body} />
                  </Box>
                </Collapse>
                <Box sx={{ px: 1.5, pb: 1.2 }}>
                  <Link href={readmeUrl} target="_blank" sx={{ fontSize: 10.5, color: BRAND, fontWeight: 600, textDecoration: 'none' }}>
                    在 GitHub 阅读完整 README ↗
                  </Link>
                </Box>
              </Paper>
            })()}
            <Typography sx={{ fontSize: 10, color: '#80868b', mb: .6, fontWeight: 600 }}>文件目录 · {repo.file_count} 个</Typography>
            {Object.entries(repo.tree || {}).map(([folder, files]) => (
              <Box key={folder}>
                <Box onClick={() => setOpenFolders(o => ({ ...o, [folder]: !o[folder] }))}
                  sx={{ cursor: 'pointer', fontWeight: 600, fontSize: 11.5, py: .45, px: .5, borderRadius: 1.5, display: 'flex', gap: .8, alignItems: 'center', '&:hover': { bgcolor: '#f1f3f4' } }}>
                  <span style={{ transform: openFolders[folder] ? 'rotate(90deg)' : 'none', display: 'inline-block', fontSize: 8, color: '#80868b' }}>▶</span>
                  <span>📁</span>{folder}
                  <Typography component="span" sx={{ fontSize: 9.5, color: '#9aa0a6' }}>({files.length})</Typography>
                </Box>
                <Collapse in={!!openFolders[folder]}>
                  <Box sx={{ pl: 2.5 }}>
                    {files.map(f => <Typography key={f} sx={{ fontSize: 10, color: '#5f6368', lineHeight: 1.85, display: 'flex', gap: .5 }}>
                      <span style={{ flexShrink: 0 }}>{f.includes('.') ? '📄' : '📁'}</span><span style={{ wordBreak: 'break-all' }}>{f}</span>
                    </Typography>)}
                  </Box>
                </Collapse>
              </Box>
            ))}
            {!Object.keys(repo.tree || {}).length && <Typography sx={{ fontSize: 11, color: '#80868b' }}>（空仓库）</Typography>}
          </>}
        </Box>
      </Box>
    </Box>
  )
}

function CoolapkContent() {
  const live = useLive()
  const [q, setQ] = useState('')
  const ca = live.coolapk
  const pct = Math.round(ca.exp / ca.next_exp * 100)
  const posts = (P.coolapk_posts || []).filter(p => !q || (p.title + p.excerpt).toLowerCase().includes(q.toLowerCase()))
  return (
    <Box>
      {/* 数据网格 */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 1, mb: 1.5 }}>
        {[['粉丝', ca.fans], ['获赞', ca.likes], ['动态', ca.feeds], ['LV', ca.level]].map(([l, v]) => (
          <Paper key={l} elevation={0} sx={{ bgcolor: '#fff', borderRadius: 3, p: 1.2, textAlign: 'center', border: '1px solid rgba(60,64,67,.06)' }}>
            <Typography sx={{ fontSize: 16, fontWeight: 700, color: BRAND }}>{typeof v === 'number' ? v.toLocaleString() : v}</Typography>
            <Typography sx={{ fontSize: 10, color: '#80868b' }}>{l}</Typography>
          </Paper>
        ))}
      </Box>
      {/* 等级进度 */}
      <Box sx={{ mb: 1.5 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: .4 }}>
          <Typography sx={{ fontSize: 11, color: '#80868b' }}>等级进度</Typography>
          <Typography sx={{ fontSize: 11, color: BRAND, fontWeight: 600 }}>{pct}%</Typography>
        </Box>
        <LinearProgress variant="determinate" value={pct}
          sx={{ height: 5, borderRadius: 3, bgcolor: BRAND_BG, '& .MuiLinearProgress-bar': { bgcolor: BRAND, borderRadius: 3 } }} />
      </Box>
      {/* 搜索 */}
      <TextField size="small" fullWidth placeholder="搜索资料…" value={q} onChange={e => setQ(e.target.value)}
        InputProps={{
          startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" sx={{ color: '#80868b' }} /></InputAdornment>,
          sx: { borderRadius: '22px', bgcolor: '#fff', '& fieldset': { borderColor: '#e8eaed' } },
        }} sx={{ mb: 1.5 }} />
      <Button size="small" variant="contained" fullWidth href="https://www.coolapk.com/u/22631148" target="_blank"
        sx={{ bgcolor: BRAND, borderRadius: '22px', textTransform: 'none', fontWeight: 600, mb: 1 }}>
        查看全部 {ca.feeds} 条动态 ↗
      </Button>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: .6, mb: 1 }}>
        <Box sx={{ width: 6, height: 6, borderRadius: '50%',
          bgcolor: live.coolapkLive ? '#34a853' : '#9aa0a6' }} />
        <Typography sx={{ fontSize: 10, color: '#80868b' }}>
          {live.coolapkLive ? '酷安数据实时同步' : '酷安数据快照'}
          {ca.updated ? ` · ${ca.updated}` : ''}
        </Typography>
      </Box>
      {/* 资料条目 */}
      <Paper elevation={0} sx={{ bgcolor: '#fff', borderRadius: 3, border: '1px solid rgba(60,64,67,.06)', overflow: 'hidden' }}>
        {posts.map((p, i) => (
          <Box key={i} sx={{ px: 1.5, py: 1.2, borderBottom: i === posts.length - 1 ? 'none' : '1px solid #f1f3f4' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: .8 }}>
              <Chip size="small" label={p.type} sx={{ height: 17, fontSize: 9, bgcolor: BRAND_BG, color: BRAND, fontWeight: 600 }} />
              <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: '#202124' }}>{p.title}</Typography>
            </Box>
            <Typography sx={{ fontSize: 11, color: '#5f6368', mt: .4, lineHeight: 1.6 }}>{p.excerpt}</Typography>
          </Box>
        ))}
      </Paper>
    </Box>
  )
}

/* ============ 草猫猫：共享打卡计数器（不限次数） ============ */
function CaomaoContent() {
  const { count, mine, loading, offline, bump, checkin } = useCaomao()
  const [hearts, setHearts] = useState([])
  const [pressed, setPressed] = useState(false)

  // 每次点击：猫抖一下 + 飘出爱心（狂点时限制粒子总量）
  useEffect(() => {
    if (!bump) return
    const id0 = bump
    setPressed(true)
    const t1 = setTimeout(() => setPressed(false), 200)
    const parts = Array.from({ length: 3 }, (_, i) => ({
      id: `${id0}-${i}`, x: 15 + Math.random() * 70, d: Math.random() * 0.2,
      e: ['💜', '🐾', '💚', '✨', '🐱'][Math.floor(Math.random() * 5)],
    }))
    setHearts(h => [...h, ...parts].slice(-24))   // 最多 24 个粒子
    const t2 = setTimeout(() => setHearts(h => h.filter(x => !parts.find(p => p.id === x.id))), 1300)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [bump])

  const n = count ?? 0
  return (
    <Box sx={{ position: 'relative', textAlign: 'center', pt: 1 }}>
      {/* 飘出的爱心/猫爪 */}
      {hearts.map(h => (
        <Box key={h.id} sx={{
          position: 'absolute', left: `${h.x}%`, bottom: '58%', fontSize: 18, pointerEvents: 'none', zIndex: 5,
          animation: `floatUp 1.4s ${h.d}s cubic-bezier(0,0,.2,1) forwards`,
        }}>{h.e}</Box>
      ))}

      {/* 猫（点击有反应） */}
      <Box sx={{
        fontSize: 46, lineHeight: 1, mb: .2, userSelect: 'none', display: 'inline-block',
        transform: pressed ? 'scale(1.18) rotate(-4deg)' : 'none',
        transition: 'transform .18s cubic-bezier(.2,0,0,1)',
        filter: pressed ? 'drop-shadow(0 6px 14px rgba(149,81,181,.45))' : 'drop-shadow(0 3px 8px rgba(149,81,181,.22))',
        animation: pressed ? 'none' : 'catBreathe 3.2s ease-in-out infinite',
      }}>🐱</Box>

      {/* 大数字 */}
      <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: .5 }}>
        <Typography sx={{
          fontSize: 34, fontWeight: 800, letterSpacing: -1.5, color: BRAND, lineHeight: 1.1,
          fontVariantNumeric: 'tabular-nums', transition: 'transform .18s',
          transform: pressed ? 'scale(1.1)' : 'none',
        }}>{loading ? '···' : n.toLocaleString()}</Typography>
        <Typography sx={{ fontSize: 11, color: '#80868b', fontWeight: 600 }}>次</Typography>
      </Box>
      <Typography sx={{ fontSize: 10, color: '#80868b', mb: 1.2 }}>被草过的总次数 · 所有访客共享</Typography>

      {/* 打卡按钮 */}
      <Button onClick={checkin} disableElevation
        sx={{
          bgcolor: BRAND, color: '#fff', borderRadius: '24px', px: 3, py: .9, fontSize: 13.5, fontWeight: 700,
          textTransform: 'none', boxShadow: '0 5px 16px rgba(149,81,181,.3)',
          '&:hover': { bgcolor: BRAND, filter: 'brightness(1.08)', transform: 'translateY(-1px)' },
          '&:active': { transform: 'translateY(1px) scale(.98)' },
          transition: 'transform .12s, filter .12s',
        }}>
        草一下 🐾
      </Button>

      {/* 我的打卡次数 */}
      <Box sx={{ mt: 1.2, pt: 1, borderTop: '1px dashed #e8eaed' }}>
        <Typography sx={{ fontSize: 10.5, color: '#5f6368' }}>
          你已经草了 <Box component="span" sx={{ color: BRAND, fontWeight: 700 }}>{mine}</Box> 次
        </Typography>
        {offline && <Typography sx={{ fontSize: 9.5, color: '#9aa0a6', mt: .3 }}>
          计数器暂时离线，本地记录中
        </Typography>}
      </Box>
    </Box>
  )
}

function DevContent() {
  return <Box>{(P.projects_in_progress || []).map(p => (
    <Paper key={p.name} elevation={0} sx={{ bgcolor: '#fff', borderRadius: 3, p: 2, mb: 1.5, border: '1px solid rgba(60,64,67,.06)' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box sx={{ width: 32, height: 32, borderRadius: '10px', bgcolor: BRAND_BG, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17 }}>{p.icon}</Box>
        <Typography sx={{ fontSize: 13.5, fontWeight: 700, color: '#202124' }}>{p.name}</Typography>
        <Chip size="small" label={p.status} sx={{ ml: 'auto', height: 20, fontSize: 10, bgcolor: BRAND, color: '#fff', fontWeight: 600 }} />
      </Box>
      <Typography sx={{ fontSize: 11.5, color: '#5f6368', my: 1.2, lineHeight: 1.65 }}>{p.desc}</Typography>
      <Box sx={{ display: 'flex', gap: .5, flexWrap: 'wrap', mb: 1 }}>
        {p.tags.map(t => <Chip key={t} size="small" label={t} sx={{ height: 20, fontSize: 10, bgcolor: '#f8f9fa', color: '#5f6368', border: '1px solid #e8eaed' }} />)}
      </Box>
      <Button variant="contained" fullWidth component="a" href={p.url} target="_blank" rel="noopener"
        sx={{ bgcolor: BRAND, borderRadius: 3, textTransform: 'none', fontWeight: 700, fontSize: 12, mt: .5 }}>
        访问 {p.name} ↗
      </Button>
    </Paper>
  ))}</Box>
}

function SkillsContent() {
  const groups = [
    { name: '酷安 / 逆向', items: ['酷安 API', 'v3 token 签名', 'hook', '反编译'] },
    { name: '内核 / ROM', items: ['Linux Kernel', 'GKI', 'KSU', 'Magisk', '调度 / Uperf', 'Android ROM'] },
    { name: '语言', items: ['Rust', 'Kotlin', 'C', 'Python', 'Shell'] },
    { name: '服务 / Web', items: ['nginx / SSL', '前端 / Web'] },
  ]
  return <Box>{groups.map(g => (
    <Box key={g.name} sx={{ mb: 1.8 }}>
      <Typography sx={{ fontSize: 11, color: '#80868b', fontWeight: 600, mb: .8, letterSpacing: .3 }}>{g.name}</Typography>
      <Box sx={{ display: 'flex', gap: .7, flexWrap: 'wrap' }}>
        {g.items.map(s => <Chip key={s} label={s} sx={{ height: 26, fontSize: 11.5, bgcolor: '#fff', color: '#3c4043', border: '1px solid #e8eaed', borderRadius: '13px' }} />)}
      </Box>
    </Box>
  ))}</Box>
}

function SysContent() {
  const live = useLive()
  const ca = live.coolapk, gh = live.github
  const rows = [
    ['用户', `${ca.name}（UID ${ca.uid}）`], ['身份', '酷安开发者 / 内核 ROM / API 逆向'],
    ['驻地', ca.location], ['等级', `LV${ca.level} · 经验 ${ca.exp.toLocaleString()}`],
    ['粉丝/获赞', `${ca.fans.toLocaleString()} / ${ca.likes.toLocaleString()}`],
    ['GitHub', `${gh.login} · ${gh.followers} followers · ${gh.public_repos} repos`],
    ['组织', gh.org_note], ['内核', 'GKI / KSU / Magisk / 调度 / Uperf'],
    ['语言', 'Rust / Kotlin / C / Python / Shell'], ['构建', '2026 · 用 <3 和猫薄荷'],
  ]
  return <Box>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2, mb: 2 }}>
      <Box sx={{ width: 34, height: 34, borderRadius: '10px', bgcolor: BRAND_BG, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17 }}>💻</Box>
      <Box>
        <Typography sx={{ fontSize: 13.5, fontWeight: 700, color: '#202124' }}>NekoNemo OS</Typography>
        <Typography sx={{ fontSize: 10.5, color: '#80868b' }}>个人主页版</Typography>
      </Box>
    </Box>
    <Paper elevation={0} sx={{ bgcolor: '#fff', borderRadius: 3, border: '1px solid rgba(60,64,67,.06)', overflow: 'hidden' }}>
      {rows.map(([k, v], i) => (
        <Box key={k} sx={{ display: 'flex', gap: 1, px: 1.6, py: 1, borderBottom: i === rows.length - 1 ? 'none' : '1px solid #f1f3f4' }}>
          <Typography sx={{ fontSize: 11.5, color: '#80868b', width: '34%', flexShrink: 0 }}>{k}</Typography>
          <Typography sx={{ fontSize: 11.5, color: '#202124', wordBreak: 'break-word' }}>{v}</Typography>
        </Box>
      ))}
    </Paper>
  </Box>
}

const CONTENT = {
  about: AboutContent, files: FilesContent, coolapk: CoolapkContent,
  dev: DevContent, skills: SkillsContent, sys: SysContent, caomao: CaomaoContent,
  gifs: GifContent,
}

/* ============ 单个窗口 ============ */
function Window({ cfg, state, anim, onFocus, onClose, onMin, onMax, onDrag, onResize }) {
  const { minimized, closed, maximized, active, x, y, w, h, z: winZ } = state
  const dragRef = useRef(null)
  const resizeRef = useRef(null)
  // 拖拽/缩放期间禁用 bounds 过渡，避免手感延迟（ChromeOS 拖拽是即时的）
  const [interacting, setInteracting] = useState(false)
  if (closed) return null
  const animClass = anim === 'open' ? 'win-opening' : anim === 'close' ? 'win-closing' : anim === 'min' ? 'win-minimizing' : ''

  const onPointerDown = (e) => {
    if (e.target.closest('.win-btn') || maximized) return
    onFocus()
    setInteracting(true)
    dragRef.current = { sx: e.clientX, sy: e.clientY, ox: x, oy: y }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e) => {
    if (!dragRef.current) return
    const d = dragRef.current
    onDrag(cfg.id, d.ox + e.clientX - d.sx, d.oy + e.clientY - d.sy)
  }
  const onPointerUp = () => { dragRef.current = null; setInteracting(false) }

  const onResizeDown = (e) => {
    e.stopPropagation()
    if (maximized) return
    onFocus()
    setInteracting(true)
    resizeRef.current = { sx: e.clientX, sy: e.clientY, ow: w, oh: h }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onResizeMove = (e) => {
    if (!resizeRef.current) return
    const d = resizeRef.current
    onResize(cfg.id, d.ow + e.clientX - d.sx, d.oh + e.clientY - d.sy)
  }
  const onResizeUp = () => { resizeRef.current = null; setInteracting(false) }

  if (minimized) return null

  return (
    <Paper elevation={active ? 12 : 4}
      className={'os-window ' + animClass}
      sx={{
        position: 'absolute',
        left: maximized ? 0 : x, top: maximized ? 0 : y,
        width: maximized ? '100%' : w, height: maximized ? '100%' : h,
        // bounds 过渡：仅最大化/还原时播放 300ms EASE_OUT；拖拽/缩放期间关闭以保证跟手
        transition: (maximized || anim || interacting) ? 'none'
          : 'left .3s cubic-bezier(0,0,.2,1), top .3s cubic-bezier(0,0,.2,1), width .3s cubic-bezier(0,0,.2,1), height .3s cubic-bezier(0,0,.2,1), border-radius .3s cubic-bezier(0,0,.2,1), box-shadow .2s cubic-bezier(0,0,.2,1)',
        borderRadius: maximized ? 0 : '14px', overflow: 'hidden',
        display: 'flex', flexDirection: 'column',
        background: '#f8f7fd',
        border: '1px solid rgba(255,255,255,.7)',
        boxShadow: active ? '0 18px 50px rgba(40,25,80,.26)' : '0 8px 30px rgba(40,25,80,.16)',
        zIndex: winZ || (active ? 20 : 10),
        transformOrigin: 'center bottom',
      }}
      onPointerDown={() => onFocus()}>
      <Box sx={{ height: 40, display: 'flex', alignItems: 'center', px: 2, gap: .5,
        bgcolor: BRAND_BG, borderBottom: '1px solid rgba(149,81,181,.10)',
        cursor: maximized ? 'default' : 'grab', userSelect: 'none' }}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}>
        <Typography variant="body2" sx={{ flex: 1, fontSize: 14, color: '#3c4043' }}>{cfg.title}</Typography>
        {/* 紫色细线窗口按钮 */}
        <Box className="win-btn" onClick={() => onMin(cfg.id)} title="最小化" sx={{ width: 26, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', '&:hover': { bgcolor: 'rgba(111,75,216,.1)' } }}>
          <svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 9h10" stroke={BRAND} strokeWidth="1.6" strokeLinecap="round"/></svg>
        </Box>
        <Box className="win-btn" onClick={() => onMax(cfg.id)} title="最大化" sx={{ width: 26, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', '&:hover': { bgcolor: 'rgba(111,75,216,.1)' } }}>
          <svg width="16" height="16" viewBox="0 0 16 16"><rect x="3.5" y="3.5" width="9" height="9" rx="1" fill="none" stroke={BRAND} strokeWidth="1.4"/></svg>
        </Box>
        <Box className="win-btn" onClick={() => onClose(cfg.id)} title="关闭" sx={{ width: 26, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', '&:hover': { bgcolor: 'rgba(111,75,216,.1)' } }}>
          <svg width="16" height="16" viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" stroke={BRAND} strokeWidth="1.6" strokeLinecap="round"/></svg>
        </Box>
      </Box>
      <Box sx={{ flex: 1, overflow: 'auto', p: 2 }}>
        {React.createElement(CONTENT[cfg.id])}
      </Box>
      {/* 右下角缩放手柄 */}
      {!maximized && <Box
        onPointerDown={onResizeDown} onPointerMove={onResizeMove} onPointerUp={onResizeUp}
        title="拖动缩放"
        sx={{ position: 'absolute', right: 0, bottom: 0, width: 20, height: 20, cursor: 'nwse-resize',
          background: 'repeating-linear-gradient(135deg, transparent 0 3px, rgba(149,81,181,.4) 3px 4px, transparent 4px 7px)' }} />}
    </Paper>
  )
}

/* ============ 表情包：循环随机播放 GIF ============ */
function GifContent() {
  const [idx, setIdx] = useState(() => Math.floor(Math.random() * GIFS.length))
  const [auto, setAuto] = useState(true)
  const [loaded, setLoaded] = useState(false)

  // 自动随机轮播（默认 7 秒一张）
  useEffect(() => {
    if (!auto) return
    const t = setInterval(() => {
      setIdx(i => {
        if (GIFS.length <= 1) return i
        let n = Math.floor(Math.random() * GIFS.length)
        if (n === i) n = (n + 1) % GIFS.length
        return n
      })
      setLoaded(false)
    }, 7000)
    return () => clearInterval(t)
  }, [auto])

  const next = () => {
    setIdx(i => {
      if (GIFS.length <= 1) return i
      let n = Math.floor(Math.random() * GIFS.length)
      if (n === i) n = (n + 1) % GIFS.length
      return n
    })
    setLoaded(false)
  }

  const cur = GIFS[idx]
  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* 图区：点击换一张 */}
      <Box onClick={next} sx={{ flex: 1, minHeight: 0, borderRadius: 3, overflow: 'hidden',
        bgcolor: '#f1effa', display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'pointer', position: 'relative', border: '1px solid #e8eaed' }}>
        {!loaded && <Typography sx={{ position: 'absolute', fontSize: 11, color: '#9aa0a6' }}>加载中…</Typography>}
        <Box component="img" src={cur.src} alt={cur.name} onLoad={() => setLoaded(true)}
          sx={{ width: '100%', height: '100%', objectFit: 'contain', opacity: loaded ? 1 : 0,
            transition: 'opacity .25s', display: 'block' }} />
      </Box>

      {/* 名字 + 控制 */}
      <Box sx={{ flex: 'none', pt: 1.2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: .6 }}>
          <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#202124', flex: 1, minWidth: 0 }} noWrap>
            {cur.name}
          </Typography>
          <Typography sx={{ fontSize: 10, color: '#9aa0a6', flexShrink: 0 }}>{idx + 1}/{GIFS.length}</Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: .8, mt: .8 }}>
          <Button size="small" fullWidth onClick={next}
            sx={{ bgcolor: BRAND, color: '#fff', borderRadius: 3, textTransform: 'none', fontWeight: 700, fontSize: 11,
              '&:hover': { bgcolor: BRAND, filter: 'brightness(1.08)' } }}>
            换一张
          </Button>
          <Button size="small" variant="outlined" onClick={() => setAuto(a => !a)}
            sx={{ borderRadius: 3, textTransform: 'none', fontSize: 11, minWidth: 64, borderColor: BRAND, color: BRAND }}>
            {auto ? '暂停' : '轮播'}
          </Button>
        </Box>
      </Box>
    </Box>
  )
}

/* ============ 移动端：手机桌面（与桌面窗口系统完全分开） ============ */
const APP_TINT = {
  about:   'linear-gradient(145deg,#8b6aec,#5b3fd6)',
  files:   'linear-gradient(145deg,#6bb6ff,#1a73e8)',
  coolapk: 'linear-gradient(145deg,#5fd98a,#1e9e52)',
  dev:     'linear-gradient(145deg,#ffb74d,#f2762e)',
  skills:  'linear-gradient(145deg,#ff8a80,#e53935)',
  sys:     'linear-gradient(145deg,#90a4ae,#546e7a)',
  caomao:  'linear-gradient(145deg,#ffa6c9,#e8619a)',
  gifs:    'linear-gradient(145deg,#7fd8f7,#0d8ecf)',
}

function MobileShell({ liveGH }) {
  const [openId, setOpenId] = useState(null)
  const [clock, setClock] = useState('')
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    const tick = () => {
      const d = new Date()
      setClock(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'))
    }
    tick(); const t = setInterval(tick, 10000); return () => clearInterval(t)
  }, [])

  const openApp = (id) => setOpenId(id)
  const closeApp = () => {
    setClosing(true)
    setTimeout(() => { setOpenId(null); setClosing(false) }, 220)
  }

  const dockIds = ['about', 'files', 'coolapk', 'caomao']
  // 主屏放全部 app（手机桌面就该能看到所有入口）
  const gridApps = WINDOWS
  const dockApps = WINDOWS.filter(w => dockIds.includes(w.id))

  // 手机端图标：统一 MD3 线性图标 + 渐变底
  const Icon = ({ id, size = 58 }) => <AppIcon id={id} size={size} radius={size * 0.27} />

  const cfg = openId ? WINDOWS.find(w => w.id === openId) : null

  return (
    <Box sx={{ position: 'fixed', inset: 0, overflow: 'hidden', fontFamily: 'inherit' }}>
      {/* 壁纸（重模糊 + 深暗角，保证图标和文字可读） */}
      <Box sx={{ position: 'absolute', inset: '-8px', background: '#1b2a3a url(/wallpaper.jpg) center/cover no-repeat',
        filter: 'blur(5px) saturate(1.15)', transform: 'scale(1.06)' }} />
      <Box sx={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(16,10,34,.62) 0%, rgba(16,10,34,.42) 40%, rgba(16,10,34,.72) 100%)' }} />

      {/* 状态栏 */}
      <Box sx={{ position: 'relative', height: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        px: 2.5, pt: .5, color: '#fff', fontSize: 12.5, fontWeight: 600, zIndex: 2, textShadow: '0 1px 4px rgba(0,0,0,.6)' }}>
        <span>{clock}</span>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', fontSize: 12 }}>
          <span>📶</span><span>🔋</span>
        </Box>
      </Box>

      {/* 主屏 app 网格（flex + 25% 宽，4 列稳定不溢出） */}
      <Box sx={{ position: 'relative', zIndex: 1, width: '100%', boxSizing: 'border-box',
        px: 2, pt: 3, display: 'flex', flexWrap: 'wrap', alignContent: 'flex-start' }}>
        {gridApps.map(a => (
          <Box key={a.id} data-app={a.id} onClick={() => openApp(a.id)}
            sx={{ width: '25%', boxSizing: 'border-box', py: 1.1, display: 'flex', flexDirection: 'column',
              alignItems: 'center', gap: .7, cursor: 'pointer', minWidth: 0,
              transition: 'transform .15s', '&:active': { transform: 'scale(.9)' } }}>
            <Icon id={a.id} size={56} />
            <Typography sx={{ fontSize: 10, color: '#fff', fontWeight: 600, textShadow: '0 1px 4px rgba(0,0,0,.9)',
              width: '100%', textAlign: 'center', lineHeight: 1.2, px: .3,
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.title}</Typography>
          </Box>
        ))}
      </Box>

      {/* 页指示点 */}
      <Box sx={{ position: 'absolute', bottom: 120, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: .8 }}>
        <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#fff' }} />
        <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'rgba(255,255,255,.4)' }} />
      </Box>

      {/* 底部 Dock（fixed + left/right 明确 + maxWidth 兜底） */}
      <Box sx={{ position: 'fixed', bottom: 24, left: 14, right: 14, height: 76, borderRadius: '30px',
        maxWidth: 'calc(100vw - 28px)', boxSizing: 'border-box', overflow: 'hidden',
        display: 'flex', alignItems: 'center', justifyContent: 'space-evenly',
        bgcolor: 'rgba(255,255,255,.22)', backdropFilter: 'blur(30px) saturate(1.7)', WebkitBackdropFilter: 'blur(30px) saturate(1.7)',
        border: '1px solid rgba(255,255,255,.32)', boxShadow: '0 10px 34px rgba(0,0,0,.35)' }}>
        {dockApps.map(a => (
          <Box key={a.id} onClick={() => openApp(a.id)} sx={{ cursor: 'pointer', transition: 'transform .15s', '&:active': { transform: 'scale(.88)' } }}>
            <Icon id={a.id} size={52} />
          </Box>
        ))}
      </Box>

      {/* Home 指示条 */}
      <Box sx={{ position: 'fixed', bottom: 8, left: '50%', transform: 'translateX(-50%)', width: 120, height: 4,
        borderRadius: 2, bgcolor: 'rgba(255,255,255,.75)', zIndex: 3 }} />

      {/* 全屏 App */}
      {cfg && (
        <Box key={cfg.id} sx={{
          position: 'fixed', inset: 0, zIndex: 20, display: 'flex', flexDirection: 'column',
          bgcolor: '#f8f7fd',
          animation: closing ? 'mobileAppOut .22s cubic-bezier(.4,0,1,1) forwards' : 'mobileAppIn .26s cubic-bezier(0,0,.2,1) both',
        }}>
          {/* App 顶栏 */}
          <Box sx={{ flex: 'none', height: 52, display: 'flex', alignItems: 'center', gap: 1, px: 1,
            bgcolor: '#fff', borderBottom: '1px solid #eef0f2', position: 'relative' }}>
            <IconButton onClick={closeApp} sx={{ color: BRAND, width: 40, height: 40 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </IconButton>
            <Typography sx={{ fontSize: 15, fontWeight: 700, color: '#202124' }}>{cfg.title}</Typography>
          </Box>
          {/* App 内容 */}
          <Box sx={{ flex: 1, overflowY: 'auto', p: 2, WebkitOverflowScrolling: 'touch' }}>
            {React.createElement(CONTENT[cfg.id])}
          </Box>
        </Box>
      )}
    </Box>
  )
}

/* ============ 主应用 ============ */
export default function App() {
  const liveGH = useLiveGithub(P)
  const readmes = useLiveReadmes(liveGH.repos, READMES)
  const coolapk = useCoolapkLive(COOLAPK_LIVE)
  const isMobile = useIsMobile()
  return (
    <LiveCtx.Provider value={{
      repos: liveGH.repos, github: liveGH.user, readmes,
      coolapk: coolapk.data, coolapkLive: coolapk.live,
      live: liveGH.live, updated: liveGH.updated, loading: liveGH.loading, error: liveGH.error,
    }}>
      {isMobile ? <MobileShell liveGH={liveGH} /> : <AppInner liveGH={liveGH} />}
    </LiveCtx.Provider>
  )
}

function AppInner({ liveGH }) {
  const desktopRef = useRef(null)
  const [clock, setClock] = useState('')
  const [states, setStates] = useState(() => {
    const s = {}
    WINDOWS.forEach(cfg => s[cfg.id] = {
      minimized: false, closed: false, maximized: false, active: cfg.id === 'about',
      x: 0, y: 0, w: 0, h: 0, cfg, z: cfg.z || 10,
    })
    return s
  })
  const [z, setZ] = useState(30)
  const [launcherOpen, setLauncherOpen] = useState(false)
  // Shelf 面板：'quick' | 'calendar' | 'notify' | 'desk' | null
  const [panel, setPanel] = useState(null)
  const [brightness, setBrightness] = useState(72)
  const [volume, setVolume] = useState(45)
  const [wifi, setWifi] = useState(true)
  const [bluetooth, setBluetooth] = useState(true)
  const [desk, setDesk] = useState(1)
  const togglePanel = (p) => setPanel(cur => cur === p ? null : p)
  // 窗口动画状态：open/close/min，200ms 后清除（源码 window_animations.cc）
  const [anims, setAnims] = useState(() => {
    const a = {}; WINDOWS.forEach(c => { if (!c.id.includes('sys') && c.id !== 'trash') a[c.id] = 'open' }); return a
  })
  useEffect(() => {
    const t = setTimeout(() => setAnims({}), 420)
    return () => clearTimeout(t)
  }, [])

  // 平铺布局
  const doLayout = () => {
    const el = desktopRef.current
    if (!el) return
    const W = el.clientWidth, H = el.clientHeight
    setStates(prev => {
      const next = { ...prev }
      WINDOWS.forEach(cfg => {
        next[cfg.id] = {
          ...next[cfg.id],
          x: cfg.x * W, y: cfg.y * H, w: cfg.w * W, h: cfg.h * H,
        }
      })
      return next
    })
  }
  useEffect(() => {
    doLayout()
    const onResize = () => doLayout()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // 时钟
  useEffect(() => {
    const tick = () => {
      const d = new Date()
      setClock(`${d.getMonth() + 1}/${d.getDate()}  ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)
    }
    tick(); const t = setInterval(tick, 10000); return () => clearInterval(t)
  }, [])

  const focus = (id) => {
    setZ(zz => {
      const top = zz + 1
      setStates(prev => {
        const next = {}; Object.keys(prev).forEach(k => next[k] = {
          ...prev[k], active: k === id, z: k === id ? top : prev[k].z
        }); return next
      })
      return top
    })
  }
  const setAnim = (id, a) => { setAnims(prev => ({ ...prev, [id]: a })); setTimeout(() => setAnims(prev => { const n = { ...prev }; delete n[id]; return n }), 210) }
  const open = (id) => {
    setZ(zz => {
      const top = zz + 1
      setStates(prev => {
        const next = {}; Object.keys(prev).forEach(k => next[k] = { ...prev[k], active: k === id });
        next[id] = { ...next[id], minimized: false, closed: false, active: true, z: top }
        return next
      })
      return top
    })
    setAnim(id, 'open')
  }
  const close = (id) => {
    setAnim(id, 'close')
    setTimeout(() => setStates(prev => ({ ...prev, [id]: { ...prev[id], closed: true, active: false } })), 200)
  }
  const min = (id) => {
    setAnim(id, 'min')
    setTimeout(() => setStates(prev => ({ ...prev, [id]: { ...prev[id], minimized: true, active: false } })), 200)
  }
  const max = (id) => setStates(prev => ({ ...prev, [id]: { ...prev[id], maximized: !prev[id].maximized } }))
  // 拖拽/缩放都限制在桌面内，避免窗口被拖出屏幕
  const drag = (id, x, y) => {
    const el = desktopRef.current
    setStates(prev => {
      const s = prev[id]
      const W = el ? el.clientWidth : 9999
      const H = el ? el.clientHeight : 9999
      return { ...prev, [id]: { ...s, x: Math.max(80 - s.w, Math.min(x, W - 80)), y: Math.max(0, Math.min(y, H - 40)) } }
    })
  }
  const resize = (id, w, h) => {
    const el = desktopRef.current
    setStates(prev => {
      const s = prev[id]
      const maxW = el ? el.clientWidth - s.x : w
      const maxH = el ? el.clientHeight - s.y : h
      return { ...prev, [id]: { ...s, w: Math.max(240, Math.min(w, maxW)), h: Math.max(160, Math.min(h, maxH)) } }
    })
  }
  const toggle = (id) => {
    const s = states[id]
    if (s.minimized || s.closed) open(id)
    else if (s.active) min(id)
    else focus(id)
  }

  return (
    <Box sx={{ position: 'fixed', inset: 0, overflow: 'hidden', fontFamily: 'inherit' }}>
      {/* 桌面（130+ 无顶部状态栏，壁纸到顶） */}
      <Box ref={desktopRef} className="os-desktop" sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: '62px' }}>
        {WINDOWS.map(cfg => (
          <Window key={cfg.id} cfg={cfg} state={states[cfg.id]} anim={anims[cfg.id]}
            onFocus={() => focus(cfg.id)} onClose={close} onMin={min} onMax={max} onDrag={drag} onResize={resize} />
        ))}
      </Box>

      {/* Launcher 弹层（左下靶心按钮触发） */}
      <Collapse in={launcherOpen}>
        <Paper elevation={12} sx={{ position: 'fixed', bottom: 70, left: 12, zIndex: 10010, width: 240, p: 1, borderRadius: 3 }}>
          <Typography variant="caption" color="text.secondary" sx={{ px: 1 }}>所有应用</Typography>
          {WINDOWS.map(c => (
            <Box key={c.id} onClick={() => { open(c.id); setLauncherOpen(false) }}
              sx={{ display: 'flex', gap: 1.2, alignItems: 'center', p: .8, borderRadius: 2, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}>
              <AppIcon id={c.id} size={30} radius={9} />
              <Typography variant="body2">{c.title}</Typography>
            </Box>
          ))}
        </Paper>
      </Collapse>

      {/* 底部 Shelf — 源码 ash/shelf/shelf_widget.cc：
          高48、圆角=size/2(药丸)、几乎不透明、blur=30；
          README: navigation(Launcher)在起点、status area(托盘)在另一端、hotseat(Desk+图标)居中 */}
      <Box className="os-shelf" sx={{ position: 'fixed', left: 12, right: 12, bottom: 8, height: 56, zIndex: 10006,
        bgcolor: 'rgba(246,245,251,.96)', backdropFilter: 'blur(30px)', WebkitBackdropFilter: 'blur(30px)',
        borderRadius: '28px', boxShadow: '0 2px 18px rgba(40,25,80,.15), inset 0 1px 0 rgba(255,255,255,.7)' }}>
        {/* navigation widget：最左靶心 Launcher */}
        <Tooltip title="Launcher">
          <Box onClick={() => setLauncherOpen(o => !o)} sx={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', cursor: 'pointer', display: 'flex' }}>
            <LauncherIcon />
          </Box>
        </Tooltip>

        {/* hotseat widget：Desk 按钮 + app 图标，整组水平居中 */}
        <Box sx={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)',
          display: 'flex', alignItems: 'center', gap: .5 }}>
          {/* Desk 切换器 */}
          <Tooltip title="虚拟桌面">
            <Box onClick={() => togglePanel('desk')} sx={{ px: 2, py: 1, mr: 1, borderRadius: '18px', cursor: 'pointer', bgcolor: panel === 'desk' ? BRAND_BG : 'rgba(255,255,255,.8)', '&:hover': { bgcolor: BRAND_BG } }}>
              <Typography sx={{ fontSize: 13, fontWeight: 600, color: panel === 'desk' ? BRAND : '#3c4043' }}>Desk {desk}</Typography>
            </Box>
          </Tooltip>
          {/* app 图标 — 尺寸/指示条按 shelf_app_button.cc：icon 44px，running=6px灰/active=12px深，粗2圆头 */}
          {WINDOWS.map((c, i) => {
            const s = states[c.id]
            const running = !s.minimized && !s.closed
            const active = s.active && running
            return <Tooltip title={c.title} key={c.id}>
              <Box className="cos-app-icon" onClick={() => toggle(c.id)} sx={{ position: 'relative', width: 48, height: 52, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <AppIcon id={c.id} size={44} />
                <Box sx={{ position: 'absolute', bottom: 1, height: 2, borderRadius: 2,
                  width: active ? 12 : 6, bgcolor: active ? '#3c4043' : '#9aa0a6',
                  opacity: running ? 1 : 0, transition: 'width .25s, background .25s' }} />
              </Box>
            </Tooltip>
          })}
        </Box>

        {/* status area widget：最右托盘（白色胶囊分段） */}
        <Box sx={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
          display: 'flex', alignItems: 'center', gap: 1, px: 1, py: .5, borderRadius: '18px', bgcolor: 'rgba(255,255,255,.85)', color: '#3c4043' }}>
          {/* 通知中心 */}
          <Tooltip title="通知">
            <Box onClick={() => togglePanel('notify')} sx={{ position: 'relative', fontSize: 16, mx: .5, cursor: 'pointer' }}>▣
              <Box sx={{ position: 'absolute', top: -6, right: -8, width: 17, height: 17, borderRadius: '50%', bgcolor: panel==='notify'?BRAND:'#3c4043', color: '#fff', fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>1</Box>
            </Box>
          </Tooltip>
          {/* 日历 */}
          <Tooltip title="日期和时间">
            <Box onClick={() => togglePanel('calendar')} sx={{ px: 1.5, py: .3, borderRadius: '14px', cursor: 'pointer', '&:hover': { bgcolor: 'rgba(255,255,255,.7)' } }}>
              <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</Typography>
            </Box>
          </Tooltip>
          {/* 快捷设置 */}
          <Tooltip title="快捷设置">
            <Box onClick={() => togglePanel('quick')} sx={{ px: 1.5, py: .3, borderRadius: '14px', display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer', '&:hover': { bgcolor: 'rgba(255,255,255,.7)' } }}>
              <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{clock.split('  ')[1]}</Typography>
              <Box sx={{ fontSize: 13 }}>▼</Box><Box sx={{ fontSize: 13 }}>♁</Box><Box sx={{ fontSize: 13 }}>🤖</Box>
            </Box>
          </Tooltip>
        </Box>
      </Box>

      {/* ===== Shelf 浮层面板 ===== */}
      {/* 快捷设置 */}
      <Collapse in={panel === 'quick'} unmountOnExit>
        <Paper elevation={16} sx={{ position: 'fixed', right: 16, bottom: 74, zIndex: 10010, width: 320, p: 2.5,
          borderRadius: '20px', bgcolor: 'rgba(252,251,255,.97)', backdropFilter: 'blur(30px)', border: '1px solid rgba(255,255,255,.7)' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 700 }}>快捷设置</Typography>
            <Typography sx={{ fontSize: 11, color: '#80868b' }}>{clock.split('  ')[1]}</Typography>
          </Box>
          {/* 开关组 */}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 1, mb: 2.5 }}>
            {[
              { label: 'Wi-Fi', on: wifi, set: setWifi, ic: '📶' },
              { label: '蓝牙', on: bluetooth, set: setBluetooth, ic: '🔵' },
              { label: '勿扰', on: false, set: () => {}, ic: '🌙' },
            ].map(t => (
              <Box key={t.label} onClick={() => t.set(!t.on)} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: .6, p: 1, borderRadius: 3, cursor: 'pointer',
                bgcolor: t.on ? BRAND_BG : '#f1f3f4', transition: 'background .15s' }}>
                <Box sx={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, bgcolor: t.on ? BRAND : '#fff', color: '#fff' }}>{t.ic}</Box>
                <Typography sx={{ fontSize: 10.5, color: t.on ? BRAND : '#5f6368', fontWeight: 600 }}>{t.label}</Typography>
              </Box>
            ))}
          </Box>
          {/* 亮度 */}
          <Box sx={{ mb: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: .5 }}>
              <Typography sx={{ fontSize: 11.5, color: '#3c4043' }}>☀ 亮度</Typography>
              <Typography sx={{ fontSize: 11, color: '#80868b' }}>{brightness}%</Typography>
            </Box>
            <Slider value={brightness} onChange={(e, v) => setBrightness(v)} sx={{ color: BRAND, py: .5 }} />
          </Box>
          {/* 音量 */}
          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: .5 }}>
              <Typography sx={{ fontSize: 11.5, color: '#3c4043' }}>🔊 音量</Typography>
              <Typography sx={{ fontSize: 11, color: '#80868b' }}>{volume}%</Typography>
            </Box>
            <Slider value={volume} onChange={(e, v) => setVolume(v)} sx={{ color: BRAND, py: .5 }} />
          </Box>
        </Paper>
      </Collapse>

      {/* 日历 */}
      <Collapse in={panel === 'calendar'} unmountOnExit>
        <Paper elevation={16} sx={{ position: 'fixed', right: 16, bottom: 74, zIndex: 10010, width: 280, p: 2.5, borderRadius: '20px', bgcolor: 'rgba(252,251,255,.97)', backdropFilter: 'blur(30px)' }}>
          <Typography sx={{ fontSize: 14, fontWeight: 700, mb: .3 }}>{new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' })}</Typography>
          <Typography sx={{ fontSize: 11, color: '#80868b', mb: 2 }}>{clock.split('  ')[1]}</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: .4, textAlign: 'center' }}>
            {['日','一','二','三','四','五','六'].map(d => <Typography key={d} sx={{ fontSize: 10, color: '#9aa0a6', py: .5 }}>{d}</Typography>)}
            {(() => {
              const d = new Date(), y = d.getFullYear(), m = d.getMonth()
              const first = new Date(y, m, 1).getDay(), days = new Date(y, m+1, 0).getDate()
              const cells = []
              for (let i = 0; i < first; i++) cells.push(<Box key={'e'+i} />)
              for (let i = 1; i <= days; i++) cells.push(
                <Box key={i} sx={{ py: .6, borderRadius: '50%', fontSize: 10.5, bgcolor: i === d.getDate() ? BRAND : 'transparent', color: i === d.getDate() ? '#fff' : '#3c4043', fontWeight: i === d.getDate() ? 700 : 400 }}>{i}</Box>
              )
              return cells
            })()}
          </Box>
        </Paper>
      </Collapse>

      {/* 通知中心 */}
      <Collapse in={panel === 'notify'} unmountOnExit>
        <Paper elevation={16} sx={{ position: 'fixed', right: 16, bottom: 74, zIndex: 10010, width: 300, p: 0, borderRadius: '20px', bgcolor: 'rgba(252,251,255,.97)', backdropFilter: 'blur(30px)', overflow: 'hidden' }}>
          <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #eef0f2' }}>
            <Typography sx={{ fontSize: 14, fontWeight: 700 }}>通知</Typography>
            <Typography sx={{ fontSize: 11, color: BRAND }}>全部清除</Typography>
          </Box>
          <Box sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', gap: 1.2, p: 1.5, borderRadius: 3, bgcolor: BRAND_BG }}>
              <Box sx={{ width: 34, height: 34, borderRadius: '10px', bgcolor: BRAND, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, flexShrink: 0 }}>💚</Box>
              <Box>
                <Typography sx={{ fontSize: 12, fontWeight: 700 }}>酷安 · NekoNemo</Typography>
                <Typography sx={{ fontSize: 11, color: '#5f6368', mt: .3, lineHeight: 1.5 }}>要加入伟大的柯林斯家族吗，随时欢迎~</Typography>
                <Typography sx={{ fontSize: 10, color: '#9aa0a6', mt: .5 }}>刚刚</Typography>
              </Box>
            </Box>
            <Typography sx={{ fontSize: 11, color: '#9aa0a6', textAlign: 'center', mt: 2 }}>没有更多通知了</Typography>
          </Box>
        </Paper>
      </Collapse>

      {/* 虚拟桌面切换器 */}
      <Collapse in={panel === 'desk'} unmountOnExit>
        <Paper elevation={16} sx={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', bottom: 74, zIndex: 10010, width: 420, p: 2, borderRadius: '20px', bgcolor: 'rgba(252,251,255,.97)', backdropFilter: 'blur(30px)' }}>
          <Typography sx={{ fontSize: 13, fontWeight: 700, mb: 1.5, textAlign: 'center' }}>虚拟桌面</Typography>
          <Box sx={{ display: 'flex', gap: 1.2 }}>
            {[1, 2, 3, 4].map(n => (
              <Box key={n} onClick={() => { setDesk(n); setPanel(null) }} sx={{ flex: 1, cursor: 'pointer' }}>
                <Box sx={{ height: 72, borderRadius: 3, border: `2px solid ${desk === n ? BRAND : '#dadce0'}`, bgcolor: desk === n ? BRAND_BG : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'border-color .2s, background .2s' }}>
                  <Typography sx={{ fontSize: 26, fontWeight: 700, color: desk === n ? BRAND : '#bdc1c6' }}>{n}</Typography>
                </Box>
                <Typography sx={{ fontSize: 10.5, color: desk === n ? BRAND : '#80868b', textAlign: 'center', mt: .5, fontWeight: desk === n ? 700 : 400 }}>Desk {n}</Typography>
              </Box>
            ))}
          </Box>
        </Paper>
      </Collapse>

      {/* 点击外部关闭面板 */}
      {panel && <Box onClick={() => setPanel(null)} sx={{ position: 'fixed', inset: 0, zIndex: 10003 }} />}
    </Box>
  )
}
