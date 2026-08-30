import { useState, type ReactNode } from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { Box, Button, Chip, Divider, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Stack, Typography, useMediaQuery, useTheme } from '@mui/material';
import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import Inventory2RoundedIcon from '@mui/icons-material/Inventory2Rounded';
import AssignmentRoundedIcon from '@mui/icons-material/AssignmentRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import SettingsSuggestRoundedIcon from '@mui/icons-material/SettingsSuggestRounded';
import PrecisionManufacturingRoundedIcon from '@mui/icons-material/PrecisionManufacturingRounded';
import { useDemoAuth } from '../auth/DemoAuthContext';
import { dataMode } from '../data/repositoryProvider';

const drawerWidth = 248;
const items = [
  { label: '營運總覽', path: '/dashboard', icon: <DashboardRoundedIcon /> },
  { label: '出貨作業', path: '/shipments/new', icon: <LocalShippingRoundedIcon />, writeRole: 'orders' as const },
  { label: '庫存管理', path: '/inventory', icon: <Inventory2RoundedIcon /> },
  { label: '自動化作業', path: '/automation', icon: <PrecisionManufacturingRoundedIcon /> },
  { label: '訂單中心', path: '/orders', icon: <AssignmentRoundedIcon /> },
  { label: '異常追蹤', path: '/exceptions', icon: <ErrorOutlineRoundedIcon /> },
  { label: '系統狀態', path: '/system', icon: <SettingsSuggestRoundedIcon /> },
];

const roleLabels = { admin: '管理員', inventory: '庫存人員', orders: '訂單人員', viewer: '主管唯讀' };

export function AppShell({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('lg'));
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const { logout, session, can } = useDemoAuth();
  const dateLabel = new Intl.DateTimeFormat('zh-TW', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date());
  const drawer = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', background: '#0c1827', color: '#dce6f3' }}>
      <Stack direction="row" alignItems="center" spacing={1.4} sx={{ px: 2.5, height: 76 }}>
        <Box sx={{ width: 34, height: 34, borderRadius: 2, display: 'grid', placeItems: 'center', background: 'linear-gradient(145deg,#f48272,#dc554c)', fontWeight: 900 }}>F</Box>
        <Box><Typography fontWeight={800} letterSpacing="-.02em">FlowOps</Typography><Typography variant="caption" sx={{ color: '#7790ab' }}>WAREHOUSE OS</Typography></Box>
      </Stack>
      <Divider sx={{ borderColor: '#1a2b3e' }} />
      <Typography variant="overline" sx={{ px: 2.5, pt: 2.5, color: '#68809a', letterSpacing: '.12em' }}>WORKSPACE</Typography>
      <List sx={{ px: 1.5, pt: 1 }}>
        {items.filter((item) => !item.writeRole || can(item.writeRole)).map((item) => {
          const selected = location.pathname === item.path || (item.path !== '/dashboard' && location.pathname.startsWith(`${item.path}/`));
          return <ListItemButton key={item.path} component={RouterLink} to={item.path} selected={selected} onClick={() => setOpen(false)} sx={{ mb: .5, borderRadius: 2, color: '#9cafc4', '&.Mui-selected': { background: '#1a2b3d', color: '#fff', '&:hover': { background: '#1a2b3d' } } }}>
            <ListItemIcon sx={{ color: 'inherit', minWidth: 39 }}>{item.icon}</ListItemIcon><ListItemText primary={item.label} primaryTypographyProps={{ fontSize: 14, fontWeight: 650 }} />
          </ListItemButton>;
        })}
      </List>
      <Box sx={{ mt: 'auto', p: 2 }}>
        <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: '#132338', border: '1px solid #203650' }}>
          <Typography variant="caption" sx={{ color: '#6f8aa6' }}>{dataMode === 'api' ? 'CLOUDFLARE SANDBOX' : 'LOCAL WORKSPACE'}</Typography>
          <Typography variant="body2" fontWeight={700} mt={.4}>{session?.displayName}</Typography>
          {session && <Chip size="small" label={roleLabels[session.role]} sx={{ mt: 1, bgcolor: '#203650', color: '#b9c9da' }} />}
          <Button onClick={logout} startIcon={<LogoutRoundedIcon />} size="small" sx={{ color: '#8ba0b6', mt: 1, px: 0 }}>登出系統</Button>
        </Box>
      </Box>
    </Box>
  );
  return <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
    {desktop ? <Drawer variant="permanent" sx={{ width: drawerWidth, '& .MuiDrawer-paper': { width: drawerWidth, border: 0 } }}>{drawer}</Drawer> : <Drawer open={open} onClose={() => setOpen(false)} sx={{ '& .MuiDrawer-paper': { width: drawerWidth } }}>{drawer}</Drawer>}
    <Box component="main" sx={{ ml: desktop ? `${drawerWidth}px` : 0, minHeight: '100vh' }}>
      <Box component="header" sx={{ height: 70, px: { xs: 2, md: 3.5 }, bgcolor: 'rgba(255,255,255,.92)', borderBottom: '1px solid', borderColor: 'divider', display: 'flex', alignItems: 'center', position: 'sticky', top: 0, zIndex: 20, backdropFilter: 'blur(12px)' }}>
        {!desktop && <IconButton onClick={() => setOpen(true)} sx={{ mr: 1 }} aria-label="開啟選單"><MenuRoundedIcon /></IconButton>}
        <Box><Typography variant="caption" color="text.secondary">{dateLabel}</Typography><Typography fontWeight={750} fontSize={15}>營運控制中心</Typography></Box>
        {can('orders') && <Button component={RouterLink} to="/shipments/new" startIcon={<AddRoundedIcon />} variant="contained" sx={{ ml: 'auto' }}>建立出貨單</Button>}
      </Box>
      {children}
    </Box>
  </Box>;
}
