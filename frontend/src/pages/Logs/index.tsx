import { useState, useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { logsApi } from '@/api/logs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate, cn } from '@/lib/utils'
import { RefreshCw, Radio } from 'lucide-react'
import type { LogLevel, MigrationLog } from '@/types'

function levelClass(level: LogLevel) {
  if (level === 'ERROR') return 'text-red-600'
  if (level === 'WARN') return 'text-yellow-600'
  return 'text-blue-600'
}

function levelVariant(level: LogLevel) {
  return level === 'ERROR' ? 'destructive' : level === 'WARN' ? 'warning' : 'info'
}

export default function LogsPage() {
  const [liveMode, setLiveMode] = useState(false)
  const [liveLogs, setLiveLogs] = useState<MigrationLog[]>([])
  const [filterLevel, setFilterLevel] = useState<string>('ALL')
  const [filterJobId, setFilterJobId] = useState('')
  const [page, setPage] = useState(0)
  const sseRef = useRef<EventSource | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  const { data: logsPage, refetch, isFetching } = useQuery({
    queryKey: ['logs', filterLevel, filterJobId, page],
    queryFn: () => logsApi.getLogs({
      level: filterLevel !== 'ALL' ? filterLevel as LogLevel : undefined,
      jobId: filterJobId || undefined,
      page,
      size: 50,
    }),
    enabled: !liveMode,
  })

  useEffect(() => {
    if (liveMode) {
      setLiveLogs([])
      const es = new EventSource('/api/logs/stream')
      sseRef.current = es
      es.addEventListener('log', (e) => {
        try {
          const entry = JSON.parse(e.data) as MigrationLog
          setLiveLogs(prev => [entry, ...prev].slice(0, 500))
        } catch {}
      })
      es.onerror = () => es.close()
    } else {
      sseRef.current?.close()
      sseRef.current = null
    }
    return () => { sseRef.current?.close() }
  }, [liveMode])

  const displayedLogs = liveMode ? liveLogs : (logsPage?.content ?? [])
  const filteredLive = liveMode && filterLevel !== 'ALL'
    ? displayedLogs.filter(l => l.level === filterLevel)
    : displayedLogs

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Migration Logs</h1>
          <p className="text-sm text-muted-foreground">
            {liveMode ? (
              <span className="flex items-center gap-1">
                <Radio className="h-3 w-3 text-red-500 animate-pulse" />
                Live streaming — {liveLogs.length} entries received
              </span>
            ) : (
              `${logsPage?.totalElements ?? 0} total log entries`
            )}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Switch checked={liveMode} onCheckedChange={setLiveMode} />
            <Label className="text-sm">Live Mode</Label>
          </div>
          {!liveMode && (
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} />
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <Label className="text-xs text-muted-foreground">Level</Label>
              <Select value={filterLevel} onValueChange={setFilterLevel}>
                <SelectTrigger className="h-8 w-32 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All levels</SelectItem>
                  <SelectItem value="INFO">INFO</SelectItem>
                  <SelectItem value="WARN">WARN</SelectItem>
                  <SelectItem value="ERROR">ERROR</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {!liveMode && (
              <div className="flex items-center gap-2">
                <Label className="text-xs text-muted-foreground">Job ID</Label>
                <Input
                  value={filterJobId}
                  onChange={e => { setFilterJobId(e.target.value); setPage(0) }}
                  placeholder="Filter by job ID..."
                  className="h-8 text-xs w-48 font-mono"
                />
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className={liveMode ? 'max-h-[60vh] overflow-y-auto' : ''}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-40">Timestamp</TableHead>
                  <TableHead className="w-16">Level</TableHead>
                  <TableHead className="w-32">Job</TableHead>
                  <TableHead>Table</TableHead>
                  <TableHead>Message</TableHead>
                  <TableHead className="w-28 text-right">Processed</TableHead>
                  <TableHead className="w-20 text-right">Duration</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLive.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      {liveMode ? 'Waiting for live log events...' : 'No log entries found'}
                    </TableCell>
                  </TableRow>
                )}
                {filteredLive.map(log => (
                  <TableRow
                    key={log.id}
                    className={cn(
                      log.level === 'ERROR' && 'bg-red-50/50',
                      log.level === 'WARN' && 'bg-yellow-50/50'
                    )}
                  >
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatDate(log.timestamp)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={levelVariant(log.level) as never} className="text-xs">
                        {log.level}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {log.jobId ? log.jobId.slice(-8) : '—'}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {log.sourceSchema && log.sourceTable
                        ? `${log.sourceSchema}.${log.sourceTable}`
                        : '—'}
                    </TableCell>
                    <TableCell className={cn('text-sm', levelClass(log.level))}>
                      {log.message}
                    </TableCell>
                    <TableCell className="text-xs text-right text-muted-foreground">
                      {log.totalProcessed != null
                        ? new Intl.NumberFormat().format(log.totalProcessed)
                        : '—'}
                    </TableCell>
                    <TableCell className="text-xs text-right text-muted-foreground">
                      {log.durationMs != null ? `${log.durationMs}ms` : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div ref={bottomRef} />

          {!liveMode && logsPage && logsPage.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t">
              <p className="text-xs text-muted-foreground">
                Page {logsPage.number + 1} of {logsPage.totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(p => p - 1)}
                  disabled={logsPage.number === 0}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(p => p + 1)}
                  disabled={logsPage.number >= logsPage.totalPages - 1}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
