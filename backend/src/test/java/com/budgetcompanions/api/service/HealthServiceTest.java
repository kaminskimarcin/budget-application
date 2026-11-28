package com.budgetcompanions.api.service;

import com.budgetcompanions.api.dto.HealthResponse;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;

import java.net.SocketTimeoutException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class HealthServiceTest {

    private final JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);
    private final HealthService service = new HealthService(jdbcTemplate, "abc123");

    @Test
    void shouldReportUpWhenSelectSucceeds() {
        when(jdbcTemplate.queryForObject("SELECT 1", Integer.class)).thenReturn(1);

        HealthResponse health = service.check();

        assertThat(health.status()).isEqualTo("UP");
        assertThat(health.version()).isEqualTo("abc123");
        assertThat(health.database().status()).isEqualTo("UP");
        assertThat(health.database().responseTimeMs()).isNotNull();
    }

    @Test
    void shouldReportDownWhenDatabaseIsUnreachable() {
        when(jdbcTemplate.queryForObject("SELECT 1", Integer.class))
                .thenThrow(new DataAccessResourceFailureException("timeout", new SocketTimeoutException("Read timed out")));

        HealthResponse health = service.check();

        assertThat(health.status()).isEqualTo("DOWN");
        assertThat(health.database().status()).isEqualTo("DOWN");
        assertThat(health.database().error()).isEqualTo("SocketTimeoutException");
    }
}
