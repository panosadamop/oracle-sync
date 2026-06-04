package com.oraclesync.model;

import lombok.Data;

@Data
public class ColumnMapping {
    private String sourceColumn;
    private String targetColumn;
    private String sourceDataType;
    private String targetDataType;
    private String transformationId;
    private boolean enabled = true;
    private boolean nullable = true;
}
