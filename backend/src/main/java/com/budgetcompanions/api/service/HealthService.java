package com.budgetcompanions.api.service;

import com.budgetcompanions.api.dto.HealthResponse;
import com.budgetcompanions.api.dto.HealthResponse.DatabaseHealth;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;

@Service
public class HealthService {

    private static final Logger log = LoggerFactory.getLogger(HealthService.class);

    private final JdbcTemplate jdbcTemplate;
    private final String version;

    public HealthService(JdbcTemplate jdbcTemplate, @Value("${info.app.version:local}") String version) {
        this.jdbcTemplate = jdbcTemplate;
        this.version = version;
    }

    public HealthResponse check() {
        long start = System.nanoTime();
        try {
            jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            long elapsedMs = (System.nanoTime() - start) / 1_000_000;
            return new HealthResponse("UP", version, OffsetDateTime.now(), new DatabaseHealth("UP", elapsedMs, null));
        } catch (DataAccessException ex) {
            log.error("Health check failed: database is not reachable", ex);
            return new HealthResponse("DOWN", version, OffsetDateTime.now(),
                    new DatabaseHealth("DOWN", null, ex.getMostSpecificCause().getClass().getSimpleName()));
        }
    }
}
