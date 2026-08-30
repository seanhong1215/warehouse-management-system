import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Card, CardContent, Chip, Grid, Skeleton, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import { repositories } from '../data/repositoryProvider';
import { useDemoAuth } from '../auth/DemoAuthContext';

const roleLabels = { admin: '管理員', inventory: '庫存人員', orders: '訂單人員', viewer: '主管唯讀' };

export function SystemPage() {
  const { can } = useDemoAuth();
  const status = useQuery({ queryKey: ['system-status'], queryFn: () => repositories.system.getStatus(), refetchInterval: 60_000 });
  const audit = useQuery({ queryKey: ['audit'], queryFn: () => repositories.system.getAuditLogs(50), enabled: can('viewer') });

  if (status.isLoading) return <Box p={4}><Skeleton variant="rounded" height={240} /></Box>;
  if (!status.data) return <Box p={4}><Alert severity="error">系統狀態載入失敗。</Alert></Box>;
  const item = status.data;
  return <Box sx={{ p: { xs: 2, md: 3.5 }, maxWidth: 1500, mx: 'auto' }}>
    <Box mb={3}><Typography variant="overline" color="primary" fontWeight={800}>SYSTEM OPERATIONS</Typography><Typography variant="h4">系統營運狀態</Typography><Typography color="text.secondary" mt={.6}>確認部署環境、資料庫連線、版本及操作稽核。</Typography></Box>
    <Grid container spacing={2} mb={3}>
      {[
        ['服務狀態', item.ok ? '正常' : '異常'],
        ['執行環境', item.environment.toUpperCase()],
        ['部署版本', item.version],
        ['稽核筆數', `${item.auditCount} 筆`],
      ].map(([label, value]) => <Grid key={label} size={{ xs: 12, sm: 6, lg: 3 }}><Card><CardContent><Typography color="text.secondary" variant="body2">{label}</Typography><Stack direction="row" alignItems="center" spacing={1} mt={1}><CheckCircleRoundedIcon color="success" fontSize="small" /><Typography variant="h6">{value}</Typography></Stack></CardContent></Card></Grid>)}
    </Grid>
    <Card sx={{ mb: 3 }}><CardContent><Stack direction={{ xs: 'column', md: 'row' }} spacing={3}><Box><Typography variant="caption" color="text.secondary">資料庫</Typography><Typography fontWeight={750}>Cloudflare D1・{item.database}</Typography></Box><Box><Typography variant="caption" color="text.secondary">伺服器時間</Typography><Typography fontWeight={750}>{new Date(item.serverTime).toLocaleString('zh-TW')}</Typography></Box><Box><Typography variant="caption" color="text.secondary">沙盒到期</Typography><Typography fontWeight={750}>{item.sandboxExpiresAt ? new Date(item.sandboxExpiresAt).toLocaleString('zh-TW') : '本機工作區'}</Typography></Box></Stack></CardContent></Card>
    {can('viewer') ? <Card><CardContent><Stack direction="row" alignItems="center" mb={2}><Box><Typography variant="h6">操作稽核</Typography><Typography variant="body2" color="text.secondary">最近 50 筆資料異動，僅管理員與主管可檢視。</Typography></Box><Chip label="AUDIT LOG" color="primary" variant="outlined" sx={{ ml: 'auto' }} /></Stack><TableContainer><Table size="small"><TableHead><TableRow><TableCell>時間</TableCell><TableCell>操作者</TableCell><TableCell>角色</TableCell><TableCell>動作</TableCell><TableCell>Request ID</TableCell><TableCell align="right">狀態</TableCell></TableRow></TableHead><TableBody>{(audit.data ?? []).map((row) => <TableRow key={row.id}><TableCell>{new Date(row.createdAt).toLocaleString('zh-TW')}</TableCell><TableCell>{row.actorName}</TableCell><TableCell>{roleLabels[row.actorRole]}</TableCell><TableCell><Typography variant="body2" fontWeight={700}>{row.action}</Typography><Typography variant="caption" color="text.secondary">{row.resource}</Typography></TableCell><TableCell><Typography variant="caption" sx={{ fontFamily: 'monospace' }}>{row.requestId.slice(0, 12)}…</Typography></TableCell><TableCell align="right">{row.statusCode}</TableCell></TableRow>)}</TableBody></Table></TableContainer>{!audit.data?.length && <Typography color="text.secondary" textAlign="center" py={4}>尚無操作紀錄。</Typography>}</CardContent></Card> : <Alert severity="info">操作稽核僅開放管理員與主管唯讀角色。</Alert>}
  </Box>;
}
