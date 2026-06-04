package com.oraclesync.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

@Data
@Document(collection = "transformation_rules")
public class TransformationRule {

    @Id
    private String id;

    private String name;
    private String description;
    private TransformationType type;

    /**
     * Type-specific configuration stored as a flexible map.
     *
     * EXPRESSION  → { "expression": "#value.toUpperCase()" }
     * VALUE_MAP   → { "mappings": { "Y": "true", "N": "false" }, "defaultValue": "false" }
     * DATE_FORMAT → { "sourcePattern": "yyyyMMdd", "targetPattern": "yyyy-MM-dd" }
     * NULL_REPLACE → { "defaultValue": "UNKNOWN" }
     * TYPE_CAST   → { "targetType": "String|Integer|Long|Double|Boolean" }
     * NUMBER_FORMAT → { "scale": "2", "roundingMode": "HALF_UP" }
     * SUBSTRING   → { "start": "0", "end": "10" }
     */
    private Map<String, Object> config = new HashMap<>();

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public enum TransformationType {
        NONE,
        TRIM,
        UPPERCASE,
        LOWERCASE,
        NULL_REPLACE,
        TYPE_CAST,
        VALUE_MAP,
        EXPRESSION,
        DATE_FORMAT,
        NUMBER_FORMAT,
        SUBSTRING
    }
}
