import client from './client'
import type { MigrationLog, PageResponse, LogLevel } from '@/types'

export const logsApi = {
  getLogs: (params?: {
    jobId?: string
    level?: LogLevel
    schema?: string
    table?: string
    from?: string
    to?: string
    page?: number
    size?: number
  }) => client.get<PageResponse<MigrationLog>>('/logs', { params }).then(r => r.data),

  getJobLogs: (jobId: string) =>
    client.get<MigrationLog[]>(`/logs/job/${jobId}`).then(r => r.data),
}
