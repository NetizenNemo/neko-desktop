import React from 'react'
import { Box } from '@mui/material'
import PersonOutline from '@mui/icons-material/PersonOutline'
import FolderOpenOutlined from '@mui/icons-material/FolderOpenOutlined'
import ForumOutlined from '@mui/icons-material/ForumOutlined'
import RocketLaunchOutlined from '@mui/icons-material/RocketLaunchOutlined'
import BuildOutlined from '@mui/icons-material/BuildOutlined'
import MemoryOutlined from '@mui/icons-material/MemoryOutlined'
import PetsOutlined from '@mui/icons-material/PetsOutlined'
import GifBoxOutlined from '@mui/icons-material/GifBoxOutlined'
import AppsOutlined from '@mui/icons-material/AppsOutlined'

/* Material Design 官方线性图标 + 语义色渐变底（统一风格） */

const TINT = {
  about:   ['#8f74ee', '#5b3fd6'],
  files:   ['#6bb6ff', '#1a73e8'],
  coolapk: ['#5fd98a', '#1e9e52'],
  dev:     ['#ffbf5e', '#ef7a2a'],
  skills:  ['#ff9188', '#e04038'],
  sys:     ['#93a7b1', '#526c78'],
  caomao:  ['#ffabcc', '#e5619b'],
  gifs:    ['#84dbf9', '#0b8bc9'],
}

const GLYPH = {
  about:   PersonOutline,
  files:   FolderOpenOutlined,
  coolapk: ForumOutlined,
  dev:     RocketLaunchOutlined,
  skills:  BuildOutlined,
  sys:     MemoryOutlined,
  caomao:  PetsOutlined,
  gifs:    GifBoxOutlined,
}

/** 统一 app 图标：渐变圆角底 + 白色 MD3 线性图标 */
export function AppIcon({ id, size = 44, radius }) {
  const [c1, c2] = TINT[id] || ['#9aa0a6', '#5f6368']
  const Glyph = GLYPH[id] || AppsOutlined
  return (
    <Box sx={{
      width: size, height: size,
      borderRadius: radius != null ? radius : size * 0.28,
      background: `linear-gradient(150deg, ${c1}, ${c2})`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      boxShadow: '0 2px 8px rgba(28,18,58,.28), inset 0 1px 0 rgba(255,255,255,.28)',
      flex: 'none',
    }}>
      <Glyph sx={{ fontSize: size * 0.55, color: '#fff' }} />
    </Box>
  )
}

/** 兼容旧用法：<Ico /> */
export const APP_ICONS = Object.fromEntries(
  Object.keys(GLYPH).map(k => [k, function Icon(props) { return <AppIcon id={k} {...props} /> }])
)

/** ChromeOS 左下角靶心 Launcher */
export function LauncherIcon() {
  return <Box sx={{ width: 36, height: 36 }}><svg width="36" height="36" viewBox="0 0 32 32">
    <circle cx="16" cy="16" r="14" fill="#fff" stroke="#c9c9d0" strokeWidth="1.5" />
    <circle cx="16" cy="16" r="6" fill="#3c4043" /></svg></Box>
}
