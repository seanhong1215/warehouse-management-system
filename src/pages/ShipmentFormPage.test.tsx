import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { theme } from '../theme';
import { ShipmentFormPage } from './ShipmentFormPage';

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<QueryClientProvider client={client}><ThemeProvider theme={theme}><MemoryRouter><ShipmentFormPage /></MemoryRouter></ThemeProvider></QueryClientProvider>);
}

describe('ShipmentFormPage', () => {
  it('顯示五個出貨步驟與初始摘要', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: '建立出貨單' })).toBeInTheDocument();
    expect(screen.getByText('客戶資訊')).toBeInTheDocument();
    expect(screen.getByText('商品總數')).toBeInTheDocument();
  });
  it('驗證客戶必填後才允許前進', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: '儲存並繼續' }));
    expect(await screen.findByText('請選擇客戶')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '選擇出貨客戶' })).toBeInTheDocument();
  });
});

