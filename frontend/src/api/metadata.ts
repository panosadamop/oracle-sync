import client from './client'
import type { OracleColumn, OracleTable } from '@/types'

export const metadataApi = {
  getSourceSchemas: () => client.get<string[]>('/metadata/source/schemas').then(r => r.data),
  getTargetSchemas: () => client.get<string[]>('/metadata/target/schemas').then(r => r.data),
  getSourceTables: (schema: string) =>
    client.get<OracleTable[]>(`/metadata/source/schemas/${schema}/tables`).then(r => r.data),
  getTargetTables: (schema: string) =>
    client.get<OracleTable[]>(`/metadata/target/schemas/${schema}/tables`).then(r => r.data),
  getSourceColumns: (schema: string, table: string) =>
    client.get<OracleColumn[]>(`/metadata/source/schemas/${schema}/tables/${table}/columns`).then(r => r.data),
  getTargetColumns: (schema: string, table: string) =>
    client.get<OracleColumn[]>(`/metadata/target/schemas/${schema}/tables/${table}/columns`).then(r => r.data),
  autoMap: (sourceSchema: string, sourceTable: string, targetSchema: string, targetTable: string) =>
    client.get('/metadata/auto-map', {
      params: { sourceSchema, sourceTable, targetSchema, targetTable },
    }).then(r => r.data),
  getRowCount: (schema: string, table: string, whereClause?: string) =>
    client.get<{ count: number }>('/metadata/source/row-count', {
      params: { schema, table, whereClause },
    }).then(r => r.data.count),
}
