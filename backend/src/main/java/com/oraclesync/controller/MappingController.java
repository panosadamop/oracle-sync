package com.oraclesync.controller;

import com.oraclesync.model.TableMapping;
import com.oraclesync.repository.TableMappingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/mappings")
@RequiredArgsConstructor
public class MappingController {

    private final TableMappingRepository repository;

    @GetMapping
    public List<TableMapping> getAll(
            @RequestParam(required = false) String schema,
            @RequestParam(required = false) Boolean enabled) {
        if (schema != null) return repository.findBySourceSchema(schema);
        if (enabled != null) return repository.findByEnabled(enabled);
        return repository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<TableMapping> getById(@PathVariable String id) {
        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public TableMapping create(@RequestBody TableMapping mapping) {
        mapping.setId(null);
        mapping.setCreatedAt(LocalDateTime.now());
        mapping.setUpdatedAt(LocalDateTime.now());
        return repository.save(mapping);
    }

    @PutMapping("/{id}")
    public ResponseEntity<TableMapping> update(@PathVariable String id,
                                                @RequestBody TableMapping mapping) {
        if (!repository.existsById(id)) return ResponseEntity.notFound().build();
        mapping.setId(id);
        mapping.setUpdatedAt(LocalDateTime.now());
        return ResponseEntity.ok(repository.save(mapping));
    }

    @PatchMapping("/{id}/toggle")
    public ResponseEntity<TableMapping> toggle(@PathVariable String id) {
        return repository.findById(id).map(m -> {
            m.setEnabled(!m.isEnabled());
            m.setUpdatedAt(LocalDateTime.now());
            return ResponseEntity.ok(repository.save(m));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id) {
        if (!repository.existsById(id)) return ResponseEntity.notFound().build();
        repository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
