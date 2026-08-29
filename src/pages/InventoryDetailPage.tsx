import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { Box, Button, Card, CardContent, Chip, Grid, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import { repositories } from '../data/localRepositories';
import { movementLabels } from '../features/operations/labels';

export function InventoryDetailPage() {
  const { warehouseId = '', productId = '' } = useParams();
  const detail = useQuery({ queryKey: ['inventory', warehouseId, productId], queryFn: () => repositories.inventory.get(productId, warehouseId) });
  const row = detail.data?.record;
  if (!row) return <Box sx={{ p: 4 }}><Typography variant="h5">載入庫存資料中</Typography></Box>;
  return <Box sx={{ p: { xs: 2, md: 3.5 }, maxWidth: 1100, mx: 'auto' }}><Button component={RouterLink} to="/inventory" startIcon={<ArrowBackRoundedIcon />} sx={{ mb: 2 }}>返回庫存管理</Button><Typography variant="overline" color="primary" fontWeight={800}>INVENTORY DETAIL</Typography><Typography variant="h4">{row.sku}・{row.productName}</Typography><Typography color="text.secondary" mt={.5}>{row.warehouseName}・{row.locationId}</Typography><Grid container spacing={2} my={3}>{[['帳面量', row.onHand], ['保留量', row.reserved], ['可用量', row.available], ['補貨點', row.reorderPoint]].map(([label, value]) => <Grid key={String(label)} size={{ xs: 6, md: 3 }}><Card><CardContent><Typography color="text.secondary" variant="body2">{label}</Typography><Typography variant="h4" mt={1}>{value}</Typography></CardContent></Card></Grid>)}</Grid><Card><CardContent><Typography variant="h6" mb={2}>庫存異動流水</Typography><Table size="small"><TableHead><TableRow><TableCell>時間</TableCell><TableCell>類型</TableCell><TableCell>參考單號</TableCell><TableCell>原因</TableCell><TableCell align="right">異動</TableCell><TableCell align="right">異動後</TableCell></TableRow></TableHead><TableBody>{detail.data?.movements.map((movement) => <TableRow key={movement.id}><TableCell>{new Date(movement.createdAt).toLocaleString('zh-TW')}</TableCell><TableCell><Chip size="small" label={movementLabels[movement.type]} /></TableCell><TableCell>{movement.referenceNo}</TableCell><TableCell>{movement.reason}</TableCell><TableCell align="right"><Typography color={movement.quantity >= 0 ? 'success.main' : 'error.main'}>{movement.quantity > 0 ? '+' : ''}{movement.quantity}</Typography></TableCell><TableCell align="right">{movement.balanceAfter}</TableCell></TableRow>)}</TableBody></Table>{!detail.data?.movements.length && <Stack alignItems="center" py={5}><Typography color="text.secondary">尚無庫存異動紀錄。</Typography></Stack>}</CardContent></Card></Box>;
}
