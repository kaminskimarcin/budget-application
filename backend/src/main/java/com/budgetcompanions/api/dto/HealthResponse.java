package com.budgetcompanions.api.dto;

import java.time.OffsetDateTime;

public record HealthResponse(
        String status,
        String version,
        OffsetDateTime timestamp,
        DatabaseHealth database
) {

    public record DatabaseHealth(String status, Long responseTimeMs, String error) {
    }
}
