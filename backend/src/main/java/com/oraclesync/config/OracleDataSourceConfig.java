package com.oraclesync.config;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;

import javax.sql.DataSource;

@Configuration
@EnableConfigurationProperties
public class OracleDataSourceConfig {

    @Bean("sourceOracleProperties")
    @ConfigurationProperties(prefix = "oracle.source")
    public OracleProperties sourceOracleProperties() {
        return new OracleProperties();
    }

    @Bean("targetOracleProperties")
    @ConfigurationProperties(prefix = "oracle.target")
    public OracleProperties targetOracleProperties() {
        return new OracleProperties();
    }

    @Bean(name = "sourceDataSource")
    public DataSource sourceDataSource(@Qualifier("sourceOracleProperties") OracleProperties props) {
        return buildDataSource(props, "source-pool");
    }

    @Bean(name = "targetDataSource")
    public DataSource targetDataSource(@Qualifier("targetOracleProperties") OracleProperties props) {
        return buildDataSource(props, "target-pool");
    }

    @Bean(name = "sourceJdbcTemplate")
    public JdbcTemplate sourceJdbcTemplate(@Qualifier("sourceDataSource") DataSource dataSource) {
        JdbcTemplate template = new JdbcTemplate(dataSource);
        template.setFetchSize(1000);
        return template;
    }

    @Bean(name = "targetJdbcTemplate")
    public JdbcTemplate targetJdbcTemplate(@Qualifier("targetDataSource") DataSource dataSource) {
        return new JdbcTemplate(dataSource);
    }

    private DataSource buildDataSource(OracleProperties props, String poolName) {
        HikariConfig config = new HikariConfig();
        config.setJdbcUrl(props.getUrl());
        config.setUsername(props.getUsername());
        config.setPassword(props.getPassword());
        config.setDriverClassName(props.getDriverClassName());
        config.setPoolName(poolName);
        if (props.getPool() != null) {
            config.setMinimumIdle(props.getPool().getMinimumIdle());
            config.setMaximumPoolSize(props.getPool().getMaximumPoolSize());
            config.setConnectionTimeout(props.getPool().getConnectionTimeout());
            config.setIdleTimeout(props.getPool().getIdleTimeout());
        }
        config.addDataSourceProperty("oracle.jdbc.defaultRowPrefetch", "50");
        return new HikariDataSource(config);
    }

    public static class OracleProperties {
        private String url;
        private String username;
        private String password;
        private String driverClassName = "oracle.jdbc.OracleDriver";
        private PoolProperties pool;

        public static class PoolProperties {
            private int minimumIdle = 2;
            private int maximumPoolSize = 10;
            private long connectionTimeout = 30000;
            private long idleTimeout = 600000;

            public int getMinimumIdle() { return minimumIdle; }
            public void setMinimumIdle(int minimumIdle) { this.minimumIdle = minimumIdle; }
            public int getMaximumPoolSize() { return maximumPoolSize; }
            public void setMaximumPoolSize(int maximumPoolSize) { this.maximumPoolSize = maximumPoolSize; }
            public long getConnectionTimeout() { return connectionTimeout; }
            public void setConnectionTimeout(long connectionTimeout) { this.connectionTimeout = connectionTimeout; }
            public long getIdleTimeout() { return idleTimeout; }
            public void setIdleTimeout(long idleTimeout) { this.idleTimeout = idleTimeout; }
        }

        public String getUrl() { return url; }
        public void setUrl(String url) { this.url = url; }
        public String getUsername() { return username; }
        public void setUsername(String username) { this.username = username; }
        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }
        public String getDriverClassName() { return driverClassName; }
        public void setDriverClassName(String driverClassName) { this.driverClassName = driverClassName; }
        public PoolProperties getPool() { return pool; }
        public void setPool(PoolProperties pool) { this.pool = pool; }
    }
}
