import { useEffect, useMemo, useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, alpha, Box, Button, Card, CardContent, Chip, CircularProgress, Divider, FormControl, FormHelperText, Grid, IconButton, InputLabel, MenuItem, Select, Stack, Step, StepLabel, Stepper, TextField, Typography } from '@mui/material';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import WarehouseOutlinedIcon from '@mui/icons-material/WarehouseOutlined';
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import { Link as RouterLink } from 'react-router-dom';
import { repositories } from '../data/repositoryProvider';
import { clearShipmentDraft, readShipmentDraft, saveShipmentDraft } from '../features/shipment/shipmentDraft';
import { shipmentSchema, type ShipmentFormValues } from '../features/shipment/shipmentSchema';

const steps = [
  { label: '客戶資訊', icon: PersonOutlineRoundedIcon }, { label: '商品明細', icon: Inventory2OutlinedIcon },
  { label: '倉儲揀貨', icon: WarehouseOutlinedIcon }, { label: '物流收件', icon: LocalShippingOutlinedIcon },
  { label: '確認送出', icon: FactCheckOutlinedIcon },
];
const stepFields: Array<Array<keyof ShipmentFormValues>> = [['customerId', 'contactId'], ['items'], ['warehouseId', 'pickingMethod'], ['logisticsMethod', 'recipient'], []];
const pickingLabels = { single: '單品揀貨', batch: '批次揀貨', zone: '分區揀貨' };
const logisticsLabels = { 'black-cat': '黑貓宅急便', hct: '新竹物流', 'self-pickup': '客戶自取' };

export function ShipmentFormPage() {
  const initialDraft = useMemo(readShipmentDraft, []);
  const [activeStep, setActiveStep] = useState(Math.min(initialDraft.activeStep, 4));
  const [inventoryError, setInventoryError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<{ id: string; orderNo: string; awaitingStock: boolean } | null>(null);
  const queryClient = useQueryClient();
  const customers = useQuery({ queryKey: ['customers'], queryFn: () => repositories.catalog.getCustomers() });
  const products = useQuery({ queryKey: ['products'], queryFn: () => repositories.catalog.searchProducts() });
  const warehouses = useQuery({ queryKey: ['warehouses'], queryFn: () => repositories.catalog.getWarehouses() });
  const form = useForm<ShipmentFormValues>({ resolver: zodResolver(shipmentSchema), mode: 'onBlur', defaultValues: initialDraft.values });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'items' });
  const watchedValues = form.watch();
  const selectedCustomer = customers.data?.find((customer) => customer.id === watchedValues.customerId);
  const selectedContact = selectedCustomer?.contacts.find((contact) => contact.id === watchedValues.contactId);
  const selectedWarehouse = warehouses.data?.find((warehouse) => warehouse.id === watchedValues.warehouseId);
  const totalQuantity = watchedValues.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

  useEffect(() => {
    const subscription = form.watch((values) => {
      window.clearTimeout((window as unknown as { __flowopsDraftTimer?: number }).__flowopsDraftTimer);
      (window as unknown as { __flowopsDraftTimer?: number }).__flowopsDraftTimer = window.setTimeout(() => saveShipmentDraft(values as ShipmentFormValues, activeStep), 220);
    });
    return () => subscription.unsubscribe();
  }, [form, activeStep]);

  const createShipment = useMutation({
    mutationFn: (values: ShipmentFormValues) => repositories.shipments.create(values),
    onSuccess: async (shipment) => { clearShipmentDraft(); setCreatedOrder({ id: shipment.id, orderNo: shipment.orderNo, awaitingStock: shipment.status === 'awaiting_stock' }); await Promise.all([queryClient.invalidateQueries({ queryKey: ['dashboard'] }), queryClient.invalidateQueries({ queryKey: ['orders'] }), queryClient.invalidateQueries({ queryKey: ['inventory'] }), queryClient.invalidateQueries({ queryKey: ['exceptions'] })]); },
  });

  const applyContact = (contactId: string) => {
    form.setValue('contactId', contactId, { shouldValidate: true });
    const contact = selectedCustomer?.contacts.find((entry) => entry.id === contactId);
    if (contact) form.setValue('recipient', { name: contact.name, phone: contact.phone, postalCode: contact.postalCode, address: contact.address });
  };

  const goNext = async () => {
    setInventoryError(null);
    const valid = await form.trigger(stepFields[activeStep], { shouldFocus: true });
    if (!valid) return;
    if (activeStep === 2) {
      const result = await repositories.catalog.checkInventory({ warehouseId: form.getValues('warehouseId'), items: form.getValues('items') });
      if (!result.valid) {
        const failed = result.rows.find((row) => !row.valid);
        const product = products.data?.find((entry) => entry.id === failed?.productId);
        setInventoryError(`${product?.name ?? '商品'} 可用庫存僅 ${failed?.available ?? 0} 件；訂單仍可建立，送出後將進入待補貨並產生缺貨異常。`);
      }
    }
    setActiveStep((step) => Math.min(4, step + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (createdOrder) return <Box sx={{ p: { xs: 2, md: 4 }, minHeight: 'calc(100vh - 70px)', display: 'grid', placeItems: 'center' }}><Card sx={{ maxWidth: 640, width: '100%', textAlign: 'center', overflow: 'hidden' }}><Box sx={{ height: 8, bgcolor: createdOrder.awaitingStock ? 'warning.main' : 'success.main' }} /><CardContent sx={{ p: { xs: 3, md: 6 } }}><Box sx={{ width: 80, height: 80, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: alpha(createdOrder.awaitingStock ? '#ed9f2d' : '#20a486', .12), color: createdOrder.awaitingStock ? 'warning.main' : 'success.main', mx: 'auto', mb: 2 }}><CheckCircleRoundedIcon sx={{ fontSize: 46 }} /></Box><Typography variant="overline" color={createdOrder.awaitingStock ? 'warning.main' : 'success.main'} fontWeight={800}>ORDER CREATED</Typography><Typography variant="h4" mt={1}>出貨訂單建立完成</Typography><Typography color="text.secondary" mt={1.5}>{createdOrder.awaitingStock ? '目前庫存不足，訂單已進入待補貨並建立異常案件。' : '系統已完成庫存配置並加入待揀貨佇列。'}</Typography><Box sx={{ bgcolor: '#f5f7f9', borderRadius: 2.5, p: 2.3, my: 3 }}><Typography variant="caption" color="text.secondary">出貨單號</Typography><Typography variant="h5" data-testid="created-order">{createdOrder.orderNo}</Typography></Box><Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} justifyContent="center"><Button variant="outlined" onClick={() => { setCreatedOrder(null); setActiveStep(0); form.reset(); }}>建立下一張</Button><Button variant="contained" component={RouterLink} to={`/orders/${createdOrder.id}`}>查看訂單詳情</Button></Stack></CardContent></Card></Box>;

  return <Box sx={{ p: { xs: 2, md: 3.5 }, maxWidth: 1380, mx: 'auto' }}>
    <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'flex-end' }} mb={3}><Box><Typography variant="overline" color="primary" fontWeight={800} letterSpacing=".12em">OUTBOUND ORDER</Typography><Typography variant="h4">建立出貨單</Typography><Typography color="text.secondary" mt={.6}>依步驟完成出貨資訊，系統將同步檢查商品與倉庫庫存。</Typography></Box><Chip icon={<AutoAwesomeRoundedIcon />} label="草稿已自動保存" variant="outlined" sx={{ ml: { md: 'auto' }, color: 'text.secondary' }} /></Stack>
    <Card sx={{ mb: 2.5 }}><CardContent sx={{ px: { xs: 1, md: 3 }, py: 2.5 }}><Stepper activeStep={activeStep} alternativeLabel>{steps.map((step) => <Step key={step.label}><StepLabel StepIconComponent={({ active, completed }) => <Box sx={{ width: 36, height: 36, display: 'grid', placeItems: 'center', borderRadius: 2, color: active || completed ? '#fff' : '#7e8997', bgcolor: completed ? 'success.main' : active ? 'primary.main' : '#edf0f4' }}><step.icon fontSize="small" /></Box>}><Typography variant="caption" fontWeight={700}>{step.label}</Typography></StepLabel></Step>)}</Stepper></CardContent></Card>

    <Grid container spacing={2.5}>
      <Grid size={{ xs: 12, lg: 9 }}><Card><CardContent sx={{ p: { xs: 2.2, md: 3.5 }, minHeight: 480 }}>
        {activeStep === 0 && <Box><Typography variant="h5">選擇出貨客戶</Typography><Typography color="text.secondary" mt={.5} mb={3}>客戶資料將用於帶入聯絡人與預設收件地址。</Typography><Grid container spacing={2.5}><Grid size={{ xs: 12, md: 6 }}><Controller name="customerId" control={form.control} render={({ field, fieldState }) => <TextField {...field} select fullWidth label="客戶" error={!!fieldState.error} helperText={fieldState.error?.message} onChange={(event) => { field.onChange(event); form.setValue('contactId', ''); }}><MenuItem value=""><em>請選擇客戶</em></MenuItem>{customers.data?.map((customer) => <MenuItem key={customer.id} value={customer.id}>{customer.code}・{customer.name}</MenuItem>)}</TextField>} /></Grid><Grid size={{ xs: 12, md: 6 }}><Controller name="contactId" control={form.control} render={({ field, fieldState }) => <TextField {...field} select fullWidth label="聯絡人" disabled={!selectedCustomer} error={!!fieldState.error} helperText={fieldState.error?.message} onChange={(event) => applyContact(event.target.value)}><MenuItem value=""><em>請選擇聯絡人</em></MenuItem>{selectedCustomer?.contacts.map((contact) => <MenuItem key={contact.id} value={contact.id}>{contact.name}・{contact.phone}</MenuItem>)}</TextField>} /></Grid></Grid>{selectedCustomer && <Box sx={{ mt: 3, p: 2.5, borderRadius: 2.5, bgcolor: '#f6f8fa', border: '1px solid', borderColor: 'divider' }}><Stack direction="row" alignItems="center" spacing={1}><Chip label={`${selectedCustomer.tier} 級客戶`} color="primary" size="small" /><Typography fontWeight={750}>{selectedCustomer.name}</Typography></Stack><Typography variant="body2" color="text.secondary" mt={1.2}>{selectedContact?.address ?? '選擇聯絡人後帶入預設地址'}</Typography></Box>}</Box>}

        {activeStep === 1 && <Box><Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} mb={3}><Box><Typography variant="h5">新增商品明細</Typography><Typography color="text.secondary" mt={.5}>每張出貨單至少需要一項商品。</Typography></Box><Button onClick={() => append({ productId: '', quantity: 1 })} startIcon={<AddRoundedIcon />} variant="outlined" sx={{ ml: { sm: 'auto' }, mt: { xs: 2, sm: 0 } }}>新增商品</Button></Stack><Stack spacing={1.8}>{fields.map((field, index) => <Card key={field.id} variant="outlined" sx={{ boxShadow: 'none', bgcolor: '#fafbfc' }}><CardContent sx={{ p: 2.2, '&:last-child': { pb: 2.2 } }}><Stack direction="row" alignItems="center" mb={1.8}><Box sx={{ width: 28, height: 28, borderRadius: 1.5, display: 'grid', placeItems: 'center', bgcolor: '#172c43', color: '#fff', fontSize: 12, fontWeight: 800 }}>{String(index + 1).padStart(2, '0')}</Box><Typography fontWeight={700} ml={1}>商品項目</Typography><IconButton onClick={() => remove(index)} disabled={fields.length === 1} sx={{ ml: 'auto' }} aria-label={`刪除商品 ${index + 1}`}><DeleteOutlineRoundedIcon /></IconButton></Stack><Grid container spacing={2}><Grid size={{ xs: 12, md: 8 }}><Controller name={`items.${index}.productId`} control={form.control} render={({ field: itemField, fieldState }) => <TextField {...itemField} select fullWidth label="商品 / SKU" error={!!fieldState.error} helperText={fieldState.error?.message}><MenuItem value=""><em>請選擇商品</em></MenuItem>{products.data?.map((product) => <MenuItem key={product.id} value={product.id}>{product.sku}・{product.name}</MenuItem>)}</TextField>} /></Grid><Grid size={{ xs: 12, md: 4 }}><Controller name={`items.${index}.quantity`} control={form.control} render={({ field: quantityField, fieldState }) => <TextField {...quantityField} type="number" fullWidth label="數量" error={!!fieldState.error} helperText={fieldState.error?.message} onChange={(event) => quantityField.onChange(Number(event.target.value))} inputProps={{ min: 1, max: 999 }} />} /></Grid></Grid></CardContent></Card>)}</Stack></Box>}

        {activeStep === 2 && <Box><Typography variant="h5">倉儲與揀貨設定</Typography><Typography color="text.secondary" mt={.5} mb={3}>選擇負責出貨的物流中心與最適揀貨流程。</Typography>{inventoryError && <Alert severity="error" sx={{ mb: 2.5 }}>{inventoryError}</Alert>}<Grid container spacing={2.5}><Grid size={{ xs: 12, md: 6 }}><Controller name="warehouseId" control={form.control} render={({ field, fieldState }) => <TextField {...field} select fullWidth label="出貨倉庫" error={!!fieldState.error} helperText={fieldState.error?.message}><MenuItem value=""><em>請選擇倉庫</em></MenuItem>{warehouses.data?.map((warehouse) => <MenuItem key={warehouse.id} value={warehouse.id}>{warehouse.code}・{warehouse.name}</MenuItem>)}</TextField>} /></Grid><Grid size={{ xs: 12, md: 6 }}><Controller name="pickingMethod" control={form.control} render={({ field, fieldState }) => <FormControl fullWidth size="small" error={!!fieldState.error}><InputLabel>揀貨方式</InputLabel><Select {...field} label="揀貨方式">{Object.entries(pickingLabels).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}</Select><FormHelperText>{fieldState.error?.message}</FormHelperText></FormControl>} /></Grid></Grid>{selectedWarehouse && <Box sx={{ mt: 3, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3,1fr)' }, gap: 1.5 }}>{['即時庫存檢查', '預計 16:30 前揀貨', `${totalQuantity} 件待處理`].map((text) => <Box key={text} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2, bgcolor: '#fafbfc' }}><CheckCircleRoundedIcon color="success" fontSize="small" /><Typography variant="body2" fontWeight={700} mt={.6}>{text}</Typography></Box>)}</Box>}</Box>}

        {activeStep === 3 && <Box><Typography variant="h5">物流與收件資訊</Typography><Typography color="text.secondary" mt={.5} mb={3}>確認配送服務與最終收件資料。</Typography><Grid container spacing={2.5}><Grid size={{ xs: 12 }}><Controller name="logisticsMethod" control={form.control} render={({ field, fieldState }) => <TextField {...field} select fullWidth label="物流方式" error={!!fieldState.error} helperText={fieldState.error?.message}>{Object.entries(logisticsLabels).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}</TextField>} /></Grid><Grid size={{ xs: 12, md: 6 }}><Controller name="recipient.name" control={form.control} render={({ field, fieldState }) => <TextField {...field} fullWidth label="收件人" error={!!fieldState.error} helperText={fieldState.error?.message} />} /></Grid><Grid size={{ xs: 12, md: 6 }}><Controller name="recipient.phone" control={form.control} render={({ field, fieldState }) => <TextField {...field} fullWidth label="手機號碼" error={!!fieldState.error} helperText={fieldState.error?.message} />} /></Grid><Grid size={{ xs: 12, md: 3 }}><Controller name="recipient.postalCode" control={form.control} render={({ field, fieldState }) => <TextField {...field} fullWidth label="郵遞區號" error={!!fieldState.error} helperText={fieldState.error?.message} />} /></Grid><Grid size={{ xs: 12, md: 9 }}><Controller name="recipient.address" control={form.control} render={({ field, fieldState }) => <TextField {...field} fullWidth label="收件地址" error={!!fieldState.error} helperText={fieldState.error?.message} />} /></Grid><Grid size={{ xs: 12 }}><Controller name="notes" control={form.control} render={({ field, fieldState }) => <TextField {...field} fullWidth multiline minRows={3} label="出貨備註（選填）" error={!!fieldState.error} helperText={fieldState.error?.message ?? `${field.value.length}/300`} />} /></Grid></Grid></Box>}

        {activeStep === 4 && <Box><Typography variant="h5">確認出貨內容</Typography><Typography color="text.secondary" mt={.5} mb={3}>送出前請再次確認，建立後將加入今日待出貨排程。</Typography><Stack spacing={2}><ReviewSection title="客戶資訊" onEdit={() => setActiveStep(0)}><Typography fontWeight={750}>{selectedCustomer?.name}</Typography><Typography variant="body2" color="text.secondary">{selectedContact?.name}・{selectedContact?.phone}</Typography></ReviewSection><ReviewSection title={`商品明細・共 ${totalQuantity} 件`} onEdit={() => setActiveStep(1)}>{watchedValues.items.map((item) => { const product = products.data?.find((entry) => entry.id === item.productId); return <Stack key={item.productId} direction="row" py={.5}><Typography variant="body2">{product?.sku}・{product?.name}</Typography><Typography variant="body2" fontWeight={800} ml="auto">× {item.quantity}</Typography></Stack>; })}</ReviewSection><ReviewSection title="履約設定" onEdit={() => setActiveStep(2)}><Typography variant="body2">{selectedWarehouse?.name}・{pickingLabels[watchedValues.pickingMethod]}</Typography><Typography variant="body2" color="text.secondary" mt={.4}>{logisticsLabels[watchedValues.logisticsMethod]}</Typography></ReviewSection><ReviewSection title="收件資訊" onEdit={() => setActiveStep(3)}><Typography fontWeight={750}>{watchedValues.recipient.name}・{watchedValues.recipient.phone}</Typography><Typography variant="body2" color="text.secondary">{watchedValues.recipient.postalCode} {watchedValues.recipient.address}</Typography>{watchedValues.notes && <Typography variant="body2" mt={1}>備註：{watchedValues.notes}</Typography>}</ReviewSection></Stack>{createShipment.isError && <Alert severity="error" sx={{ mt: 2 }}>建立失敗，內容已保留，請稍後重試。</Alert>}</Box>}
      </CardContent><Divider /><Stack direction="row" sx={{ p: 2.2 }}><Button onClick={() => setActiveStep((step) => Math.max(0, step - 1))} disabled={activeStep === 0 || createShipment.isPending} startIcon={<ArrowBackRoundedIcon />}>上一步</Button>{activeStep < 4 ? <Button onClick={goNext} variant="contained" endIcon={<ArrowForwardRoundedIcon />} sx={{ ml: 'auto' }}>儲存並繼續</Button> : <Button onClick={form.handleSubmit((values) => createShipment.mutate(values))} variant="contained" disabled={createShipment.isPending} sx={{ ml: 'auto', minWidth: 150 }}>{createShipment.isPending ? <CircularProgress size={22} color="inherit" /> : '確認建立出貨單'}</Button>}</Stack></Card></Grid>
      <Grid size={{ xs: 12, lg: 3 }}><Card sx={{ position: { lg: 'sticky' }, top: { lg: 94 } }}><CardContent><Typography variant="overline" color="text.secondary" letterSpacing=".1em">ORDER SUMMARY</Typography><Typography variant="h6" mt={.5}>出貨摘要</Typography><Divider sx={{ my: 2 }} /><SummaryRow label="客戶" value={selectedCustomer?.name ?? '尚未選擇'} /><SummaryRow label="商品品項" value={`${watchedValues.items.filter((item) => item.productId).length} 項`} /><SummaryRow label="商品總數" value={`${totalQuantity} 件`} /><SummaryRow label="出貨倉庫" value={selectedWarehouse?.name ?? '尚未選擇'} /><SummaryRow label="物流方式" value={logisticsLabels[watchedValues.logisticsMethod]} /><Box sx={{ mt: 2, p: 1.5, bgcolor: '#f6f8fa', borderRadius: 2 }}><Typography variant="caption" color="text.secondary">預計出貨</Typography><Typography fontWeight={800}>今天 17:00 前</Typography></Box></CardContent></Card></Grid>
    </Grid>
  </Box>;
}

function SummaryRow({ label, value }: { label: string; value: string }) { return <Stack direction="row" alignItems="flex-start" mb={1.5} spacing={1}><Typography variant="body2" color="text.secondary">{label}</Typography><Typography variant="body2" fontWeight={750} textAlign="right" ml="auto !important" maxWidth="65%">{value}</Typography></Stack>; }
function ReviewSection({ title, children, onEdit }: { title: string; children: React.ReactNode; onEdit: () => void }) { return <Box sx={{ p: 2.2, border: '1px solid', borderColor: 'divider', borderRadius: 2.2 }}><Stack direction="row" alignItems="center" mb={1.3}><Typography fontWeight={800}>{title}</Typography><Button size="small" onClick={onEdit} sx={{ ml: 'auto' }}>編輯</Button></Stack>{children}</Box>; }
