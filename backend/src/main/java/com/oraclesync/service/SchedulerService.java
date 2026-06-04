package com.oraclesync.service;

import com.oraclesync.model.MigrationJob;
import com.oraclesync.model.ScheduleConfig;
import com.oraclesync.repository.MigrationJobRepository;
import com.oraclesync.repository.ScheduleConfigRepository;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
import org.springframework.scheduling.support.CronTrigger;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ScheduledFuture;

@Slf4j
@Service
@RequiredArgsConstructor
public class SchedulerService {

    private final ThreadPoolTaskScheduler taskScheduler;
    private final ScheduleConfigRepository scheduleConfigRepo;
    private final MigrationJobRepository jobRepo;
    private final MigrationEngine migrationEngine;

    private final Map<String, ScheduledFuture<?>> activeTasks = new ConcurrentHashMap<>();

    @PostConstruct
    public void restoreSchedules() {
        List<ScheduleConfig> enabled = scheduleConfigRepo.findByEnabled(true);
        log.info("Restoring {} active schedules", enabled.size());
        enabled.forEach(this::schedule);
    }

    public void schedule(ScheduleConfig config) {
        cancelExisting(config.getId());
        if (!config.isEnabled()) return;

        CronTrigger trigger = new CronTrigger(config.getCronExpression());
        ScheduledFuture<?> future = taskScheduler.schedule(
                () -> runSchedule(config.getId()), trigger);
        activeTasks.put(config.getId(), future);
        log.info("Scheduled '{}' with cron: {}", config.getName(), config.getCronExpression());
    }

    public void cancel(String scheduleId) {
        cancelExisting(scheduleId);
        scheduleConfigRepo.findById(scheduleId).ifPresent(config -> {
            config.setEnabled(false);
            scheduleConfigRepo.save(config);
        });
    }

    public void triggerNow(String scheduleId) {
        scheduleConfigRepo.findById(scheduleId).ifPresent(config ->
                taskScheduler.execute(() -> runSchedule(scheduleId)));
    }

    private void runSchedule(String scheduleId) {
        ScheduleConfig config = scheduleConfigRepo.findById(scheduleId).orElse(null);
        if (config == null || !config.isEnabled()) return;

        log.info("Running schedule: {}", config.getName());
        config.setStatus(ScheduleConfig.ScheduleStatus.RUNNING);
        config.setLastRun(LocalDateTime.now());
        scheduleConfigRepo.save(config);

        MigrationJob job = migrationEngine.createJob(
                config.getTableMappingIds(),
                config.getId(),
                "SCHEDULE:" + config.getName(),
                config.getBulkSizeOverride());

        config.setLastJobId(job.getId());
        scheduleConfigRepo.save(config);

        try {
            migrationEngine.executeJob(job, config.getBulkSizeOverride());

            MigrationJob completed = jobRepo.findById(job.getId()).orElse(job);
            config.setStatus(completed.getStatus() == MigrationJob.JobStatus.COMPLETED
                    ? ScheduleConfig.ScheduleStatus.COMPLETED
                    : ScheduleConfig.ScheduleStatus.FAILED);
        } catch (Exception e) {
            log.error("Schedule '{}' execution failed: {}", config.getName(), e.getMessage(), e);
            config.setStatus(ScheduleConfig.ScheduleStatus.FAILED);
        }
        scheduleConfigRepo.save(config);
    }

    private void cancelExisting(String scheduleId) {
        ScheduledFuture<?> existing = activeTasks.remove(scheduleId);
        if (existing != null) {
            existing.cancel(false);
        }
    }

    public boolean isActive(String scheduleId) {
        ScheduledFuture<?> future = activeTasks.get(scheduleId);
        return future != null && !future.isDone() && !future.isCancelled();
    }
}
