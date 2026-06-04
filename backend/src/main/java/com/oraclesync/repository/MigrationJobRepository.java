package com.oraclesync.repository;

import com.oraclesync.model.MigrationJob;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface MigrationJobRepository extends MongoRepository<MigrationJob, String> {
    Page<MigrationJob> findAllByOrderByStartedAtDesc(Pageable pageable);
    List<MigrationJob> findByScheduleConfigId(String scheduleConfigId);
    List<MigrationJob> findByStatus(MigrationJob.JobStatus status);
}
