import { useState } from 'react';
import { Alert, Box, Button, Card, Chip, CircularProgress, Divider, Stack, TextField, Typography } from '@mui/material';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import { Navigate } from 'react-router-dom';
import { useDemoAuth } from '../auth/DemoAuthContext';
import { dataMode } from '../data/repositoryProvider';

export function LoginPage() {
  const { session, initializing, login } = useDemoAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  if (initializing) return <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><CircularProgress /></Box>;
  if (session) return <Navigate to="/dashboard" replace />;
  const fillAccount = (nextEmail: string, nextPassword: string) => { setEmail(nextEmail); setPassword(nextPassword); setError(false); };
  const fillDemo = () => fillAccount('demo@flowops.tw', 'FlowOps2026!');
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setLoading(true); setError(false);
    const ok = await login(email, password); setLoading(false); setError(!ok);
  };
  return <Box sx={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.08fr .92fr' }, bgcolor: '#081524' }}>
    <Box sx={{ display: { xs: 'none', lg: 'flex' }, flexDirection: 'column', justifyContent: 'space-between', p: 7, position: 'relative', overflow: 'hidden', color: '#fff', background: 'radial-gradient(circle at 18% 18%,#233f5f 0,transparent 42%),linear-gradient(145deg,#0b1b2d,#0d1724)' }}>
      <Stack direction="row" alignItems="center" spacing={1.5}><Box sx={{ width: 42, height: 42, borderRadius: 2.5, bgcolor: 'primary.main', display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: 20 }}>F</Box><Box><Typography variant="h6">FlowOps</Typography><Typography variant="caption" sx={{ color: '#7590ad', letterSpacing: '.16em' }}>WAREHOUSE OS</Typography></Box></Stack>
      <Box sx={{ maxWidth: 600, position: 'relative', zIndex: 1 }}>
        <Chip icon={<AutoAwesomeRoundedIcon />} label="OPERATIONS SANDBOX / 2026" sx={{ bgcolor: 'rgba(239,103,89,.13)', color: '#ff9a8e', border: '1px solid rgba(239,103,89,.3)', mb: 3 }} />
        <Typography sx={{ fontSize: 'clamp(46px,5vw,70px)', lineHeight: 1.02, fontWeight: 760, letterSpacing: '-.055em' }}>讓倉儲營運<br /><Box component="span" sx={{ color: '#ef7567' }}>清楚、快速、可控。</Box></Typography>
        <Typography sx={{ color: '#92a6bb', maxWidth: 520, mt: 3, fontSize: 17, lineHeight: 1.8 }}>從即時營運指標到多品項出貨流程，集中管理每一次倉儲決策。</Typography>
      </Box>
      <Stack direction="row" spacing={4} sx={{ color: '#7890a8' }}><Stack direction="row" spacing={1}><ShieldOutlinedIcon /><Typography variant="body2">試用環境</Typography></Stack><Stack direction="row" spacing={1}><Inventory2OutlinedIcon /><Typography variant="body2">{dataMode === 'api' ? '角色隔離沙盒' : '本機資料沙盒'}</Typography></Stack></Stack>
    </Box>
    <Box sx={{ bgcolor: '#f5f6f8', display: 'grid', placeItems: 'center', p: { xs: 2, sm: 5 } }}>
      <Card sx={{ width: '100%', maxWidth: 470, p: { xs: 3, sm: 4.5 }, border: 0, boxShadow: '0 24px 80px rgba(5,18,32,.18)' }}>
        <Box sx={{ display: { lg: 'none' }, mb: 3 }}><Typography variant="h5">FlowOps</Typography></Box>
        <Typography variant="h4">歡迎回來</Typography><Typography color="text.secondary" sx={{ mt: 1, mb: 3.5 }}>登入營運工作區，開始今天的出貨任務。</Typography>
        <Alert severity="info" icon={<AutoAwesomeRoundedIcon />} sx={{ mb: 3, bgcolor: '#eef5ff' }}>
          {dataMode === 'api'
            ? '目前為雲端營運模擬環境；Worker 驗證登入與角色權限，資料存放於隔離的 Cloudflare D1 沙盒。'
            : '目前為本機試用環境，帳號驗證與營運資料皆保存在此瀏覽器。'}
        </Alert>
        {error && <Alert severity="error" sx={{ mb: 2 }}>帳號或密碼不正確，請使用試用帳號。</Alert>}
        <Box component="form" onSubmit={submit}>
          <Stack spacing={2.2}><TextField label="電子信箱" value={email} onChange={(event) => setEmail(event.target.value)} fullWidth required inputProps={{ 'data-testid': 'email' }} /><TextField label="密碼" type="password" value={password} onChange={(event) => setPassword(event.target.value)} fullWidth required inputProps={{ 'data-testid': 'password' }} /><Button type="submit" variant="contained" size="large" disabled={loading}>{loading ? <CircularProgress size={22} color="inherit" /> : '登入工作區'}</Button></Stack>
        </Box>
        <Divider sx={{ my: 3 }}>或</Divider>
        <Button onClick={fillDemo} variant="outlined" fullWidth startIcon={<AutoAwesomeRoundedIcon />}>填入試用帳號</Button>
        {dataMode === 'api' && <Stack direction="row" spacing={1} mt={1.2}><Button size="small" fullWidth onClick={() => fillAccount('inventory@flowops.tw', 'Stock2026!')}>庫存人員</Button><Button size="small" fullWidth onClick={() => fillAccount('orders@flowops.tw', 'Orders2026!')}>訂單人員</Button><Button size="small" fullWidth onClick={() => fillAccount('viewer@flowops.tw', 'View2026!')}>主管唯讀</Button></Stack>}
        <Typography variant="caption" color="text.secondary" display="block" textAlign="center" mt={2.5}>請勿輸入真實帳號或個人資料</Typography>
      </Card>
    </Box>
  </Box>;
}
