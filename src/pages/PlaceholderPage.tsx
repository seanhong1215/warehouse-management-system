import { Box, Typography } from '@mui/material';
export function PlaceholderPage({ title }: { title: string }) { return <Box sx={{ p: 4 }}><Typography variant="h4">{title}</Typography><Typography color="text.secondary" mt={1}>此模組將於進階版本開放。</Typography></Box>; }

