import client from './client'
import type { MigrationJob, PageResponse, ScheduleConfig } from '@/types'

export const schedulerApi = {
  getAll: () => client.get<ScheduleConfig[]>('/schedules').then(r => r.data),
  getById: (id: string) => client.get<ScheduleConfig>(`/schedules/${id}`).then(r => r.data),
  create: (data: ScheduleConfig) =>
    client.post<ScheduleConfig>('/schedules', data).then(r => r.data),
  update: (id: string, data: ScheduleConfig) =>
    client.put<ScheduleConfig>(`/schedules/${id}`, data).then(r => r.data),
  delete: (id: string) => client.delete(`/schedules/${id}`),
  triggerNow: (id: string) => client.post<MigrationJob>(`/schedules/${id}/run`).then(r => r.data),
  runAdhoc: (tableMappingIds: string[], bulkSize?: number) =>
    client.post<MigrationJob>('/schedules/run-adhoc', { tableMappingIds, bulkSize }).then(r => r.data),
  enable: (id: string) => client.patch<ScheduleConfig>(`/schedules/${id}/enable`).then(r => r.data),
  disable: (id: string) => client.patch<ScheduleConfig>(`/schedules/${id}/disable`).then(r => r.data),
  getJobs: (page = 0, size = 20) =>
    client.get<PageResponse<MigrationJob>>('/schedules/jobs', { params: { page, size } }).then(r => r.data),
  getJob: (id: string) => client.get<MigrationJob>(`/schedules/jobs/${id}`).then(r => r.data),
  getScheduleJobs: (scheduleId: string) =>
    client.get<MigrationJob[]>(`/schedules/${scheduleId}/jobs`).then(r => r.data),
}
