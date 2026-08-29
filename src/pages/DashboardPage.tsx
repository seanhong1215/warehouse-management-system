import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, alpha, Box, Button, Card, CardContent, Chip, Grid, IconButton, LinearProgress, MenuItem, Skeleton, Stack, TextField, Tooltip as MuiTooltip, Typography } from '@mui/material';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import MoveToInboxRoundedIcon from '@mui/icons-material/MoveToInboxRounded';
import PendingActionsRoundedIcon from '@mui/icons-material/PendingActionsRounded';
import ProductionQuantityLimitsRoundedIcon from '@mui/icons-material/ProductionQuantityLimitsRounded';
import RouteRoundedIcon from '@mui/icons-material/RouteRounded';
import ReportProblemRoundedIcon from '@mui/icons-material/ReportProblemRounded';
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded';
import ArrowDownwardRoundedIcon from '@mui/icons-material/ArrowDownwardRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import ReplayRoundedIcon from '@mui/icons-material/ReplayRounded';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { repositories } from '../data/repositoryProvider';
import { useDemoAuth } from '../auth/DemoAuthContext';

const metricIcons = [LocalShippingRoundedIcon, MoveToInboxRoundedIcon, PendingActionsRoundedIcon, ProductionQuantityLimitsRoundedIcon, RouteRoundedIcon, ReportProblemRoundedIcon];
const toneColor = { accent: '#eb6759', blue: '#4e7ce8', amber: '#e9a23b', red: '#d8515c', purple: '#8268d9', green: '#27a38b' };

function ChartCard({ title, eyebrow, children, action }: { title: string; eyebrow: string; children: React.ReactNode; action?: React.ReactNode }) {
  return <Card sx={{ height: '100%' }}><CardContent sx={{ p: 2.6, '&:last-child': { pb: 2.6 } }}><Stack direction="row" alignItems="flex-start" mb={2.2}><Box><Typography variant="overline" sx={{ color: 'text.secondary', letterSpacing: '.1em', lineHeight: 1 }}>{eyebrow}</Typography><Typography variant="h6" mt={.5}>{title}</Typography></Box>{action && <Box sx={{ ml: 'auto' }}>{action}</Box>}</Stack>{children}</CardContent></Card>;
}

export function DashboardPage() {
  const { can } = useDemoAuth();
  const queryClient = useQueryClient();
  const [range, setRange] = useState('7d');
  const summary = useQuery({ queryKey: ['dashboard'], queryFn: () => repositories.dashboard.getSummary() });
  const reset = useMutation({ mutationFn: () => repositories.shipments.resetDemo(), onSuccess: async () => { await Promise.all(['dashboard', 'inventory', 'orders', 'exceptions'].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))); } });
  if (summary.isLoading) return <Box sx={{ p: { xs: 2, md: 3.5 } }}><Skeleton width={260} height={56} /><Grid container spacing={2} mt={1}>{Array.from({ length: 6 }).map((_, index) => <Grid key={index} size={{ xs: 12, sm: 6, xl: 2 }}><Skeleton variant="rounded" height={150} /></Grid>)}</Grid><Skeleton variant="rounded" height={360} sx={{ mt: 3 }} /></Box>;
  if (summary.isError || !summary.data) return <Box sx={{ p: 4 }}><Alert severity="error" action={<Button onClick={() => summary.refetch()}>重新載入</Button>}>營運資料載入失敗，請稍後重試。</Alert></Box>;
  const data = summary.data;
  return <Box sx={{ p: { xs: 2, md: 3.5 }, maxWidth: 1720, mx: 'auto' }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'flex-end' }} spacing={2} mb={3}>
      <Box><Typography variant="overline" color="primary" fontWeight={800} letterSpacing=".12em">LIVE OPERATIONS</Typography><Typography variant="h4">倉儲營運總覽</Typography><Typography color="text.secondary" mt={.7}>掌握今日流量、庫存健康度與最後一哩配送表現。</Typography></Box>
      <Stack direction="row" spacing={1} sx={{ ml: { sm: 'auto' } }}><TextField select value={range} onChange={(event) => setRange(event.target.value)} sx={{ width: 130 }} aria-label="日期範圍"><MenuItem value="7d">最近 7 天</MenuItem><MenuItem value="30d">最近 30 天</MenuItem></TextField>{can('admin') && <MuiTooltip title="重置試用資料"><span><IconButton onClick={() => reset.mutate()} disabled={reset.isPending} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2 }} aria-label="重置試用資料"><ReplayRoundedIcon /></IconButton></span></MuiTooltip>}<IconButton onClick={() => summary.refetch()} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2 }} aria-label="重新整理"><RefreshRoundedIcon /></IconButton></Stack>
    </Stack>

    <Grid container spacing={2}>
      {data.metrics.map((metric, index) => {
        const Icon = metricIcons[index] ?? LocalShippingRoundedIcon;
        const color = toneColor[metric.tone];
        const positive = metric.delta >= 0;
        return <Grid key={metric.id} size={{ xs: 12, sm: 6, lg: 4, xl: 2 }}><Card sx={{ height: 154, position: 'relative', overflow: 'hidden' }}><Box sx={{ position: 'absolute', inset: 'auto -30px -50px auto', width: 110, height: 110, borderRadius: '50%', bgcolor: alpha(color, .08) }} /><CardContent sx={{ p: 2.3 }}><Stack direction="row" justifyContent="space-between"><Box sx={{ width: 40, height: 40, borderRadius: 2.2, display: 'grid', placeItems: 'center', bgcolor: alpha(color, .1), color }}><Icon fontSize="small" /></Box><Chip size="small" icon={positive ? <ArrowUpwardRoundedIcon /> : <ArrowDownwardRoundedIcon />} label={`${Math.abs(metric.delta)}%`} sx={{ bgcolor: alpha(positive ? '#249b82' : '#d8515c', .1), color: positive ? '#167d69' : '#b43f48', '& .MuiChip-icon': { color: 'inherit', fontSize: 14 } }} /></Stack><Stack direction="row" alignItems="baseline" spacing={.7} mt={1.5}><Typography variant="h5">{metric.value.toLocaleString()}</Typography><Typography variant="caption" color="text.secondary">{metric.unit}</Typography></Stack><Typography variant="body2" color="text.secondary" mt={.3}>{metric.label}</Typography></CardContent></Card></Grid>;
      })}
    </Grid>

    <Grid container spacing={2.2} mt={.2}>
      <Grid size={{ xs: 12, xl: 8 }}><ChartCard title="每日出入庫量" eyebrow="FLOW OVERVIEW" action={<Stack direction="row" spacing={2}><Typography variant="caption" color="primary">● 出貨</Typography><Typography variant="caption" color="#4e7ce8">● 入庫</Typography></Stack>}><Box sx={{ height: 310 }}><ResponsiveContainer width="100%" height="100%"><AreaChart data={data.outboundTrend} margin={{ left: -16, right: 12 }}><defs><linearGradient id="outbound" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#eb6759" stopOpacity={.3} /><stop offset="1" stopColor="#eb6759" stopOpacity={0} /></linearGradient><linearGradient id="inbound" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4e7ce8" stopOpacity={.2} /><stop offset="1" stopColor="#4e7ce8" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="#edf0f4" /><XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: '#8490a0', fontSize: 12 }} /><YAxis tickLine={false} axisLine={false} tick={{ fill: '#8490a0', fontSize: 12 }} /><Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e7eaf0' }} /><Area type="monotone" dataKey="outbound" name="出貨" stroke="#eb6759" strokeWidth={2.5} fill="url(#outbound)" /><Area type="monotone" dataKey="inbound" name="入庫" stroke="#4e7ce8" strokeWidth={2} fill="url(#inbound)" /></AreaChart></ResponsiveContainer></Box></ChartCard></Grid>
      <Grid size={{ xs: 12, xl: 4 }}><ChartCard title="物流方式分布" eyebrow="DELIVERY MIX"><Box sx={{ height: 210 }}><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data.logisticsDistribution} dataKey="value" nameKey="name" innerRadius={62} outerRadius={88} paddingAngle={5}>{data.logisticsDistribution.map((item) => <Cell key={item.name} fill={item.color} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></Box><Stack spacing={1.2}>{data.logisticsDistribution.map((item) => <Stack key={item.name} direction="row" alignItems="center"><Box sx={{ width: 8, height: 8, borderRadius: 1, bgcolor: item.color, mr: 1 }} /><Typography variant="body2">{item.name}</Typography><Typography variant="body2" fontWeight={800} ml="auto">{item.value}%</Typography></Stack>)}</Stack></ChartCard></Grid>

      <Grid size={{ xs: 12, md: 6, xl: 4 }}><ChartCard title="倉庫庫存分布" eyebrow="CAPACITY"><Stack spacing={2.2} sx={{ minHeight: 235 }}>{data.warehouseDistribution.map((item) => <Box key={item.name}><Stack direction="row" mb={.8}><Typography variant="body2" fontWeight={700}>{item.name}</Typography><Typography variant="caption" color="text.secondary" ml="auto">{item.value.toLocaleString()} 件・{item.capacity}%</Typography></Stack><LinearProgress variant="determinate" value={item.capacity} sx={{ height: 9, borderRadius: 4, bgcolor: '#edf0f3', '& .MuiLinearProgress-bar': { borderRadius: 4, bgcolor: item.capacity > 72 ? '#eb6759' : '#284d73' } }} /></Box>)}</Stack></ChartCard></Grid>
      <Grid size={{ xs: 12, md: 6, xl: 4 }}><ChartCard title="區域配送量" eyebrow="REGIONAL"><Box sx={{ height: 235 }}><ResponsiveContainer width="100%" height="100%"><BarChart data={data.regionalDelivery} margin={{ left: -20 }}><CartesianGrid vertical={false} stroke="#edf0f4" /><XAxis dataKey="region" axisLine={false} tickLine={false} /><YAxis axisLine={false} tickLine={false} /><Tooltip /><Bar dataKey="amount" name="配送量" fill="#284d73" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></Box></ChartCard></Grid>
      <Grid size={{ xs: 12, md: 6, xl: 4 }}><ChartCard title="退貨率趨勢" eyebrow="RETURN RATE"><Box sx={{ height: 235 }}><ResponsiveContainer width="100%" height="100%"><AreaChart data={data.returnRate} margin={{ left: -26 }}><CartesianGrid vertical={false} stroke="#edf0f4" /><XAxis dataKey="month" axisLine={false} tickLine={false} /><YAxis axisLine={false} tickLine={false} unit="%" /><Tooltip /><Area type="monotone" dataKey="rate" name="退貨率" stroke="#27a38b" strokeWidth={2.5} fill="#27a38b20" /></AreaChart></ResponsiveContainer></Box></ChartCard></Grid>
      <Grid size={{ xs: 12 }}><ChartCard title="配送時效達成" eyebrow="DELIVERY PERFORMANCE"><Box sx={{ height: 230 }}><ResponsiveContainer width="100%" height="100%"><ComposedChart data={data.deliveryPerformance} layout="vertical" margin={{ left: 10, right: 20 }}><CartesianGrid horizontal={false} stroke="#edf0f4" /><XAxis type="number" unit="h" axisLine={false} tickLine={false} /><YAxis dataKey="method" type="category" axisLine={false} tickLine={false} width={50} /><Tooltip /><Legend /><Bar dataKey="hours" name="實際時效" fill="#eb6759" radius={[0, 6, 6, 0]} barSize={20} /><Line dataKey="target" name="目標時效" stroke="#17324e" strokeWidth={2} /></ComposedChart></ResponsiveContainer></Box></ChartCard></Grid>
    </Grid>
  </Box>;
}
