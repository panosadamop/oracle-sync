import client from './client'
import type { TableMapping } from '@/types'

export const mappingsApi = {
  getAll: (params?: { schema?: string; enabled?: boolean }) =>
    client.get<TableMapping[]>('/mappings', { params }).then(r => r.data),
  getById: (id: string) => client.get<TableMapping>(`/mappings/${id}`).then(r => r.data),
  create: (data: TableMapping) => client.post<TableMapping>('/mappings', data).then(r => r.data),
  update: (id: string, data: TableMapping) =>
    client.put<TableMapping>(`/mappings/${id}`, data).then(r => r.data),
  toggle: (id: string) => client.patch<TableMapping>(`/mappings/${id}/toggle`).then(r => r.data),
  delete: (id: string) => client.delete(`/mappings/${id}`),
}
