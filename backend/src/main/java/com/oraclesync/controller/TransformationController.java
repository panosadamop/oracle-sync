package com.oraclesync.controller;

import com.oraclesync.model.TransformationRule;
import com.oraclesync.repository.TransformationRuleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/transformations")
@RequiredArgsConstructor
public class TransformationController {

    private final TransformationRuleRepository repository;

    @GetMapping
    public List<TransformationRule> getAll(
            @RequestParam(required = false) TransformationRule.TransformationType type) {
        if (type != null) return repository.findByType(type);
        return repository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<TransformationRule> getById(@PathVariable String id) {
        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public TransformationRule create(@RequestBody TransformationRule rule) {
        rule.setId(null);
        rule.setCreatedAt(LocalDateTime.now());
        rule.setUpdatedAt(LocalDateTime.now());
        return repository.save(rule);
    }

    @PutMapping("/{id}")
    public ResponseEntity<TransformationRule> update(@PathVariable String id,
                                                      @RequestBody TransformationRule rule) {
        if (!repository.existsById(id)) return ResponseEntity.notFound().build();
        rule.setId(id);
        rule.setUpdatedAt(LocalDateTime.now());
        return ResponseEntity.ok(repository.save(rule));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id) {
        if (!repository.existsById(id)) return ResponseEntity.notFound().build();
        repository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
