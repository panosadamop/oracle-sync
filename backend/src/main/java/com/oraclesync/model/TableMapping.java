package com.oraclesync.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Data
@Document(collection = "table_mappings")
public class TableMapping {

    @Id
    private String id;

    private String name;
    private String description;

    // Source (Oracle 12)
    private String sourceSchema;
    private String sourceTable;
    private String whereClause;
    private String orderByColumn;

    // Target (Oracle 19)
    private String targetSchema;
    private String targetTable;

    // Sync behavior
    private SyncMode syncMode = SyncMode.INSERT;
    private String primaryKeyColumn;
    private boolean truncateBeforeLoad = false;

    // Bulk processing
    private int bulkSize = 1000;
    private boolean enabled = true;

    // Column-level mappings
    private List<ColumnMapping> columnMappings = new ArrayList<>();

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private LocalDateTime lastSyncedAt;

    public enum SyncMode {
        INSERT,
        MERGE,
        REPLACE
    }
}
