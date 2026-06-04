import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { transformationsApi } from '@/api/transformations'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Card, CardContent } from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import type { TransformationRule } from '@/types'
import TransformationForm from './TransformationForm'

const TYPE_COLORS: Record<string, 'default' | 'info' | 'success' | 'warning'> = {
  NONE: 'default', TRIM: 'info', UPPERCASE: 'info', LOWERCASE: 'info',
  NULL_REPLACE: 'warning', TYPE_CAST: 'success', VALUE_MAP: 'success',
  EXPRESSION: 'warning', DATE_FORMAT: 'info', NUMBER_FORMAT: 'info', SUBSTRING: 'info',
}

export default function TransformationsPage() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const [editTarget, setEditTarget] = useState<TransformationRule | null>(null)
  const [showForm, setShowForm] = useState(false)

  const { data: rules = [], isLoading } = useQuery({
    queryKey: ['transformations'],
    queryFn: () => transformationsApi.getAll(),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => transformationsApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transformations'] })
      toast({ title: 'Transformation rule deleted' })
    },
  })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Transformation Rules</h1>
          <p className="text-sm text-muted-foreground">{rules.length} rules configured</p>
        </div>
        <Button onClick={() => { setEditTarget(null); setShowForm(true) }}>
          <Plus className="h-4 w-4" />
          New Rule
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Configuration</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && (
                <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              )}
              {!isLoading && rules.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    No transformation rules yet. Click "New Rule" to create one.
                  </TableCell>
                </TableRow>
              )}
              {rules.map(rule => (
                <TableRow key={rule.id}>
                  <TableCell className="font-medium">{rule.name}</TableCell>
                  <TableCell>
                    <Badge variant={(TYPE_COLORS[rule.type] ?? 'default') as never}>{rule.type}</Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{rule.description ?? '—'}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground max-w-[240px] truncate">
                    {JSON.stringify(rule.config)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => { setEditTarget(rule); setShowForm(true) }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => rule.id && deleteMutation.mutate(rule.id)}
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
        <TransformationForm
          rule={editTarget}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            qc.invalidateQueries({ queryKey: ['transformations'] })
            setShowForm(false)
          }}
        />
      )}
    </div>
  )
}
