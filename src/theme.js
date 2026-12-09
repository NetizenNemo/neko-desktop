import { createTheme } from '@mui/material/styles'
import palette from './palette.json'

// Material 3 主题：主色由壁纸经 _color2.py 提取（紫桶 #9551b5）
const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: palette.primary,
      light: palette.primaryLight,
      dark: palette.primary,
      contrastText: '#fff',
    },
    secondary: { main: '#5f6368' },
    background: { default: '#f8f9fa', paper: '#ffffff' },
    text: { primary: '#202124', secondary: '#5f6368' },
    divider: '#dadce0',
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: '"Google Sans", "Segoe UI", "PingFang SC", "Microsoft YaHei", Roboto, sans-serif',
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiButton: { styleOverrides: { root: { borderRadius: 18 } } },
    MuiChip: { styleOverrides: { root: { borderRadius: 8 } } },
  },
})

export default theme
