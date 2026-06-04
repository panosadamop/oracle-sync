package com.oraclesync.repository;

import com.oraclesync.model.TableMapping;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface TableMappingRepository extends MongoRepository<TableMapping, String> {
    List<TableMapping> findByEnabled(boolean enabled);
    List<TableMapping> findBySourceSchema(String schema);
    List<TableMapping> findBySourceSchemaAndSourceTable(String schema, String table);
    List<TableMapping> findByIdIn(List<String> ids);
}
