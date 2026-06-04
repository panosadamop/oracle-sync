import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mappingsApi } from '@/api/mappings'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'
import { Plus, Pencil, Trash2, Layers } from 'lucide-react'
import { formatDate, formatNumber } from '@/lib/utils'
import type { TableMapping } from '@/types'
import MappingForm from './MappingForm'
import ColumnMappingDialog from './ColumnMappingDialog'

export default function TableMappingPage() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const [editTarget, setEditTarget] = useState<TableMapping | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [columnTarget, setColumnTarget] = useState<TableMapping | null>(null)

  const { data: mappings = [], isLoading } = useQuery({
    queryKey: ['mappings'],
    queryFn: () => mappingsApi.getAll(),
  })

  const toggleMutation = useMutation({
    mutationFn: (id: string) => mappingsApi.toggle(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['mappings'] }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => mappingsApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['mappings'] })
      toast({ title: 'Mapping deleted' })
    },
  })

  function handleEdit(m: TableMapping) {
    setEditTarget(m)
    setShowForm(true)
  }

  function handleNew() {
    setEditTarget(null)
    setShowForm(true)
  }

  function handleClose() {
    setShowForm(false)
    setEditTarget(null)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Table Mappings</h1>
          <p className="text-sm text-muted-foreground">{mappings.length} mappings configured</p>
        </div>
        <Button onClick={handleNew}>
          <Plus className="h-4 w-4" />
          New Mapping
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Bulk Size</TableHead>
                <TableHead>Columns</TableHead>
                <TableHead>Last Sync</TableHead>
                <TableHead>Enabled</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">Loading...</TableCell>
                </TableRow>
              )}
              {!isLoading && mappings.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    No table mappings yet. Click "New Mapping" to get started.
                  </TableCell>
                </TableRow>
              )}
              {mappings.map(m => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium">{m.name}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {m.sourceSchema}.{m.sourceTable}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {m.targetSchema}.{m.targetTable}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{m.syncMode}</Badge>
                  </TableCell>
                  <TableCell>{formatNumber(m.bulkSize)}</TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 gap-1"
                      onClick={() => setColumnTarget(m)}
                    >
                      <Layers className="h-3 w-3" />
                      {m.columnMappings.filter(c => c.enabled).length}
                    </Button>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {m.lastSyncedAt ? formatDate(m.lastSyncedAt) : '—'}
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={m.enabled}
                      onCheckedChange={() => m.id && toggleMutation.mutate(m.id)}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(m)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => m.id && deleteMutation.mutate(m.id)}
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

      {showForm && (
        <MappingForm
          mapping={editTarget}
          onClose={handleClose}
          onSaved={() => {
            qc.invalidateQueries({ queryKey: ['mappings'] })
            handleClose()
          }}
        />
      )}

      {columnTarget && (
        <ColumnMappingDialog
          mapping={columnTarget}
          onClose={() => setColumnTarget(null)}
          onSaved={(updated) => {
            qc.invalidateQueries({ queryKey: ['mappings'] })
            setColumnTarget(updated)
          }}
        />
      )}
    </div>
  )
}
