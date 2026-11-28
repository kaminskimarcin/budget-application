package com.budgetcompanions.api.controller;

import com.budgetcompanions.api.dto.HealthResponse;
import com.budgetcompanions.api.dto.HealthResponse.DatabaseHealth;
import com.budgetcompanions.api.service.HealthService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.OffsetDateTime;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(value = HealthController.class, properties = "app.cors.allowed-origins=http://localhost:5173")
class HealthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private HealthService service;

    @Test
    void shouldReturnUpWhenDatabaseResponds() throws Exception {
        when(service.check()).thenReturn(new HealthResponse("UP", "abc123", OffsetDateTime.now(),
                new DatabaseHealth("UP", 4L, null)));

        mockMvc.perform(get("/health"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.version").value("abc123"))
                .andExpect(jsonPath("$.database.status").value("UP"))
                .andExpect(jsonPath("$.database.responseTimeMs").value(4));
    }

    @Test
    void shouldReturn503WhenDatabaseIsDown() throws Exception {
        when(service.check()).thenReturn(new HealthResponse("DOWN", "abc123", OffsetDateTime.now(),
                new DatabaseHealth("DOWN", null, "SocketTimeoutException")));

        mockMvc.perform(get("/health"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.status").value("DOWN"))
                .andExpect(jsonPath("$.database.status").value("DOWN"))
                .andExpect(jsonPath("$.database.error").value("SocketTimeoutException"));
    }
}
