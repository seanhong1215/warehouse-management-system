import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import SwapHorizRoundedIcon from '@mui/icons-material/SwapHorizRounded';
import FactCheckRoundedIcon from '@mui/icons-material/FactCheckRounded';
import { repositories } from '../data/repositoryProvider';
import type { InventoryOperationInput } from '../domain/types';
import { useDemoAuth } from '../auth/DemoAuthContext';

const emptyOperation: InventoryOperationInput = { type: 'inbound', productId: '', warehouseId: '', quantity: 1, reason: '' };

export function InventoryPage() {
  const { can } = useDemoAuth();
  const queryClient = useQueryClient();
  const inventory = useQuery({ queryKey: ['inventory'], queryFn: () => repositories.inventory.list() });
  const warehouses = useQuery({ queryKey: ['warehouses'], queryFn: () => repositories.catalog.getWarehouses() });
  const [keyword, setKeyword] = useState('');
  const [warehouseId, setWarehouseId] = useState('all');
  const [operation, setOperation] = useState<InventoryOperationInput | null>(null);
  const mutation = useMutation({
    mutationFn: (input: InventoryOperationInput) => repositories.inventory.operate(input),
    onSuccess: async () => { setOperation(null); await Promise.all([queryClient.invalidateQueries({ queryKey: ['inventory'] }), queryClient.invalidateQueries({ queryKey: ['dashboard'] }), queryClient.invalidateQueries({ queryKey: ['orders'] }), queryClient.invalidateQueries({ queryKey: ['exceptions'] })]); },
  });
  const rows = useMemo(() => (inventory.data ?? []).filter((row) => (warehouseId === 'all' || row.warehouseId === warehouseId) && `${row.sku} ${row.productName}`.toLowerCase().includes(keyword.toLowerCase())), [inventory.data, keyword, warehouseId]);
  const totals = (inventory.data ?? []).reduce((result, row) => ({ onHand: result.onHand + row.onHand, reserved: result.reserved + row.reserved, available: result.available + row.available, low: result.low + (row.available <= row.reorderPoint ? 1 : 0) }), { onHand: 0, reserved: 0, available: 0, low: 0 });
  const openOperation = (type: InventoryOperationInput['type']) => setOperation({ ...emptyOperation, type });
  const submitOperation = () => {
    if (!operation) return;
    const source = inventory.data?.find((row) => row.productId === operation.productId && row.warehouseId === operation.warehouseId);
    const target = inventory.data?.find((row) => row.productId === operation.productId && row.warehouseId === operation.targetWarehouseId);
    mutation.mutate({ ...operation, expectedVersion: source?.version, targetExpectedVersion: target?.version });
  };

  return <Box sx={{ p: { xs: 2, md: 3.5 }, maxWidth: 1500, mx: 'auto' }}>
    <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'flex-end' }} mb={3}>
      <Box><Typography variant="overline" color="primary" fontWeight={800}>INVENTORY CONTROL</Typography><Typography variant="h4">庫存管理</Typography><Typography color="text.secondary" mt={.6}>管理各倉 SKU 的帳面量、保留量、可用量與異動流水。</Typography></Box>
      {can('inventory') && <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ ml: { md: 'auto' } }}><Button variant="outlined" startIcon={<SwapHorizRoundedIcon />} onClick={() => openOperation('transfer')}>庫間調撥</Button><Button variant="outlined" startIcon={<FactCheckRoundedIcon />} onClick={() => openOperation('count')}>盤點調整</Button><Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => openOperation('inbound')}>建立入庫</Button></Stack>}
    </Stack>
    <Grid container spacing={2} mb={3}>{[['帳面庫存', totals.onHand, '件'], ['已保留', totals.reserved, '件'], ['可用庫存', totals.available, '件'], ['低庫存', totals.low, '項']].map(([label, value, unit]) => <Grid key={String(label)} size={{ xs: 6, lg: 3 }}><Card><CardContent><Typography color="text.secondary" variant="body2">{label}</Typography><Typography variant="h4" mt={1}>{Number(value).toLocaleString()} <Typography component="span" variant="caption">{unit}</Typography></Typography></CardContent></Card></Grid>)}</Grid>
    <Card><CardContent><Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} mb={2}><TextField label="搜尋 SKU 或商品" value={keyword} onChange={(event) => setKeyword(event.target.value)} sx={{ flex: 1 }} /><TextField select label="倉庫" value={warehouseId} onChange={(event) => setWarehouseId(event.target.value)} sx={{ minWidth: 210 }}><MenuItem value="all">全部倉庫</MenuItem>{warehouses.data?.map((warehouse) => <MenuItem key={warehouse.id} value={warehouse.id}>{warehouse.name}</MenuItem>)}</TextField></Stack>
      <TableContainer><Table size="small"><TableHead><TableRow><TableCell>商品</TableCell><TableCell>倉庫／庫位</TableCell><TableCell align="right">帳面</TableCell><TableCell align="right">保留</TableCell><TableCell align="right">可用</TableCell><TableCell>狀態</TableCell><TableCell /></TableRow></TableHead><TableBody>{rows.map((row) => <TableRow key={`${row.warehouseId}-${row.productId}`} hover><TableCell><Typography fontWeight={750}>{row.sku}</Typography><Typography variant="caption" color="text.secondary">{row.productName}</Typography></TableCell><TableCell>{row.warehouseName}<Typography display="block" variant="caption" color="text.secondary">{row.locationId}</Typography></TableCell><TableCell align="right">{row.onHand}</TableCell><TableCell align="right">{row.reserved}</TableCell><TableCell align="right"><Typography fontWeight={800}>{row.available}</Typography></TableCell><TableCell><Chip size="small" color={row.available <= row.reorderPoint ? 'warning' : 'success'} label={row.available <= row.reorderPoint ? '需補貨' : '正常'} /></TableCell><TableCell align="right"><Button component={RouterLink} to={`/inventory/${row.warehouseId}/${row.productId}`} size="small">查看流水</Button></TableCell></TableRow>)}</TableBody></Table></TableContainer>
      {!rows.length && <Typography color="text.secondary" textAlign="center" py={5}>沒有符合條件的庫存資料。</Typography>}
    </CardContent></Card>
    <Dialog open={!!operation} onClose={() => !mutation.isPending && setOperation(null)} fullWidth maxWidth="sm"><DialogTitle>{operation?.type === 'inbound' ? '建立入庫' : operation?.type === 'transfer' ? '庫間調撥' : '盤點調整'}</DialogTitle>{operation && <DialogContent><Stack spacing={2} pt={1}><TextField select label="商品" value={operation.productId} onChange={(event) => setOperation({ ...operation, productId: event.target.value })}>{Array.from(new Map((inventory.data ?? []).map((row) => [row.productId, row])).values()).map((row) => <MenuItem key={row.productId} value={row.productId}>{row.sku}・{row.productName}</MenuItem>)}</TextField><TextField select label="來源／作業倉庫" value={operation.warehouseId} onChange={(event) => setOperation({ ...operation, warehouseId: event.target.value })}>{warehouses.data?.map((warehouse) => <MenuItem key={warehouse.id} value={warehouse.id}>{warehouse.name}</MenuItem>)}</TextField>{operation.type === 'transfer' && <TextField select label="目的倉庫" value={operation.targetWarehouseId ?? ''} onChange={(event) => setOperation({ ...operation, targetWarehouseId: event.target.value })}>{warehouses.data?.map((warehouse) => <MenuItem key={warehouse.id} value={warehouse.id}>{warehouse.name}</MenuItem>)}</TextField>}<TextField type="number" label={operation.type === 'count' ? '實盤數量' : '數量'} value={operation.quantity} inputProps={{ min: operation.type === 'count' ? 0 : 1 }} onChange={(event) => setOperation({ ...operation, quantity: Number(event.target.value) })} /><TextField label="異動原因" value={operation.reason} onChange={(event) => setOperation({ ...operation, reason: event.target.value })} multiline minRows={2} />{mutation.isError && <Alert severity="error">{mutation.error instanceof Error ? mutation.error.message : '操作失敗'}</Alert>}</Stack></DialogContent>}<DialogActions><Button onClick={() => setOperation(null)}>取消</Button><Button variant="contained" disabled={mutation.isPending || !operation?.productId || !operation.warehouseId} onClick={submitOperation}>確認過帳</Button></DialogActions></Dialog>
  </Box>;
}
