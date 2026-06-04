package com.oraclesync.controller;

import com.oraclesync.service.MetadataService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/metadata")
@RequiredArgsConstructor
public class MetadataController {

    private final MetadataService metadataService;

    @GetMapping("/source/schemas")
    public ResponseEntity<List<String>> getSourceSchemas() {
        return ResponseEntity.ok(metadataService.getSourceSchemas());
    }

    @GetMapping("/target/schemas")
    public ResponseEntity<List<String>> getTargetSchemas() {
        return ResponseEntity.ok(metadataService.getTargetSchemas());
    }

    @GetMapping("/source/schemas/{schema}/tables")
    public ResponseEntity<List<Map<String, Object>>> getSourceTables(@PathVariable String schema) {
        return ResponseEntity.ok(metadataService.getSourceTables(schema));
    }

    @GetMapping("/target/schemas/{schema}/tables")
    public ResponseEntity<List<Map<String, Object>>> getTargetTables(@PathVariable String schema) {
        return ResponseEntity.ok(metadataService.getTargetTables(schema));
    }

    @GetMapping("/source/schemas/{schema}/tables/{table}/columns")
    public ResponseEntity<List<Map<String, Object>>> getSourceColumns(
            @PathVariable String schema, @PathVariable String table) {
        return ResponseEntity.ok(metadataService.getSourceColumns(schema, table));
    }

    @GetMapping("/target/schemas/{schema}/tables/{table}/columns")
    public ResponseEntity<List<Map<String, Object>>> getTargetColumns(
            @PathVariable String schema, @PathVariable String table) {
        return ResponseEntity.ok(metadataService.getTargetColumns(schema, table));
    }

    @GetMapping("/auto-map")
    public ResponseEntity<List<Map<String, Object>>> autoMap(
            @RequestParam String sourceSchema,
            @RequestParam String sourceTable,
            @RequestParam String targetSchema,
            @RequestParam String targetTable) {
        return ResponseEntity.ok(metadataService.buildAutoColumnMappings(
                sourceSchema, sourceTable, targetSchema, targetTable));
    }

    @GetMapping("/source/row-count")
    public ResponseEntity<Map<String, Long>> getRowCount(
            @RequestParam String schema,
            @RequestParam String table,
            @RequestParam(required = false) String whereClause) {
        long count = metadataService.getSourceRowCount(schema, table, whereClause);
        return ResponseEntity.ok(Map.of("count", count));
    }
}
