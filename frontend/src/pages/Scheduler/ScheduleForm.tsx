import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { schedulerApi } from '@/api/scheduler'
import { mappingsApi } from '@/api/mappings'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { useToast } from '@/components/ui/use-toast'
import type { ScheduleConfig } from '@/types'

interface Props {
  schedule: ScheduleConfig | null
  onClose: () => void
  onSaved: () => void
}

const CRON_PRESETS = [
  { label: 'Every minute', value: '0 * * * * *' },
  { label: 'Every 5 minutes', value: '0 */5 * * * *' },
  { label: 'Every 15 minutes', value: '0 */15 * * * *' },
  { label: 'Every hour', value: '0 0 * * * *' },
  { label: 'Every day at midnight', value: '0 0 0 * * *' },
  { label: 'Every day at 2am', value: '0 0 2 * * *' },
  { label: 'Every Sunday at 3am', value: '0 0 3 * * SUN' },
  { label: 'Every Monday-Friday at 6am', value: '0 0 6 * * MON-FRI' },
]

const defaults: ScheduleConfig = {
  name: '', cronExpression: '0 0 2 * * *', enabled: true,
  tableMappingIds: [], status: 'IDLE',
}

export default function ScheduleForm({ schedule, onClose, onSaved }: Props) {
  const { toast } = useToast()
  const [form, setForm] = useState<ScheduleConfig>(schedule ?? defaults)

  const { data: mappings = [] } = useQuery({
    queryKey: ['mappings'],
    queryFn: () => mappingsApi.getAll({ enabled: true }),
  })

  const saveMutation = useMutation({
    mutationFn: (data: ScheduleConfig) =>
      data.id ? schedulerApi.update(data.id, data) : schedulerApi.create(data),
    onSuccess: () => {
      toast({ title: schedule ? 'Schedule updated' : 'Schedule created' })
      onSaved()
    },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })

  function toggleMapping(id: string) {
    setForm(f => ({
      ...f,
      tableMappingIds: f.tableMappingIds.includes(id)
        ? f.tableMappingIds.filter(x => x !== id)
        : [...f.tableMappingIds, id],
    }))
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{schedule ? 'Edit Schedule' : 'New Schedule'}</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label>Name</Label>
            <Input
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Nightly full sync"
            />
          </div>

          <div className="grid gap-2">
            <Label>Description</Label>
            <Input
              value={form.description ?? ''}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            />
          </div>

          <div className="grid gap-2">
            <Label>Cron Expression</Label>
            <Input
              value={form.cronExpression}
              onChange={e => setForm(f => ({ ...f, cronExpression: e.target.value }))}
              placeholder="0 0 2 * * *"
              className="font-mono"
            />
            <p className="text-xs text-muted-foreground">
              Format: second minute hour day-of-month month day-of-week
            </p>
            <div className="flex flex-wrap gap-1 mt-1">
              {CRON_PRESETS.map(p => (
                <button
                  key={p.value}
                  className="text-xs px-2 py-0.5 rounded border border-input bg-muted hover:bg-accent transition-colors"
                  onClick={() => setForm(f => ({ ...f, cronExpression: p.value }))}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-2">
            <Label>Bulk Size Override (optional)</Label>
            <Input
              type="number"
              value={form.bulkSizeOverride ?? ''}
              onChange={e => setForm(f => ({
                ...f,
                bulkSizeOverride: e.target.value ? parseInt(e.target.value) : undefined,
              }))}
              placeholder="Leave empty to use per-table setting"
              min={1}
              max={10000}
            />
          </div>

          <div className="grid gap-2">
            <Label>Table Mappings</Label>
            <p className="text-xs text-muted-foreground">
              Leave all unchecked to run all enabled mappings.
            </p>
            <div className="max-h-40 overflow-y-auto space-y-1 border rounded-md p-2">
              {mappings.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-2">No enabled mappings found</p>
              )}
              {mappings.map(m => (
                <label key={m.id} className="flex items-center gap-2 cursor-pointer hover:bg-muted px-1 py-0.5 rounded">
                  <input
                    type="checkbox"
                    checked={form.tableMappingIds.includes(m.id!)}
                    onChange={() => toggleMapping(m.id!)}
                  />
                  <span className="text-sm">{m.name}</span>
                  <span className="text-xs text-muted-foreground ml-auto font-mono">
                    {m.sourceSchema}.{m.sourceTable}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Switch
              checked={form.enabled}
              onCheckedChange={v => setForm(f => ({ ...f, enabled: v }))}
            />
            <Label>Enable schedule on save</Label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() => saveMutation.mutate(form)}
            disabled={saveMutation.isPending || !form.name || !form.cronExpression}
          >
            {saveMutation.isPending ? 'Saving...' : 'Save Schedule'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
