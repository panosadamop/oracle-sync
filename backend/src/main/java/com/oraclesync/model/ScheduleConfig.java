package com.oraclesync.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Data
@Document(collection = "schedule_configs")
public class ScheduleConfig {

    @Id
    private String id;

    private String name;
    private String description;

    /** Spring-style cron expression: second minute hour day-of-month month day-of-week */
    private String cronExpression;

    private boolean enabled = true;

    /** Run all enabled mappings when empty, or target specific ones */
    private List<String> tableMappingIds = new ArrayList<>();

    /** Override the default bulk size for all tables in this job */
    private Integer bulkSizeOverride;

    private ScheduleStatus status = ScheduleStatus.IDLE;
    private LocalDateTime lastRun;
    private LocalDateTime nextRun;
    private String lastJobId;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public enum ScheduleStatus {
        IDLE,
        RUNNING,
        COMPLETED,
        FAILED
    }
}
