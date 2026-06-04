package com.oraclesync.service;

import com.oraclesync.model.MigrationLog;
import com.oraclesync.repository.MigrationLogRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;

@Slf4j
@Service
@RequiredArgsConstructor
public class LogBroadcastService {

    private final MigrationLogRepository logRepository;
    private final List<SseEmitter> emitters = new CopyOnWriteArrayList<>();

    public SseEmitter subscribe() {
        SseEmitter emitter = new SseEmitter(Long.MAX_VALUE);
        emitters.add(emitter);
        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> emitters.remove(emitter));
        emitter.onError(e -> emitters.remove(emitter));
        return emitter;
    }

    public MigrationLog emit(String jobId, String scheduleConfigId, String tableMappingId,
                              String sourceSchema, String sourceTable,
                              MigrationLog.LogLevel level, String message,
                              Long rowsInBatch, Long totalProcessed, Long durationMs) {
        MigrationLog entry = MigrationLog.builder()
                .jobId(jobId)
                .scheduleConfigId(scheduleConfigId)
                .tableMappingId(tableMappingId)
                .sourceSchema(sourceSchema)
                .sourceTable(sourceTable)
                .timestamp(LocalDateTime.now())
                .level(level)
                .message(message)
                .rowsInBatch(rowsInBatch)
                .totalProcessed(totalProcessed)
                .durationMs(durationMs)
                .build();

        logRepository.save(entry);
        broadcast(entry);
        return entry;
    }

    private void broadcast(MigrationLog entry) {
        List<SseEmitter> dead = new CopyOnWriteArrayList<>();
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event()
                        .name("log")
                        .data(Map.of(
                                "id", entry.getId(),
                                "jobId", nullSafe(entry.getJobId()),
                                "timestamp", entry.getTimestamp().toString(),
                                "level", entry.getLevel().name(),
                                "message", entry.getMessage(),
                                "sourceSchema", nullSafe(entry.getSourceSchema()),
                                "sourceTable", nullSafe(entry.getSourceTable()),
                                "rowsInBatch", entry.getRowsInBatch() != null ? entry.getRowsInBatch() : 0,
                                "totalProcessed", entry.getTotalProcessed() != null ? entry.getTotalProcessed() : 0
                        )));
            } catch (IOException e) {
                dead.add(emitter);
            }
        }
        emitters.removeAll(dead);
    }

    private String nullSafe(String s) {
        return s != null ? s : "";
    }
}
