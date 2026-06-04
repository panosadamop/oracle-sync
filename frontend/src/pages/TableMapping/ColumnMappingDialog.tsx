import { useState, useEffect } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { metadataApi } from '@/api/metadata'
import { transformationsApi } from '@/api/transformations'
import { mappingsApi } from '@/api/mappings'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/components/ui/use-toast'
import { Wand2, RefreshCw } from 'lucide-react'
import type { ColumnMapping, TableMapping } from '@/types'

interface Props {
  mapping: TableMapping
  onClose: () => void
  onSaved: (updated: TableMapping) => void
}

export default function ColumnMappingDialog({ mapping, onClose, onSaved }: Props) {
  const { toast } = useToast()
  const [columns, setColumns] = useState<ColumnMapping[]>(mapping.columnMappings ?? [])

  const { data: sourceColumns = [] } = useQuery({
    queryKey: ['source-columns', mapping.sourceSchema, mapping.sourceTable],
    queryFn: () => metadataApi.getSourceColumns(mapping.sourceSchema, mapping.sourceTable),
  })

  const { data: targetColumns = [] } = useQuery({
    queryKey: ['target-columns', mapping.targetSchema, mapping.targetTable],
    queryFn: () => metadataApi.getTargetColumns(mapping.targetSchema, mapping.targetTable),
  })

  const { data: transformations = [] } = useQuery({
    queryKey: ['transformations'],
    queryFn: () => transformationsApi.getAll(),
  })

  const saveMutation = useMutation({
    mutationFn: (cols: ColumnMapping[]) =>
      mappingsApi.update(mapping.id!, { ...mapping, columnMappings: cols }),
    onSuccess: (updated) => {
      toast({ title: 'Column mappings saved' })
      onSaved(updated)
    },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })

  async function autoMap() {
    try {
      const result = await metadataApi.autoMap(
        mapping.sourceSchema, mapping.sourceTable,
        mapping.targetSchema, mapping.targetTable
      )
      const mapped: ColumnMapping[] = result.map((r: Record<string, unknown>) => ({
        sourceColumn: r.sourceColumn as string,
        targetColumn: r.targetColumn as string | null,
        sourceDataType: r.sourceDataType as string,
        enabled: true,
      }))
      setColumns(mapped)
      toast({ title: `Auto-mapped ${mapped.filter(m => m.targetColumn).length} columns` })
    } catch {
      toast({ title: 'Auto-map failed', variant: 'destructive' })
    }
  }

  function updateColumn(idx: number, field: keyof ColumnMapping, value: unknown) {
    setColumns(cols => cols.map((c, i) => i === idx ? { ...c, [field]: value } : c))
  }

  const targetColNames = targetColumns.map(c => c.columnName)
  const mappedCount = columns.filter(c => c.enabled && c.targetColumn).length

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>
            Column Mappings — {mapping.sourceSchema}.{mapping.sourceTable}
            <span className="text-muted-foreground mx-2">→</span>
            {mapping.targetSchema}.{mapping.targetTable}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            {mappedCount} of {columns.length} source columns mapped
          </p>
        </DialogHeader>

        <div className="flex gap-2 mb-2">
          <Button variant="outline" size="sm" onClick={autoMap}>
            <RefreshCw className="h-3.5 w-3.5 mr-1" />
            Auto-map by name
          </Button>
        </div>

        <div className="flex-1 overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8">On</TableHead>
                <TableHead>Source Column</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>→</TableHead>
                <TableHead>Target Column</TableHead>
                <TableHead>
                  <div className="flex items-center gap-1">
                    <Wand2 className="h-3.5 w-3.5" />
                    Transformation
                  </div>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {columns.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-6 text-muted-foreground">
                    Click "Auto-map by name" to populate columns, or add them manually.
                  </TableCell>
                </TableRow>
              )}
              {columns.map((col, idx) => (
                <TableRow key={col.sourceColumn} className={!col.enabled ? 'opacity-40' : ''}>
                  <TableCell>
                    <Switch
                      checked={col.enabled}
                      onCheckedChange={v => updateColumn(idx, 'enabled', v)}
                    />
                  </TableCell>
                  <TableCell className="font-mono text-xs font-medium">{col.sourceColumn}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">{col.sourceDataType}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">→</TableCell>
                  <TableCell>
                    <Select
                      value={col.targetColumn ?? '__none__'}
                      onValueChange={v => updateColumn(idx, 'targetColumn', v === '__none__' ? null : v)}
                      disabled={!col.enabled}
                    >
                      <SelectTrigger className="h-8 text-xs font-mono">
                        <SelectValue placeholder="Not mapped" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">— Not mapped —</SelectItem>
                        {targetColNames.map(name => (
                          <SelectItem key={name} value={name}>{name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select
                      value={col.transformationId ?? '__none__'}
                      onValueChange={v => updateColumn(idx, 'transformationId', v === '__none__' ? undefined : v)}
                      disabled={!col.enabled}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="None" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">None</SelectItem>
                        {transformations.map(t => (
                          <SelectItem key={t.id} value={t.id!}>
                            {t.name} ({t.type})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <DialogFooter className="pt-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => saveMutation.mutate(columns)} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? 'Saving...' : 'Save Column Mappings'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
