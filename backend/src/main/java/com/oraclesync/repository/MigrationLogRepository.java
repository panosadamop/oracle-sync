package com.oraclesync.repository;

import com.oraclesync.model.MigrationLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface MigrationLogRepository extends MongoRepository<MigrationLog, String> {
    Page<MigrationLog> findByJobId(String jobId, Pageable pageable);
    Page<MigrationLog> findAllByOrderByTimestampDesc(Pageable pageable);
    Page<MigrationLog> findByLevelAndTimestampBetweenOrderByTimestampDesc(
            MigrationLog.LogLevel level, LocalDateTime from, LocalDateTime to, Pageable pageable);
    Page<MigrationLog> findByTimestampBetweenOrderByTimestampDesc(
            LocalDateTime from, LocalDateTime to, Pageable pageable);
    Page<MigrationLog> findBySourceSchemaAndSourceTableOrderByTimestampDesc(
            String schema, String table, Pageable pageable);
    List<MigrationLog> findByJobIdOrderByTimestampAsc(String jobId);
}
