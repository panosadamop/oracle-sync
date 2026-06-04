package com.oraclesync.controller;

import com.oraclesync.model.MigrationJob;
import com.oraclesync.model.ScheduleConfig;
import com.oraclesync.repository.MigrationJobRepository;
import com.oraclesync.repository.ScheduleConfigRepository;
import com.oraclesync.service.MigrationEngine;
import com.oraclesync.service.SchedulerService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/schedules")
@RequiredArgsConstructor
public class SchedulerController {

    private final ScheduleConfigRepository scheduleConfigRepo;
    private final MigrationJobRepository jobRepo;
    private final SchedulerService schedulerService;
    private final MigrationEngine migrationEngine;

    @GetMapping
    public List<ScheduleConfig> getAll() {
        return scheduleConfigRepo.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<ScheduleConfig> getById(@PathVariable String id) {
        return scheduleConfigRepo.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ScheduleConfig create(@RequestBody ScheduleConfig config) {
        config.setId(null);
        config.setCreatedAt(LocalDateTime.now());
        config.setUpdatedAt(LocalDateTime.now());
        ScheduleConfig saved = scheduleConfigRepo.save(config);
        if (saved.isEnabled()) {
            schedulerService.schedule(saved);
        }
        return saved;
    }

    @PutMapping("/{id}")
    public ResponseEntity<ScheduleConfig> update(@PathVariable String id,
                                                   @RequestBody ScheduleConfig config) {
        if (!scheduleConfigRepo.existsById(id)) return ResponseEntity.notFound().build();
        config.setId(id);
        config.setUpdatedAt(LocalDateTime.now());
        ScheduleConfig saved = scheduleConfigRepo.save(config);
        schedulerService.schedule(saved);
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id) {
        if (!scheduleConfigRepo.existsById(id)) return ResponseEntity.notFound().build();
        schedulerService.cancel(id);
        scheduleConfigRepo.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/run")
    public ResponseEntity<MigrationJob> triggerNow(@PathVariable String id) {
        ScheduleConfig config = scheduleConfigRepo.findById(id).orElse(null);
        if (config == null) return ResponseEntity.notFound().build();

        MigrationJob job = migrationEngine.createJob(
                config.getTableMappingIds(), id, "MANUAL", config.getBulkSizeOverride());
        migrationEngine.executeJob(job, config.getBulkSizeOverride());
        return ResponseEntity.ok(job);
    }

    @PostMapping("/run-adhoc")
    public ResponseEntity<MigrationJob> runAdhoc(@RequestBody Map<String, Object> body) {
        @SuppressWarnings("unchecked")
        List<String> mappingIds = (List<String>) body.get("tableMappingIds");
        Integer bulkSize = body.get("bulkSize") != null
                ? Integer.parseInt(body.get("bulkSize").toString()) : null;

        MigrationJob job = migrationEngine.createJob(mappingIds, null, "MANUAL_ADHOC", bulkSize);
        migrationEngine.executeJob(job, bulkSize);
        return ResponseEntity.ok(job);
    }

    @PatchMapping("/{id}/enable")
    public ResponseEntity<ScheduleConfig> enable(@PathVariable String id) {
        return scheduleConfigRepo.findById(id).map(config -> {
            config.setEnabled(true);
            config.setUpdatedAt(LocalDateTime.now());
            ScheduleConfig saved = scheduleConfigRepo.save(config);
            schedulerService.schedule(saved);
            return ResponseEntity.ok(saved);
        }).orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/disable")
    public ResponseEntity<ScheduleConfig> disable(@PathVariable String id) {
        return scheduleConfigRepo.findById(id).map(config -> {
            config.setEnabled(false);
            config.setUpdatedAt(LocalDateTime.now());
            schedulerService.cancel(id);
            return ResponseEntity.ok(scheduleConfigRepo.save(config));
        }).orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{id}/jobs")
    public List<MigrationJob> getJobsForSchedule(@PathVariable String id) {
        return jobRepo.findByScheduleConfigId(id);
    }

    @GetMapping("/jobs")
    public Page<MigrationJob> getAllJobs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return jobRepo.findAllByOrderByStartedAtDesc(PageRequest.of(page, size));
    }

    @GetMapping("/jobs/{jobId}")
    public ResponseEntity<MigrationJob> getJob(@PathVariable String jobId) {
        return jobRepo.findById(jobId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}
