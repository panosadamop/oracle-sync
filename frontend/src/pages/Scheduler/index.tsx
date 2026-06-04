import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { schedulerApi } from '@/api/scheduler'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'
import { Plus, Pencil, Trash2, Play, Pause, ChevronDown } from 'lucide-react'
import { formatDate, formatNumber } from '@/lib/utils'
import type { JobStatus, ScheduleConfig, ScheduleStatus } from '@/types'
import ScheduleForm from './ScheduleForm'

function statusVariant(s: ScheduleStatus | JobStatus) {
  return s === 'COMPLETED' ? 'success' : s === 'FAILED' ? 'destructive' : s === 'RUNNING' ? 'info' : 'secondary'
}

export default function SchedulerPage() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const [editTarget, setEditTarget] = useState<ScheduleConfig | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [expandedJob, setExpandedJob] = useState<string | null>(null)

  const { data: schedules = [] } = useQuery({
    queryKey: ['schedules'],
    queryFn: () => schedulerApi.getAll(),
  })
  const { data: jobsPage } = useQuery({
    queryKey: ['jobs'],
    queryFn: () => schedulerApi.getJobs(0, 20),
    refetchInterval: 5000,
  })

  const enableMutation = useMutation({
    mutationFn: (id: string) => schedulerApi.enable(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['schedules'] }),
  })
  const disableMutation = useMutation({
    mutationFn: (id: string) => schedulerApi.disable(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['schedules'] }),
  })
  const runNowMutation = useMutation({
    mutationFn: (id: string) => schedulerApi.triggerNow(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['jobs'] })
      toast({ title: 'Job triggered successfully' })
    },
  })
  const deleteMutation = useMutation({
    mutationFn: (id: string) => schedulerApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['schedules'] })
      toast({ title: 'Schedule deleted' })
    },
  })

  const jobs = jobsPage?.content ?? []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Scheduler</h1>
          <p className="text-sm text-muted-foreground">Configure and monitor sync jobs</p>
        </div>
        <Button onClick={() => { setEditTarget(null); setShowForm(true) }}>
          <Plus className="h-4 w-4" />
          New Schedule
        </Button>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Configured Schedules</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Cron Expression</TableHead>
                <TableHead>Tables</TableHead>
                <TableHead>Bulk Override</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Run</TableHead>
                <TableHead>Enabled</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {schedules.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    No schedules yet. Click "New Schedule" to configure one.
                  </TableCell>
                </TableRow>
              )}
              {schedules.map(s => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell className="font-mono text-xs">{s.cronExpression}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {s.tableMappingIds.length === 0 ? 'All enabled' : `${s.tableMappingIds.length} tables`}
                  </TableCell>
                  <TableCell className="text-xs">
                    {s.bulkSizeOverride ? formatNumber(s.bulkSizeOverride) : '—'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(s.status) as never}>{s.status}</Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {s.lastRun ? formatDate(s.lastRun) : '—'}
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={s.enabled}
                      onCheckedChange={v => s.id && (v ? enableMutation.mutate(s.id) : disableMutation.mutate(s.id))}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Run now"
                        onClick={() => s.id && runNowMutation.mutate(s.id)}
                      >
                        <Play className="h-4 w-4 text-green-600" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => { setEditTarget(s); setShowForm(true) }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => s.id && deleteMutation.mutate(s.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Job History</CardTitle>
          <p className="text-sm text-muted-foreground">Auto-refreshes every 5 seconds</p>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Job ID</TableHead>
                <TableHead>Triggered By</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Started</TableHead>
                <TableHead>Duration</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobs.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-6 text-muted-foreground">No jobs run yet</TableCell>
                </TableRow>
              )}
              {jobs.map(job => {
                const duration = job.startedAt && job.completedAt
                  ? Math.round((new Date(job.completedAt).getTime() - new Date(job.startedAt).getTime()) / 1000)
                  : null
                const pct = job.totalRows > 0
                  ? Math.round((job.processedRows / job.totalRows) * 100)
                  : null

                return (
                  <TableRow key={job.id}>
                    <TableCell className="font-mono text-xs">{job.id.slice(-8)}</TableCell>
                    <TableCell className="text-xs">{job.triggeredBy}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(job.status) as never}>{job.status}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {job.totalRows > 0 ? (
                        <div className="flex items-center gap-2">
                          <div className="w-24 bg-muted rounded-full h-1.5">
                            <div
                              className="bg-primary h-1.5 rounded-full transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span>{formatNumber(job.processedRows)} / {formatNumber(job.totalRows)}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">{formatNumber(job.processedRows)} rows</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {job.startedAt ? formatDate(job.startedAt) : '—'}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {duration != null ? `${duration}s` : '—'}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {showForm && (
        <ScheduleForm
          schedule={editTarget}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            qc.invalidateQueries({ queryKey: ['schedules'] })
            setShowForm(false)
          }}
        />
      )}
    </div>
  )
}
