import client from './client'
import type { TransformationRule, TransformationType } from '@/types'

export const transformationsApi = {
  getAll: (type?: TransformationType) =>
    client.get<TransformationRule[]>('/transformations', { params: type ? { type } : {} }).then(r => r.data),
  getById: (id: string) =>
    client.get<TransformationRule>(`/transformations/${id}`).then(r => r.data),
  create: (data: TransformationRule) =>
    client.post<TransformationRule>('/transformations', data).then(r => r.data),
  update: (id: string, data: TransformationRule) =>
    client.put<TransformationRule>(`/transformations/${id}`, data).then(r => r.data),
  delete: (id: string) => client.delete(`/transformations/${id}`),
}
