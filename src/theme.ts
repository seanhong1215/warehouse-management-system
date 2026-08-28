import { alpha, createTheme } from '@mui/material/styles';

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#eb6759', dark: '#ce4f44', contrastText: '#fff' },
    secondary: { main: '#1b3554' },
    background: { default: '#f3f5f8', paper: '#ffffff' },
    text: { primary: '#172235', secondary: '#667085' },
    divider: '#e7eaf0',
    success: { main: '#20a486' },
    warning: { main: '#e7a33e' },
    error: { main: '#d64f58' },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: 'Inter, "Noto Sans TC", "Segoe UI", sans-serif',
    h4: { fontWeight: 750, letterSpacing: '-0.03em' },
    h5: { fontWeight: 720, letterSpacing: '-0.02em' },
    h6: { fontWeight: 700 },
    button: { textTransform: 'none', fontWeight: 700 },
  },
  components: {
    MuiButton: { styleOverrides: { root: { borderRadius: 9, boxShadow: 'none', minHeight: 40 } } },
    MuiCard: { styleOverrides: { root: { border: '1px solid #e7eaf0', boxShadow: '0 5px 22px rgba(23,34,53,.045)' } } },
    MuiTextField: { defaultProps: { size: 'small' } },
    MuiChip: { styleOverrides: { root: { fontWeight: 700 } } },
    MuiOutlinedInput: { styleOverrides: { root: { background: '#fff', '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: alpha('#eb6759', .55) } } } },
  },
});

