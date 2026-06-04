package com.oraclesync.model;

import lombok.Builder;
import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Data
@Builder
@Document(collection = "migration_logs")
public class MigrationLog {

    @Id
    private String id;

    @Indexed
    private String jobId;

    private String scheduleConfigId;
    private String tableMappingId;
    private String sourceSchema;
    private String sourceTable;

    @Indexed
    private LocalDateTime timestamp;

    private LogLevel level;
    private String message;

    private Long rowsInBatch;
    private Long totalProcessed;
    private Long durationMs;

    public enum LogLevel {
        INFO,
        WARN,
        ERROR
    }
}
