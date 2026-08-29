import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { Alert, Box, Button, Card, CardContent, Chip, Stack, TextField, Typography } from '@mui/material';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import { repositories } from '../data/repositoryProvider';
import { exceptionSeverityLabels, exceptionStatusLabels } from '../features/operations/labels';

export function ExceptionDetailPage() {
  const { exceptionId = '' } = useParams(); const queryClient = useQueryClient();
  const issue = useQuery({ queryKey: ['exceptions', exceptionId], queryFn: () => repositories.exceptions.getById(exceptionId) });
  const order = useQuery({ queryKey: ['orders'], queryFn: () => repositories.shipments.list() });
  const [assignee, setAssignee] = useState(''); const [resolution, setResolution] = useState('');
  const mutation = useMutation({ mutationFn: (status: 'in_progress' | 'resolved') => repositories.exceptions.update(exceptionId, { status, assignee: assignee || issue.data?.assignee, resolution }), onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ['exceptions'] }), queryClient.invalidateQueries({ queryKey: ['exceptions', exceptionId] }), queryClient.invalidateQueries({ queryKey: ['dashboard'] })]); } });
  const data = issue.data; if (!data) return <Box sx={{ p: 4 }}><Typography variant="h5">載入異常案件中</Typography></Box>;
  const relatedOrder = order.data?.find((item) => item.id === data.shipmentId);
  return <Box sx={{ p: { xs: 2, md: 3.5 }, maxWidth: 900, mx: 'auto' }}><Button component={RouterLink} to="/exceptions" startIcon={<ArrowBackRoundedIcon />} sx={{ mb: 2 }}>返回異常追蹤</Button><Card><CardContent sx={{ p: { xs: 2.5, md: 4 } }}><Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap"><Typography variant="overline" color="primary" fontWeight={800}>{data.caseNo}</Typography><Chip size="small" color={data.severity === 'high' ? 'error' : 'warning'} label={`${exceptionSeverityLabels[data.severity]}嚴重度`} /><Chip size="small" label={exceptionStatusLabels[data.status]} /></Stack><Typography variant="h4" mt={1}>{data.title}</Typography><Typography color="text.secondary" mt={1}>{data.description}</Typography>{relatedOrder && <Button component={RouterLink} to={`/orders/${relatedOrder.id}`} sx={{ mt: 1.5, px: 0 }}>查看關聯訂單 {relatedOrder.orderNo}</Button>}<Stack spacing={2} mt={4}><TextField label="負責人" value={assignee || data.assignee} disabled={data.status === 'resolved'} onChange={(event) => setAssignee(event.target.value)} /><TextField label="處理結果" value={resolution || data.resolution} disabled={data.status === 'resolved'} multiline minRows={3} onChange={(event) => setResolution(event.target.value)} />{mutation.isError && <Alert severity="error">{mutation.error instanceof Error ? mutation.error.message : '更新失敗'}</Alert>}<Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>{data.status === 'open' && <Button variant="contained" onClick={() => mutation.mutate('in_progress')}>開始處理</Button>}{data.status !== 'resolved' && <Button variant="outlined" onClick={() => mutation.mutate('resolved')}>填寫結果並結案</Button>}{data.status === 'resolved' && <Alert severity="success" sx={{ width: '100%' }}>案件已完成結案，訂單可繼續作業。</Alert>}</Stack></Stack></CardContent></Card></Box>;
}
