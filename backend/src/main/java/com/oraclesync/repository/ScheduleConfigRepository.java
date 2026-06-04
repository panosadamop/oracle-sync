package com.oraclesync.repository;

import com.oraclesync.model.ScheduleConfig;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface ScheduleConfigRepository extends MongoRepository<ScheduleConfig, String> {
    List<ScheduleConfig> findByEnabled(boolean enabled);
}
