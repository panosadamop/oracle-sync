import { useQuery } from '@tanstack/react-query'
import { mappingsApi } from '@/api/mappings'
import { schedulerApi } from '@/api/scheduler'
import { logsApi } from '@/api/logs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate, formatNumber } from '@/lib/utils'
import { Table2, Clock, CheckCircle, AlertCircle, Activity, TrendingUp } from 'lucide-react'
import type { JobStatus, ScheduleStatus } from '@/types'

function jobStatusVariant(s: JobStatus) {
  return s === 'COMPLETED' ? 'success' : s === 'FAILED' ? 'destructive' : s === 'RUNNING' ? 'info' : 'secondary'
}

function scheduleStatusVariant(s: ScheduleStatus) {
  return s === 'COMPLETED' ? 'success' : s === 'FAILED' ? 'destructive' : s === 'RUNNING' ? 'info' : 'secondary'
}

export default function Dashboard() {
  const { data: mappings = [] } = useQuery({ queryKey: ['mappings'], queryFn: () => mappingsApi.getAll() })
  const { data: schedules = [] } = useQuery({ queryKey: ['schedules'], queryFn: () => schedulerApi.getAll() })
  const { data: jobs } = useQuery({ queryKey: ['jobs'], queryFn: () => schedulerApi.getJobs(0, 10) })
  const { data: logs } = useQuery({ queryKey: ['logs-recent'], queryFn: () => logsApi.getLogs({ size: 20 }) })

  const enabledMappings = mappings.filter(m => m.enabled).length
  const enabledSchedules = schedules.filter(s => s.enabled).length
  const runningJobs = jobs?.content.filter(j => j.status === 'RUNNING').length ?? 0

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-1">Oracle 12 → Oracle 19 sync overview</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Table Mappings</CardTitle>
            <Table2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{mappings.length}</div>
            <p className="text-xs text-muted-foreground">{enabledMappings} enabled</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Active Schedules</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{schedules.length}</div>
            <p className="text-xs text-muted-foreground">{enabledSchedules} running</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Jobs</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{jobs?.totalElements ?? 0}</div>
            <p className="text-xs text-muted-foreground">{runningJobs} currently running</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Rows Synced</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatNumber(jobs?.content.reduce((s, j) => s + j.processedRows, 0) ?? 0)}
            </div>
            <p className="text-xs text-muted-foreground">across all jobs</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Jobs</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Triggered By</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Processed</TableHead>
                  <TableHead>Started</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs?.content.slice(0, 8).map(job => (
                  <TableRow key={job.id}>
                    <TableCell className="font-mono text-xs max-w-[120px] truncate">{job.triggeredBy}</TableCell>
                    <TableCell>
                      <Badge variant={jobStatusVariant(job.status) as never}>{job.status}</Badge>
                    </TableCell>
                    <TableCell>{formatNumber(job.processedRows)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {job.startedAt ? formatDate(job.startedAt) : '—'}
                    </TableCell>
                  </TableRow>
                ))}
                {!jobs?.content.length && (
                  <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-6">No jobs yet</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Schedules</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Cron</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Run</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {schedules.map(s => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium text-sm">{s.name}</TableCell>
                    <TableCell className="font-mono text-xs">{s.cronExpression}</TableCell>
                    <TableCell>
                      <Badge variant={scheduleStatusVariant(s.status) as never}>{s.status}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {s.lastRun ? formatDate(s.lastRun) : '—'}
                    </TableCell>
                  </TableRow>
                ))}
                {!schedules.length && (
                  <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-6">No schedules configured</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Log Activity</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Level</TableHead>
                <TableHead>Table</TableHead>
                <TableHead>Message</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs?.content.slice(0, 10).map(log => (
                <TableRow key={log.id}>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                    {formatDate(log.timestamp)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={log.level === 'ERROR' ? 'destructive' : log.level === 'WARN' ? 'warning' : 'info'} as never>
                      {log.level}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs font-mono">
                    {log.sourceSchema && log.sourceTable
                      ? `${log.sourceSchema}.${log.sourceTable}`
                      : '—'}
                  </TableCell>
                  <TableCell className="text-xs max-w-[300px] truncate">{log.message}</TableCell>
                </TableRow>
              ))}
              {!logs?.content.length && (
                <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-6">No log entries</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
