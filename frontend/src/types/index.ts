export interface ColumnMapping {
  sourceColumn: string
  targetColumn: string | null
  sourceDataType?: string
  targetDataType?: string
  transformationId?: string
  enabled: boolean
  nullable?: boolean
}

export interface TableMapping {
  id?: string
  name: string
  description?: string
  sourceSchema: string
  sourceTable: string
  whereClause?: string
  orderByColumn?: string
  targetSchema: string
  targetTable: string
  syncMode: 'INSERT' | 'MERGE' | 'REPLACE'
  primaryKeyColumn?: string
  truncateBeforeLoad: boolean
  bulkSize: number
  enabled: boolean
  columnMappings: ColumnMapping[]
  createdAt?: string
  updatedAt?: string
  lastSyncedAt?: string
}

export interface TransformationRule {
  id?: string
  name: string
  description?: string
  type: TransformationType
  config: Record<string, unknown>
  createdAt?: string
  updatedAt?: string
}

export type TransformationType =
  | 'NONE'
  | 'TRIM'
  | 'UPPERCASE'
  | 'LOWERCASE'
  | 'NULL_REPLACE'
  | 'TYPE_CAST'
  | 'VALUE_MAP'
  | 'EXPRESSION'
  | 'DATE_FORMAT'
  | 'NUMBER_FORMAT'
  | 'SUBSTRING'

export interface ScheduleConfig {
  id?: string
  name: string
  description?: string
  cronExpression: string
  enabled: boolean
  tableMappingIds: string[]
  bulkSizeOverride?: number
  status: ScheduleStatus
  lastRun?: string
  nextRun?: string
  lastJobId?: string
  createdAt?: string
  updatedAt?: string
}

export type ScheduleStatus = 'IDLE' | 'RUNNING' | 'COMPLETED' | 'FAILED'

export interface MigrationJob {
  id: string
  scheduleConfigId?: string
  triggeredBy: string
  status: JobStatus
  tableMappingIds: string[]
  totalRows: number
  processedRows: number
  failedRows: number
  startedAt?: string
  completedAt?: string
  errorMessage?: string
}

export type JobStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'

export interface MigrationLog {
  id: string
  jobId?: string
  scheduleConfigId?: string
  tableMappingId?: string
  sourceSchema?: string
  sourceTable?: string
  timestamp: string
  level: LogLevel
  message: string
  rowsInBatch?: number
  totalProcessed?: number
  durationMs?: number
}

export type LogLevel = 'INFO' | 'WARN' | 'ERROR'

export interface PageResponse<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number
  size: number
}

export interface OracleColumn {
  columnName: string
  dataType: string
  dataLength: number
  dataPrecision?: number
  dataScale?: number
  nullable: boolean
  columnId: number
}

export interface OracleTable {
  tableName: string
  estimatedRows: number
}
