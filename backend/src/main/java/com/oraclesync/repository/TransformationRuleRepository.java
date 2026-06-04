package com.oraclesync.repository;

import com.oraclesync.model.TransformationRule;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface TransformationRuleRepository extends MongoRepository<TransformationRule, String> {
    List<TransformationRule> findByType(TransformationRule.TransformationType type);
}
