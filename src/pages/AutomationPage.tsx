import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  Divider, Grid, LinearProgress, MenuItem, Stack, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import PrecisionManufacturingRoundedIcon from '@mui/icons-material/PrecisionManufacturingRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import ReportProblemRoundedIcon from '@mui/icons-material/ReportProblemRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import { repositories } from '../data/repositoryProvider';
import type { CreateReceiptInput, WarehouseTask } from '../domain/types';
import { useDemoAuth } from '../auth/DemoAuthContext';

const taskLabels = { queued: '等待指派', assigned: '已指派', in_progress: '搬運中', blocked: '設備異常', completed: '已上架' } as const;
const taskColors = { queued: 'default', assigned: 'info', in_progress: 'primary', blocked: 'error', completed: 'success' } as const;
const equipmentLabels = { idle: '待命', busy: '執行中', fault: '故障' } as const;
const initialReceipt: CreateReceiptInput = { warehouseId: 'wh-north', productId: '', quantity: 8, targetLocationId: '', priority: 'normal' };

function nextAction(task: WarehouseTask) {
  if (task.status === 'queued') return '指派 AGV';
  if (task.status === 'assigned') return '開始搬運';
  if (task.status === 'in_progress') return '完成上架';
  return undefined;
}

export function AutomationPage() {
  const { can } = useDemoAuth();
  const queryClient = useQueryClient();
  const overview = useQuery({ queryKey: ['automation'], queryFn: () => repositories.automation.getOverview(), refetchInterval: 15_000 });
  const products = useQuery({ queryKey: ['products'], queryFn: () => repositories.catalog.searchProducts() });
  const warehouses = useQuery({ queryKey: ['warehouses'], queryFn: () => repositories.catalog.getWarehouses() });
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receipt, setReceipt] = useState<CreateReceiptInput>(initialReceipt);
  const refresh = async () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ['automation'] }),
    queryClient.invalidateQueries({ queryKey: ['inventory'] }),
    queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
    queryClient.invalidateQueries({ queryKey: ['orders'] }),
  ]);
  const receiptMutation = useMutation({
    mutationFn: (input: CreateReceiptInput) => repositories.automation.createReceipt(input),
    onSuccess: async () => { setReceiptOpen(false); setReceipt(initialReceipt); await refresh(); },
  });
  const taskMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'advance' | 'fail' }) => action === 'advance' ? repositories.automation.advanceTask(id) : repositories.automation.failTask(id),
    onSuccess: refresh,
  });
  const recoveryMutation = useMutation({ mutationFn: (id: string) => repositories.automation.recoverEquipment(id), onSuccess: refresh });
  const data = overview.data;
  const locationMap = useMemo(() => new Map(data?.locations.map((item) => [item.id, item]) ?? []), [data?.locations]);
  const lpnMap = useMemo(() => new Map(data?.handlingUnits.map((item) => [item.id, item]) ?? []), [data?.handlingUnits]);
  const equipmentMap = useMemo(() => new Map(data?.equipment.map((item) => [item.id, item]) ?? []), [data?.equipment]);
  const rackOptions = data?.locations.filter((item) => item.warehouseId === receipt.warehouseId && item.type === 'rack') ?? [];
  const stats = {
    waiting: data?.tasks.filter((item) => item.status === 'queued').length ?? 0,
    running: data?.tasks.filter((item) => ['assigned', 'in_progress'].includes(item.status)).length ?? 0,
    faults: data?.equipment.filter((item) => item.status === 'fault').length ?? 0,
    lpns: data?.handlingUnits.length ?? 0,
  };
  const mutationError = receiptMutation.error ?? taskMutation.error ?? recoveryMutation.error;

  return <Box sx={{ p: { xs: 2, md: 3.5 }, maxWidth: 1500, mx: 'auto' }}>
    <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'flex-end' }} mb={3}>
      <Box><Typography variant="overline" color="primary" fontWeight={800}>AUTOMATED WAREHOUSE</Typography><Typography variant="h4">自動化倉儲作業</Typography><Typography color="text.secondary" mt={.6}>模擬收貨、LPN、上架任務與 AGV 執行狀態，完成任務後同步庫存與異動紀錄。</Typography></Box>
      {can('inventory') && <Button data-testid="create-receipt" variant="contained" startIcon={<AddRoundedIcon />} onClick={() => setReceiptOpen(true)} sx={{ ml: { md: 'auto' } }}>建立收貨任務</Button>}
    </Stack>
    {mutationError && <Alert severity="error" sx={{ mb: 2 }}>{mutationError instanceof Error ? mutationError.message : '操作失敗'}</Alert>}
    <Grid container spacing={2} mb={3}>{[
      ['等待指派', stats.waiting, '筆'], ['執行中任務', stats.running, '筆'], ['故障設備', stats.faults, '台'], ['LPN 總數', stats.lpns, '組'],
    ].map(([label, value, unit]) => <Grid key={String(label)} size={{ xs: 6, lg: 3 }}><Card><CardContent><Typography color="text.secondary" variant="body2">{label}</Typography><Typography variant="h4" mt={1}>{value} <Typography component="span" variant="caption">{unit}</Typography></Typography></CardContent></Card></Grid>)}</Grid>

    <Grid container spacing={2.5}>
      <Grid size={{ xs: 12, xl: 8 }}><Card><CardContent><Stack direction="row" alignItems="center" mb={2}><Box><Typography variant="h6">上架任務佇列</Typography><Typography variant="body2" color="text.secondary">任務狀態由人工觸發，用於呈現 WES 指派與設備回報流程。</Typography></Box><Chip label={`${data?.tasks.length ?? 0} 筆`} sx={{ ml: 'auto' }} /></Stack><TableContainer><Table size="small"><TableHead><TableRow><TableCell>任務／LPN</TableCell><TableCell>路徑</TableCell><TableCell>設備</TableCell><TableCell>狀態</TableCell><TableCell align="right">操作</TableCell></TableRow></TableHead><TableBody>{data?.tasks.map((task) => {
        const handlingUnit = lpnMap.get(task.handlingUnitId); const equipment = task.equipmentId ? equipmentMap.get(task.equipmentId) : undefined; const action = nextAction(task);
        return <TableRow key={task.id} data-testid={`task-${task.status}`} hover><TableCell><Typography fontWeight={800}>{task.taskNo}</Typography><Typography variant="caption" color="text.secondary">{handlingUnit?.lpn}・{products.data?.find((item) => item.id === handlingUnit?.productId)?.sku} × {handlingUnit?.quantity}</Typography></TableCell><TableCell><Typography variant="body2">{locationMap.get(task.sourceLocationId)?.code}</Typography><Typography variant="caption" color="text.secondary">→ {locationMap.get(task.targetLocationId)?.code}</Typography></TableCell><TableCell>{equipment?.code ?? '尚未指派'}</TableCell><TableCell><Chip size="small" color={taskColors[task.status]} label={taskLabels[task.status]} /></TableCell><TableCell align="right">{can('inventory') && <Stack direction="row" justifyContent="flex-end" spacing={.5}>{action && <Button size="small" variant={task.status === 'in_progress' ? 'contained' : 'outlined'} startIcon={<PlayArrowRoundedIcon />} disabled={taskMutation.isPending} onClick={() => taskMutation.mutate({ id: task.id, action: 'advance' })}>{action}</Button>}{['assigned', 'in_progress'].includes(task.status) && <Button size="small" color="error" startIcon={<ReportProblemRoundedIcon />} disabled={taskMutation.isPending} onClick={() => taskMutation.mutate({ id: task.id, action: 'fail' })}>模擬故障</Button>}</Stack>}</TableCell></TableRow>;
      })}</TableBody></Table></TableContainer>{!data?.tasks.length && <Stack alignItems="center" py={6} spacing={1}><PrecisionManufacturingRoundedIcon color="disabled" sx={{ fontSize: 42 }} /><Typography color="text.secondary">目前沒有自動上架任務。</Typography></Stack>}</CardContent></Card></Grid>
      <Grid size={{ xs: 12, xl: 4 }}><Card><CardContent><Typography variant="h6">設備狀態</Typography><Stack spacing={2} mt={2}>{data?.equipment.map((item) => <Box key={item.id} data-testid={`equipment-${item.status}`} sx={{ border: '1px solid', borderColor: item.status === 'fault' ? 'error.light' : 'divider', borderRadius: 2.5, p: 2 }}><Stack direction="row" alignItems="center"><Box><Typography fontWeight={800}>{item.code}・{item.name}</Typography><Typography variant="caption" color="text.secondary">目前任務：{item.currentTaskId ? data.tasks.find((task) => task.id === item.currentTaskId)?.taskNo : '無'}</Typography></Box><Chip size="small" color={item.status === 'fault' ? 'error' : item.status === 'busy' ? 'primary' : 'success'} label={equipmentLabels[item.status]} sx={{ ml: 'auto' }} /></Stack><Stack direction="row" justifyContent="space-between" mt={2}><Typography variant="caption">電量 {item.battery}%</Typography>{can('inventory') && item.status === 'fault' && <Button size="small" startIcon={<RestartAltRoundedIcon />} disabled={recoveryMutation.isPending} onClick={() => recoveryMutation.mutate(item.id)}>復原設備</Button>}</Stack><LinearProgress variant="determinate" value={item.battery} color={item.battery < 30 ? 'warning' : 'success'} sx={{ mt: .8, height: 7, borderRadius: 4 }} /></Box>)}</Stack></CardContent></Card></Grid>
      <Grid size={{ xs: 12 }}><Card><CardContent><Typography variant="h6">儲位容量</Typography><TableContainer sx={{ mt: 1 }}><Table size="small"><TableHead><TableRow><TableCell>倉庫</TableCell><TableCell>儲位</TableCell><TableCell>區域／類型</TableCell><TableCell align="right">占用量</TableCell><TableCell sx={{ minWidth: 180 }}>容量</TableCell></TableRow></TableHead><TableBody>{data?.locations.filter((item) => item.type === 'rack').map((item) => <TableRow key={item.id}><TableCell>{warehouses.data?.find((warehouse) => warehouse.id === item.warehouseId)?.name}</TableCell><TableCell><Typography fontWeight={750}>{item.code}</Typography></TableCell><TableCell>{item.zone}・貨架</TableCell><TableCell align="right">{item.occupied} / {item.capacity}</TableCell><TableCell><LinearProgress variant="determinate" value={item.capacity ? item.occupied / item.capacity * 100 : 0} sx={{ height: 7, borderRadius: 4 }} /></TableCell></TableRow>)}</TableBody></Table></TableContainer></CardContent></Card></Grid>
    </Grid>

    <Dialog open={receiptOpen} onClose={() => !receiptMutation.isPending && setReceiptOpen(false)} fullWidth maxWidth="md"><DialogTitle>建立收貨與自動上架任務</DialogTitle><DialogContent><Typography color="text.secondary">收貨確認後建立 LPN，貨物先位於收貨月台；AGV 任務完成時才將數量過帳至庫存。</Typography><Divider sx={{ my: 2.5 }} /><Grid container spacing={2.5}><Grid size={{ xs: 12, md: 6 }}><TextField data-testid="receipt-warehouse" fullWidth select label="收貨倉庫" value={receipt.warehouseId} onChange={(event) => setReceipt({ ...receipt, warehouseId: event.target.value, targetLocationId: '' })}>{warehouses.data?.map((item) => <MenuItem key={item.id} value={item.id}>{item.code}・{item.name}</MenuItem>)}</TextField></Grid><Grid size={{ xs: 12, md: 6 }}><TextField data-testid="receipt-product" fullWidth select label="商品 / SKU" value={receipt.productId} onChange={(event) => setReceipt({ ...receipt, productId: event.target.value })}>{products.data?.map((item) => <MenuItem key={item.id} value={item.id}>{item.sku}・{item.name}</MenuItem>)}</TextField></Grid><Grid size={{ xs: 12, md: 4 }}><TextField data-testid="receipt-quantity" fullWidth type="number" label="收貨數量" value={receipt.quantity} inputProps={{ min: 1, max: 120 }} onChange={(event) => setReceipt({ ...receipt, quantity: Number(event.target.value) })} /></Grid><Grid size={{ xs: 12, md: 5 }}><TextField data-testid="receipt-location" fullWidth select label="目標儲位" value={receipt.targetLocationId} onChange={(event) => setReceipt({ ...receipt, targetLocationId: event.target.value })}>{rackOptions.map((item) => <MenuItem key={item.id} value={item.id}>{item.code}・可用 {item.capacity - item.occupied}</MenuItem>)}</TextField></Grid><Grid size={{ xs: 12, md: 3 }}><TextField fullWidth select label="優先級" value={receipt.priority} onChange={(event) => setReceipt({ ...receipt, priority: event.target.value as CreateReceiptInput['priority'] })}><MenuItem value="normal">一般</MenuItem><MenuItem value="high">優先</MenuItem></TextField></Grid></Grid>{receiptMutation.isError && <Alert severity="error" sx={{ mt: 2 }}>{receiptMutation.error instanceof Error ? receiptMutation.error.message : '建立失敗'}</Alert>}</DialogContent><DialogActions><Button onClick={() => setReceiptOpen(false)}>取消</Button><Button data-testid="submit-receipt" variant="contained" disabled={receiptMutation.isPending || !receipt.productId || !receipt.targetLocationId || receipt.quantity < 1} onClick={() => receiptMutation.mutate(receipt)}>確認收貨並建立任務</Button></DialogActions></Dialog>
  </Box>;
}
