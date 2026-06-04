package com.oraclesync.service;

import com.oraclesync.model.*;
import com.oraclesync.repository.MigrationJobRepository;
import com.oraclesync.repository.TableMappingRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.*;

@Slf4j
@Service
public class MigrationEngine {

    private final JdbcTemplate sourceJdbc;
    private final JdbcTemplate targetJdbc;
    private final TableMappingRepository tableMappingRepo;
    private final MigrationJobRepository jobRepo;
    private final TransformationService transformationService;
    private final LogBroadcastService logService;
    private final MetadataService metadataService;

    public MigrationEngine(@Qualifier("sourceJdbcTemplate") JdbcTemplate sourceJdbc,
                           @Qualifier("targetJdbcTemplate") JdbcTemplate targetJdbc,
                           TableMappingRepository tableMappingRepo,
                           MigrationJobRepository jobRepo,
                           TransformationService transformationService,
                           LogBroadcastService logService,
                           MetadataService metadataService) {
        this.sourceJdbc = sourceJdbc;
        this.targetJdbc = targetJdbc;
        this.tableMappingRepo = tableMappingRepo;
        this.jobRepo = jobRepo;
        this.transformationService = transformationService;
        this.logService = logService;
        this.metadataService = metadataService;
    }

    @Value("${migration.default-bulk-size:1000}")
    private int defaultBulkSize;

    @Value("${migration.max-bulk-size:10000}")
    private int maxBulkSize;

    public MigrationJob createJob(List<String> tableMappingIds, String scheduleConfigId,
                                   String triggeredBy, Integer bulkSizeOverride) {
        List<String> resolvedIds = (tableMappingIds == null || tableMappingIds.isEmpty())
                ? tableMappingRepo.findByEnabled(true).stream().map(TableMapping::getId).toList()
                : tableMappingIds;

        MigrationJob job = new MigrationJob();
        job.setTableMappingIds(resolvedIds);
        job.setScheduleConfigId(scheduleConfigId);
        job.setTriggeredBy(triggeredBy);
        job.setStatus(MigrationJob.JobStatus.PENDING);
        job.setStartedAt(LocalDateTime.now());
        return jobRepo.save(job);
    }

    @Async("migrationExecutor")
    public void executeJob(MigrationJob job, Integer bulkSizeOverride) {
        job.setStatus(MigrationJob.JobStatus.RUNNING);
        job.setStartedAt(LocalDateTime.now());
        jobRepo.save(job);

        logService.emit(job.getId(), job.getScheduleConfigId(), null, null, null,
                MigrationLog.LogLevel.INFO,
                "Migration job started. Tables to process: " + job.getTableMappingIds().size(),
                null, 0L, null);

        long totalProcessed = 0;
        long totalFailed = 0;

        for (String mappingId : job.getTableMappingIds()) {
            Optional<TableMapping> mappingOpt = tableMappingRepo.findById(mappingId);
            if (mappingOpt.isEmpty()) {
                logService.emit(job.getId(), job.getScheduleConfigId(), mappingId, null, null,
                        MigrationLog.LogLevel.WARN,
                        "Table mapping not found, skipping: " + mappingId, null, totalProcessed, null);
                continue;
            }
            TableMapping mapping = mappingOpt.get();
            if (!mapping.isEnabled()) continue;

            try {
                long processed = migrateTable(job, mapping, bulkSizeOverride);
                totalProcessed += processed;
                job.setProcessedRows(totalProcessed);
                jobRepo.save(job);
            } catch (Exception e) {
                totalFailed++;
                job.setFailedRows(job.getFailedRows() + 1);
                logService.emit(job.getId(), job.getScheduleConfigId(), mappingId,
                        mapping.getSourceSchema(), mapping.getSourceTable(),
                        MigrationLog.LogLevel.ERROR,
                        "Table migration failed: " + e.getMessage(), null, totalProcessed, null);
                log.error("Migration failed for {}.{}: {}", mapping.getSourceSchema(),
                        mapping.getSourceTable(), e.getMessage(), e);
            }
        }

        job.setStatus(totalFailed > 0 ? MigrationJob.JobStatus.FAILED : MigrationJob.JobStatus.COMPLETED);
        job.setCompletedAt(LocalDateTime.now());
        job.setProcessedRows(totalProcessed);
        jobRepo.save(job);

        logService.emit(job.getId(), job.getScheduleConfigId(), null, null, null,
                totalFailed > 0 ? MigrationLog.LogLevel.WARN : MigrationLog.LogLevel.INFO,
                String.format("Migration job completed. Processed: %d rows, Failed tables: %d",
                        totalProcessed, totalFailed),
                null, totalProcessed, null);
    }

    private long migrateTable(MigrationJob job, TableMapping mapping, Integer bulkSizeOverride) {
        int bulkSize = resolveBulkSize(mapping.getBulkSize(), bulkSizeOverride);
        String srcSchema = mapping.getSourceSchema();
        String srcTable = mapping.getSourceTable();

        logService.emit(job.getId(), job.getScheduleConfigId(), mapping.getId(),
                srcSchema, srcTable, MigrationLog.LogLevel.INFO,
                String.format("Starting migration: %s.%s → %s.%s (bulkSize=%d, mode=%s)",
                        srcSchema, srcTable,
                        mapping.getTargetSchema(), mapping.getTargetTable(),
                        bulkSize, mapping.getSyncMode()),
                null, 0L, null);

        if (mapping.isTruncateBeforeLoad()) {
            truncateTarget(mapping);
        }

        long totalRows = metadataService.getSourceRowCount(srcSchema, srcTable, mapping.getWhereClause());
        job.setTotalRows(job.getTotalRows() + totalRows);
        jobRepo.save(job);

        logService.emit(job.getId(), job.getScheduleConfigId(), mapping.getId(),
                srcSchema, srcTable, MigrationLog.LogLevel.INFO,
                String.format("Source row count: %,d", totalRows), null, 0L, null);

        List<ColumnMapping> enabledCols = mapping.getColumnMappings().stream()
                .filter(ColumnMapping::isEnabled)
                .filter(cm -> cm.getTargetColumn() != null && !cm.getTargetColumn().isBlank())
                .toList();

        long processed = 0;
        long offset = 0;

        while (offset < totalRows) {
            long batchStart = System.currentTimeMillis();
            List<Map<String, Object>> rows = fetchBatch(srcSchema, srcTable,
                    mapping.getWhereClause(), mapping.getOrderByColumn(), offset, bulkSize);

            if (rows.isEmpty()) break;

            List<Map<String, Object>> transformed = transformRows(rows, enabledCols);

            writeBatch(mapping, transformed, enabledCols);

            processed += rows.size();
            offset += rows.size();
            long elapsed = System.currentTimeMillis() - batchStart;

            logService.emit(job.getId(), job.getScheduleConfigId(), mapping.getId(),
                    srcSchema, srcTable, MigrationLog.LogLevel.INFO,
                    String.format("Batch processed: %,d/%,d rows (%.1f%%)",
                            processed, totalRows, (double) processed / totalRows * 100),
                    (long) rows.size(), processed, elapsed);

            if (rows.size() < bulkSize) break;
        }

        mapping.setLastSyncedAt(LocalDateTime.now());

        logService.emit(job.getId(), job.getScheduleConfigId(), mapping.getId(),
                srcSchema, srcTable, MigrationLog.LogLevel.INFO,
                String.format("Completed %s.%s → %s.%s: %,d rows migrated",
                        srcSchema, srcTable,
                        mapping.getTargetSchema(), mapping.getTargetTable(), processed),
                null, processed, null);

        return processed;
    }

    private List<Map<String, Object>> fetchBatch(String schema, String table,
                                                   String whereClause, String orderByCol,
                                                   long offset, int limit) {
        StringBuilder sql = new StringBuilder();
        sql.append("SELECT * FROM \"").append(schema).append("\".\"").append(table).append("\"");
        if (whereClause != null && !whereClause.isBlank()) {
            sql.append(" WHERE ").append(whereClause);
        }
        if (orderByCol != null && !orderByCol.isBlank()) {
            sql.append(" ORDER BY \"").append(orderByCol).append("\"");
        }
        sql.append(" OFFSET ? ROWS FETCH NEXT ? ROWS ONLY");
        return sourceJdbc.queryForList(sql.toString(), offset, limit);
    }

    private List<Map<String, Object>> transformRows(List<Map<String, Object>> rows,
                                                     List<ColumnMapping> columnMappings) {
        List<Map<String, Object>> result = new ArrayList<>(rows.size());
        for (Map<String, Object> row : rows) {
            Map<String, Object> transformed = new LinkedHashMap<>();
            for (ColumnMapping cm : columnMappings) {
                Object value = row.get(cm.getSourceColumn().toUpperCase());
                if (cm.getTransformationId() != null && !cm.getTransformationId().isBlank()) {
                    value = transformationService.apply(cm.getTransformationId(), value);
                }
                transformed.put(cm.getTargetColumn(), value);
            }
            result.add(transformed);
        }
        return result;
    }

    private void writeBatch(TableMapping mapping, List<Map<String, Object>> rows,
                             List<ColumnMapping> columnMappings) {
        if (rows.isEmpty()) return;

        if (mapping.getSyncMode() == TableMapping.SyncMode.MERGE &&
                mapping.getPrimaryKeyColumn() != null) {
            writeMergeBatch(mapping, rows, columnMappings);
        } else {
            writeInsertBatch(mapping, rows, columnMappings);
        }
    }

    private void writeInsertBatch(TableMapping mapping, List<Map<String, Object>> rows,
                                   List<ColumnMapping> columnMappings) {
        List<String> cols = columnMappings.stream()
                .filter(ColumnMapping::isEnabled)
                .filter(cm -> cm.getTargetColumn() != null)
                .map(cm -> "\"" + cm.getTargetColumn() + "\"")
                .toList();

        String colList = String.join(", ", cols);
        String placeholders = String.join(", ", Collections.nCopies(cols.size(), "?"));
        String sql = "INSERT INTO \"" + mapping.getTargetSchema() + "\".\"" +
                     mapping.getTargetTable() + "\" (" + colList + ") VALUES (" + placeholders + ")";

        List<Object[]> batchArgs = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            Object[] args = columnMappings.stream()
                    .filter(ColumnMapping::isEnabled)
                    .filter(cm -> cm.getTargetColumn() != null)
                    .map(cm -> row.get(cm.getTargetColumn()))
                    .toArray();
            batchArgs.add(args);
        }
        targetJdbc.batchUpdate(sql, batchArgs);
    }

    private void writeMergeBatch(TableMapping mapping, List<Map<String, Object>> rows,
                                  List<ColumnMapping> columnMappings) {
        String pk = mapping.getPrimaryKeyColumn();
        List<ColumnMapping> nonPkCols = columnMappings.stream()
                .filter(ColumnMapping::isEnabled)
                .filter(cm -> cm.getTargetColumn() != null)
                .filter(cm -> !cm.getTargetColumn().equalsIgnoreCase(pk))
                .toList();

        String srcCols = columnMappings.stream()
                .filter(ColumnMapping::isEnabled)
                .filter(cm -> cm.getTargetColumn() != null)
                .map(cm -> "? AS \"" + cm.getTargetColumn() + "\"")
                .reduce((a, b) -> a + ", " + b).orElse("");

        String updateSet = nonPkCols.stream()
                .map(cm -> "t.\"" + cm.getTargetColumn() + "\" = s.\"" + cm.getTargetColumn() + "\"")
                .reduce((a, b) -> a + ", " + b).orElse("");

        String insertCols = columnMappings.stream()
                .filter(ColumnMapping::isEnabled)
                .filter(cm -> cm.getTargetColumn() != null)
                .map(cm -> "\"" + cm.getTargetColumn() + "\"")
                .reduce((a, b) -> a + ", " + b).orElse("");

        String insertVals = columnMappings.stream()
                .filter(ColumnMapping::isEnabled)
                .filter(cm -> cm.getTargetColumn() != null)
                .map(cm -> "s.\"" + cm.getTargetColumn() + "\"")
                .reduce((a, b) -> a + ", " + b).orElse("");

        String mergeSql = "MERGE INTO \"" + mapping.getTargetSchema() + "\".\"" +
                           mapping.getTargetTable() + "\" t " +
                           "USING (SELECT " + srcCols + " FROM DUAL) s " +
                           "ON (t.\"" + pk + "\" = s.\"" + pk + "\") " +
                           "WHEN MATCHED THEN UPDATE SET " + updateSet + " " +
                           "WHEN NOT MATCHED THEN INSERT (" + insertCols + ") VALUES (" + insertVals + ")";

        for (Map<String, Object> row : rows) {
            Object[] args = columnMappings.stream()
                    .filter(ColumnMapping::isEnabled)
                    .filter(cm -> cm.getTargetColumn() != null)
                    .map(cm -> row.get(cm.getTargetColumn()))
                    .toArray();
            targetJdbc.update(mergeSql, args);
        }
    }

    private void truncateTarget(TableMapping mapping) {
        String sql = "TRUNCATE TABLE \"" + mapping.getTargetSchema() + "\".\"" +
                     mapping.getTargetTable() + "\"";
        targetJdbc.execute(sql);
        log.info("Truncated target table {}.{}", mapping.getTargetSchema(), mapping.getTargetTable());
    }

    private int resolveBulkSize(int mappingBulkSize, Integer override) {
        int size = override != null ? override : mappingBulkSize;
        return Math.min(Math.max(size, 1), maxBulkSize);
    }
}
