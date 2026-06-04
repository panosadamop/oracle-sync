import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { transformationsApi } from '@/api/transformations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { useToast } from '@/components/ui/use-toast'
import type { TransformationRule, TransformationType } from '@/types'

interface Props {
  rule: TransformationRule | null
  onClose: () => void
  onSaved: () => void
}

const TYPES: TransformationType[] = [
  'NONE', 'TRIM', 'UPPERCASE', 'LOWERCASE', 'NULL_REPLACE',
  'TYPE_CAST', 'VALUE_MAP', 'EXPRESSION', 'DATE_FORMAT', 'NUMBER_FORMAT', 'SUBSTRING',
]

const TYPE_DESCRIPTIONS: Record<TransformationType, string> = {
  NONE: 'Pass-through — no transformation applied',
  TRIM: 'Trim leading/trailing whitespace',
  UPPERCASE: 'Convert string to uppercase',
  LOWERCASE: 'Convert string to lowercase',
  NULL_REPLACE: 'Replace NULL with a default value',
  TYPE_CAST: 'Cast value to a different type (String, Integer, Long, Double, Boolean)',
  VALUE_MAP: 'Map specific values (e.g. Y→true, N→false)',
  EXPRESSION: 'Spring SpEL expression using #value variable',
  DATE_FORMAT: 'Reformat dates between patterns',
  NUMBER_FORMAT: 'Set decimal scale and rounding mode',
  SUBSTRING: 'Extract substring by start/end index',
}

const defaults: TransformationRule = {
  name: '', type: 'NONE', config: {},
}

export default function TransformationForm({ rule, onClose, onSaved }: Props) {
  const { toast } = useToast()
  const [form, setForm] = useState<TransformationRule>(rule ?? defaults)
  const [configText, setConfigText] = useState(JSON.stringify(rule?.config ?? {}, null, 2))
  const [configError, setConfigError] = useState('')

  const saveMutation = useMutation({
    mutationFn: (data: TransformationRule) =>
      data.id ? transformationsApi.update(data.id, data) : transformationsApi.create(data),
    onSuccess: () => {
      toast({ title: rule ? 'Rule updated' : 'Rule created' })
      onSaved()
    },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })

  function handleTypeChange(type: TransformationType) {
    const defaultConfigs: Partial<Record<TransformationType, object>> = {
      NULL_REPLACE: { defaultValue: '' },
      TYPE_CAST: { targetType: 'String' },
      VALUE_MAP: { mappings: { Y: 'true', N: 'false' }, defaultValue: null },
      EXPRESSION: { expression: '#value' },
      DATE_FORMAT: { sourcePattern: 'yyyy-MM-dd', targetPattern: 'yyyyMMdd' },
      NUMBER_FORMAT: { scale: '2', roundingMode: 'HALF_UP' },
      SUBSTRING: { start: '0', end: '10' },
    }
    const cfg = defaultConfigs[type] ?? {}
    setForm(f => ({ ...f, type, config: cfg }))
    setConfigText(JSON.stringify(cfg, null, 2))
  }

  function handleConfigChange(text: string) {
    setConfigText(text)
    try {
      const parsed = JSON.parse(text)
      setForm(f => ({ ...f, config: parsed }))
      setConfigError('')
    } catch {
      setConfigError('Invalid JSON')
    }
  }

  function handleSave() {
    if (configError) return
    saveMutation.mutate(form)
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{rule ? 'Edit Transformation Rule' : 'New Transformation Rule'}</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label>Name</Label>
            <Input
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Y/N to boolean"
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
            <Label>Type</Label>
            <Select value={form.type} onValueChange={v => handleTypeChange(v as TransformationType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {TYPES.map(t => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{TYPE_DESCRIPTIONS[form.type]}</p>
          </div>

          {form.type !== 'NONE' && form.type !== 'TRIM' &&
           form.type !== 'UPPERCASE' && form.type !== 'LOWERCASE' && (
            <div className="grid gap-2">
              <Label>Configuration (JSON)</Label>
              <Textarea
                value={configText}
                onChange={e => handleConfigChange(e.target.value)}
                className="font-mono text-xs"
                rows={6}
              />
              {configError && <p className="text-xs text-destructive">{configError}</p>}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={handleSave}
            disabled={saveMutation.isPending || !form.name || !!configError}
          >
            {saveMutation.isPending ? 'Saving...' : 'Save Rule'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
