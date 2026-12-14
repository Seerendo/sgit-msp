import { buildDataSourceConfig } from 'lib/config/database/datasource.factory';

export const DB_SCHEMA = 'inventory';
export const dataSourceConfig = () => buildDataSourceConfig(DB_SCHEMA);
