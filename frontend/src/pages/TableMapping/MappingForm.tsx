import { useEffect, useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { mappingsApi } from '@/api/mappings'
import { metadataApi } from '@/api/metadata'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { useToast } from '@/components/ui/use-toast'
import type { TableMapping } from '@/types'

interface Props {
  mapping: TableMapping | null
  onClose: () => void
  onSaved: () => void
}

const defaults: TableMapping = {
  name: '', sourceSchema: '', sourceTable: '', targetSchema: '', targetTable: '',
  syncMode: 'INSERT', bulkSize: 1000, enabled: true, truncateBeforeLoad: false, columnMappings: [],
}

export default function MappingForm({ mapping, onClose, onSaved }: Props) {
  const { toast } = useToast()
  const [form, setForm] = useState<TableMapping>(mapping ?? defaults)

  const { data: sourceSchemas = [] } = useQuery({
    queryKey: ['source-schemas'], queryFn: () => metadataApi.getSourceSchemas(),
  })
  const { data: targetSchemas = [] } = useQuery({
    queryKey: ['target-schemas'], queryFn: () => metadataApi.getTargetSchemas(),
  })
  const { data: sourceTables = [] } = useQuery({
    queryKey: ['source-tables', form.sourceSchema],
    queryFn: () => metadataApi.getSourceTables(form.sourceSchema),
    enabled: !!form.sourceSchema,
  })
  const { data: targetTables = [] } = useQuery({
    queryKey: ['target-tables', form.targetSchema],
    queryFn: () => metadataApi.getTargetTables(form.targetSchema),
    enabled: !!form.targetSchema,
  })

  const saveMutation = useMutation({
    mutationFn: (data: TableMapping) =>
      data.id ? mappingsApi.update(data.id, data) : mappingsApi.create(data),
    onSuccess: () => {
      toast({ title: mapping ? 'Mapping updated' : 'Mapping created' })
      onSaved()
    },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })

  function set<K extends keyof TableMapping>(key: K, value: TableMapping[K]) {
    setForm(f => ({ ...f, [key]: value }))
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{mapping ? 'Edit Mapping' : 'New Table Mapping'}</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label>Name</Label>
            <Input value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Orders sync" />
          </div>
          <div className="grid gap-2">
            <Label>Description</Label>
            <Input value={form.description ?? ''} onChange={e => set('description', e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-3">
              <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Source (Oracle 12)</p>
              <div className="grid gap-2">
                <Label>Schema</Label>
                <Select value={form.sourceSchema} onValueChange={v => set('sourceSchema', v)}>
                  <SelectTrigger><SelectValue placeholder="Select schema" /></SelectTrigger>
                  <SelectContent>
                    {sourceSchemas.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Table</Label>
                <Select value={form.sourceTable} onValueChange={v => set('sourceTable', v)} disabled={!form.sourceSchema}>
                  <SelectTrigger><SelectValue placeholder="Select table" /></SelectTrigger>
                  <SelectContent>
                    {sourceTables.map(t => <SelectItem key={t.tableName} value={t.tableName}>{t.tableName}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>WHERE Clause (optional)</Label>
                <Textarea
                  value={form.whereClause ?? ''}
                  onChange={e => set('whereClause', e.target.value)}
                  placeholder="status = 'ACTIVE'"
                  rows={2}
                />
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Target (Oracle 19)</p>
              <div className="grid gap-2">
                <Label>Schema</Label>
                <Select value={form.targetSchema} onValueChange={v => set('targetSchema', v)}>
                  <SelectTrigger><SelectValue placeholder="Select schema" /></SelectTrigger>
                  <SelectContent>
                    {targetSchemas.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Table</Label>
                <Select value={form.targetTable} onValueChange={v => set('targetTable', v)} disabled={!form.targetSchema}>
                  <SelectTrigger><SelectValue placeholder="Select table" /></SelectTrigger>
                  <SelectContent>
                    {targetTables.map(t => <SelectItem key={t.tableName} value={t.tableName}>{t.tableName}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="grid gap-2">
              <Label>Sync Mode</Label>
              <Select value={form.syncMode} onValueChange={v => set('syncMode', v as TableMapping['syncMode'])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="INSERT">INSERT</SelectItem>
                  <SelectItem value="MERGE">MERGE (Upsert)</SelectItem>
                  <SelectItem value="REPLACE">REPLACE</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.syncMode === 'MERGE' && (
              <div className="grid gap-2">
                <Label>Primary Key Column</Label>
                <Input value={form.primaryKeyColumn ?? ''} onChange={e => set('primaryKeyColumn', e.target.value)} placeholder="ID" />
              </div>
            )}
            <div className="grid gap-2">
              <Label>Bulk Size</Label>
              <Input
                type="number"
                value={form.bulkSize}
                onChange={e => set('bulkSize', parseInt(e.target.value) || 1000)}
                min={1} max={10000}
              />
            </div>
          </div>

          <div className="flex gap-6">
            <div className="flex items-center gap-2">
              <Switch checked={form.enabled} onCheckedChange={v => set('enabled', v)} />
              <Label>Enabled</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={form.truncateBeforeLoad} onCheckedChange={v => set('truncateBeforeLoad', v)} />
              <Label>Truncate target before load</Label>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() => saveMutation.mutate(form)}
            disabled={saveMutation.isPending || !form.name || !form.sourceTable || !form.targetTable}
          >
            {saveMutation.isPending ? 'Saving...' : 'Save Mapping'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
