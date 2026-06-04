package com.oraclesync.controller;

import com.oraclesync.model.MigrationLog;
import com.oraclesync.repository.MigrationLogRepository;
import com.oraclesync.service.LogBroadcastService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/logs")
@RequiredArgsConstructor
public class LogController {

    private final MigrationLogRepository logRepository;
    private final LogBroadcastService broadcastService;

    @GetMapping
    public Page<MigrationLog> getLogs(
            @RequestParam(required = false) String jobId,
            @RequestParam(required = false) MigrationLog.LogLevel level,
            @RequestParam(required = false) String schema,
            @RequestParam(required = false) String table,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {

        PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "timestamp"));

        if (jobId != null) {
            return logRepository.findByJobId(jobId, pageable);
        }
        if (schema != null && table != null) {
            return logRepository.findBySourceSchemaAndSourceTableOrderByTimestampDesc(schema, table, pageable);
        }
        if (level != null && from != null && to != null) {
            return logRepository.findByLevelAndTimestampBetweenOrderByTimestampDesc(level, from, to, pageable);
        }
        if (from != null && to != null) {
            return logRepository.findByTimestampBetweenOrderByTimestampDesc(from, to, pageable);
        }
        return logRepository.findAllByOrderByTimestampDesc(pageable);
    }

    @GetMapping("/job/{jobId}")
    public List<MigrationLog> getJobLogs(@PathVariable String jobId) {
        return logRepository.findByJobIdOrderByTimestampAsc(jobId);
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamLogs() {
        return broadcastService.subscribe();
    }

    @DeleteMapping("/job/{jobId}")
    public ResponseEntity<Void> deleteJobLogs(@PathVariable String jobId) {
        List<MigrationLog> logs = logRepository.findByJobIdOrderByTimestampAsc(jobId);
        logRepository.deleteAll(logs);
        return ResponseEntity.noContent().build();
    }
}
