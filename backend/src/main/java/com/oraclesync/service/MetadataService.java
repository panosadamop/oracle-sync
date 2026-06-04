package com.oraclesync.service;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class MetadataService {

    private final JdbcTemplate sourceJdbc;
    private final JdbcTemplate targetJdbc;

    public MetadataService(@Qualifier("sourceJdbcTemplate") JdbcTemplate sourceJdbc,
                           @Qualifier("targetJdbcTemplate") JdbcTemplate targetJdbc) {
        this.sourceJdbc = sourceJdbc;
        this.targetJdbc = targetJdbc;
    }

    public List<String> getSourceSchemas() {
        return querySchemas(sourceJdbc);
    }

    public List<String> getTargetSchemas() {
        return querySchemas(targetJdbc);
    }

    public List<Map<String, Object>> getSourceTables(String schema) {
        return queryTables(sourceJdbc, schema);
    }

    public List<Map<String, Object>> getTargetTables(String schema) {
        return queryTables(targetJdbc, schema);
    }

    public List<Map<String, Object>> getSourceColumns(String schema, String table) {
        return queryColumns(sourceJdbc, schema, table);
    }

    public List<Map<String, Object>> getTargetColumns(String schema, String table) {
        return queryColumns(targetJdbc, schema, table);
    }

    public long getSourceRowCount(String schema, String table, String whereClause) {
        String sql = "SELECT COUNT(*) FROM \"" + schema + "\".\"" + table + "\"";
        if (whereClause != null && !whereClause.isBlank()) {
            sql += " WHERE " + whereClause;
        }
        Long count = sourceJdbc.queryForObject(sql, Long.class);
        return count != null ? count : 0L;
    }

    private List<String> querySchemas(JdbcTemplate jdbc) {
        String sql = "SELECT DISTINCT owner FROM all_tables " +
                     "WHERE owner NOT IN ('SYS','SYSTEM','DBSNMP','OUTLN','XDB','APEX_030200'," +
                     "'CTXSYS','EXFSYS','MDSYS','OLAPSYS','ORDSYS','WMSYS','SYSMAN') " +
                     "ORDER BY owner";
        return jdbc.queryForList(sql, String.class);
    }

    private List<Map<String, Object>> queryTables(JdbcTemplate jdbc, String schema) {
        String sql = "SELECT table_name, num_rows " +
                     "FROM all_tables WHERE owner = ? ORDER BY table_name";
        return jdbc.query(sql, (rs, rowNum) -> {
            Map<String, Object> row = new HashMap<>();
            row.put("tableName", rs.getString("table_name"));
            row.put("estimatedRows", rs.getLong("num_rows"));
            return row;
        }, schema.toUpperCase());
    }

    private List<Map<String, Object>> queryColumns(JdbcTemplate jdbc, String schema, String table) {
        String sql = "SELECT column_name, data_type, data_length, data_precision, data_scale, " +
                     "nullable, column_id " +
                     "FROM all_tab_columns " +
                     "WHERE owner = ? AND table_name = ? " +
                     "ORDER BY column_id";
        return jdbc.query(sql, (rs, rowNum) -> {
            Map<String, Object> col = new HashMap<>();
            col.put("columnName", rs.getString("column_name"));
            col.put("dataType", rs.getString("data_type"));
            col.put("dataLength", rs.getInt("data_length"));
            col.put("dataPrecision", rs.getObject("data_precision"));
            col.put("dataScale", rs.getObject("data_scale"));
            col.put("nullable", "Y".equals(rs.getString("nullable")));
            col.put("columnId", rs.getInt("column_id"));
            return col;
        }, schema.toUpperCase(), table.toUpperCase());
    }

    public List<Map<String, Object>> buildAutoColumnMappings(String sourceSchema, String sourceTable,
                                                              String targetSchema, String targetTable) {
        List<Map<String, Object>> sourceCols = getSourceColumns(sourceSchema, sourceTable);
        List<Map<String, Object>> targetCols = getTargetColumns(targetSchema, targetTable);

        Map<String, Map<String, Object>> targetColMap = new HashMap<>();
        for (Map<String, Object> tc : targetCols) {
            targetColMap.put(tc.get("columnName").toString().toUpperCase(), tc);
        }

        List<Map<String, Object>> mappings = new ArrayList<>();
        for (Map<String, Object> sc : sourceCols) {
            String srcColName = sc.get("columnName").toString();
            Map<String, Object> mapping = new HashMap<>();
            mapping.put("sourceColumn", srcColName);
            mapping.put("sourceDataType", sc.get("dataType"));
            Map<String, Object> matchedTarget = targetColMap.get(srcColName.toUpperCase());
            if (matchedTarget != null) {
                mapping.put("targetColumn", matchedTarget.get("columnName"));
                mapping.put("targetDataType", matchedTarget.get("dataType"));
                mapping.put("matched", true);
            } else {
                mapping.put("targetColumn", null);
                mapping.put("matched", false);
            }
            mappings.add(mapping);
        }
        return mappings;
    }
}
