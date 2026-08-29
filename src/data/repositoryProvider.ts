import { apiRepositories } from './apiRepositories';
import { repositories as localRepositories } from './localRepositories';

export const dataMode = import.meta.env.VITE_DATA_MODE === 'api' ? 'api' : 'local';
export const repositories = dataMode === 'api' ? apiRepositories : localRepositories;
