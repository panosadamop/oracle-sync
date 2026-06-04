package com.oraclesync.service;

import com.oraclesync.model.TransformationRule;
import com.oraclesync.repository.TransformationRuleRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.expression.Expression;
import org.springframework.expression.ExpressionParser;
import org.springframework.expression.spel.standard.SpelExpressionParser;
import org.springframework.expression.spel.support.StandardEvaluationContext;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service
@RequiredArgsConstructor
public class TransformationService {

    private final TransformationRuleRepository ruleRepository;
    private final ExpressionParser spelParser = new SpelExpressionParser();
    private final Map<String, Expression> expressionCache = new ConcurrentHashMap<>();

    public Object apply(String transformationId, Object value) {
        if (transformationId == null || transformationId.isBlank()) {
            return value;
        }
        Optional<TransformationRule> ruleOpt = ruleRepository.findById(transformationId);
        if (ruleOpt.isEmpty()) {
            log.warn("Transformation rule not found: {}", transformationId);
            return value;
        }
        return applyRule(ruleOpt.get(), value);
    }

    public Object applyRule(TransformationRule rule, Object value) {
        try {
            return switch (rule.getType()) {
                case NONE -> value;
                case TRIM -> value != null ? value.toString().trim() : null;
                case UPPERCASE -> value != null ? value.toString().toUpperCase() : null;
                case LOWERCASE -> value != null ? value.toString().toLowerCase() : null;
                case NULL_REPLACE -> applyNullReplace(rule.getConfig(), value);
                case TYPE_CAST -> applyTypeCast(rule.getConfig(), value);
                case VALUE_MAP -> applyValueMap(rule.getConfig(), value);
                case EXPRESSION -> applyExpression(rule.getConfig(), value);
                case DATE_FORMAT -> applyDateFormat(rule.getConfig(), value);
                case NUMBER_FORMAT -> applyNumberFormat(rule.getConfig(), value);
                case SUBSTRING -> applySubstring(rule.getConfig(), value);
            };
        } catch (Exception e) {
            log.error("Transformation '{}' failed on value '{}': {}", rule.getName(), value, e.getMessage());
            return value;
        }
    }

    private Object applyNullReplace(Map<String, Object> config, Object value) {
        if (value == null || (value instanceof String s && s.isBlank())) {
            return config.getOrDefault("defaultValue", null);
        }
        return value;
    }

    private Object applyTypeCast(Map<String, Object> config, Object value) {
        if (value == null) return null;
        String targetType = (String) config.getOrDefault("targetType", "String");
        return switch (targetType) {
            case "String" -> value.toString();
            case "Integer" -> Integer.parseInt(value.toString().trim());
            case "Long" -> Long.parseLong(value.toString().trim());
            case "Double" -> Double.parseDouble(value.toString().trim());
            case "BigDecimal" -> new BigDecimal(value.toString().trim());
            case "Boolean" -> Boolean.parseBoolean(value.toString().trim());
            default -> value;
        };
    }

    @SuppressWarnings("unchecked")
    private Object applyValueMap(Map<String, Object> config, Object value) {
        if (value == null) {
            return config.getOrDefault("defaultValue", null);
        }
        Map<String, Object> mappings = (Map<String, Object>) config.get("mappings");
        if (mappings != null) {
            Object mapped = mappings.get(value.toString());
            if (mapped != null) return mapped;
        }
        return config.getOrDefault("defaultValue", value);
    }

    private Object applyExpression(Map<String, Object> config, Object value) {
        String expr = (String) config.get("expression");
        if (expr == null || expr.isBlank()) return value;
        Expression parsed = expressionCache.computeIfAbsent(expr, spelParser::parseExpression);
        StandardEvaluationContext ctx = new StandardEvaluationContext();
        ctx.setVariable("value", value);
        return parsed.getValue(ctx);
    }

    private Object applyDateFormat(Map<String, Object> config, Object value) {
        if (value == null) return null;
        String srcPattern = (String) config.getOrDefault("sourcePattern", "yyyy-MM-dd");
        String tgtPattern = (String) config.getOrDefault("targetPattern", "yyyyMMdd");
        DateTimeFormatter srcFmt = DateTimeFormatter.ofPattern(srcPattern);
        DateTimeFormatter tgtFmt = DateTimeFormatter.ofPattern(tgtPattern);
        try {
            LocalDateTime dt = LocalDateTime.parse(value.toString(), srcFmt);
            return dt.format(tgtFmt);
        } catch (Exception e) {
            LocalDate d = LocalDate.parse(value.toString(), srcFmt);
            return d.format(tgtFmt);
        }
    }

    private Object applyNumberFormat(Map<String, Object> config, Object value) {
        if (value == null) return null;
        int scale = Integer.parseInt(config.getOrDefault("scale", "2").toString());
        RoundingMode roundingMode = RoundingMode.valueOf(
                config.getOrDefault("roundingMode", "HALF_UP").toString());
        return new BigDecimal(value.toString()).setScale(scale, roundingMode);
    }

    private Object applySubstring(Map<String, Object> config, Object value) {
        if (value == null) return null;
        String str = value.toString();
        int start = Integer.parseInt(config.getOrDefault("start", "0").toString());
        int end = config.containsKey("end")
                ? Math.min(Integer.parseInt(config.get("end").toString()), str.length())
                : str.length();
        return str.substring(start, end);
    }
}
