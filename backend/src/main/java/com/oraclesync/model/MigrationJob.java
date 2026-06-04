package com.oraclesync.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Data
@Document(collection = "migration_jobs")
public class MigrationJob {

    @Id
    private String id;

    private String scheduleConfigId;
    private String triggeredBy;

    private JobStatus status = JobStatus.PENDING;

    private List<String> tableMappingIds = new ArrayList<>();

    private long totalRows = 0;
    private long processedRows = 0;
    private long failedRows = 0;

    private LocalDateTime startedAt;
    private LocalDateTime completedAt;
    private String errorMessage;

    public enum JobStatus {
        PENDING,
        RUNNING,
        COMPLETED,
        FAILED,
        CANCELLED
    }
}
