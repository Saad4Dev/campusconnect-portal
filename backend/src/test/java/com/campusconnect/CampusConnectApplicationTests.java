package com.campusconnect;

import com.campusconnect.auth.AuthService;
import com.campusconnect.auth.RegisterRequest;
import com.campusconnect.user.Role;
import com.campusconnect.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import static org.junit.jupiter.api.Assertions.*;

@org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc
@SpringBootTest(properties = "app.jwt.secret=test-only-signing-key-with-at-least-thirty-two-characters")
class CampusConnectApplicationTests {
    @Autowired org.springframework.test.web.servlet.MockMvc mvc;
    @Autowired AuthService authService;
    @Autowired UserRepository users;

    @Test void contextLoadsWithoutDemoAccounts() {
        assertTrue(users.findByEmail("admin@example.edu").isEmpty());
    }

    @Test void publicRegistrationCannotGrantStaffRole() {
        var response = authService.register(new RegisterRequest("Test Student", "  Student.Test@example.edu  ", "A-strong-test-password", Role.ADMIN, "Year 3", "A", null));
        assertEquals(Role.STUDENT, response.user().role());
        assertEquals("student.test@example.edu", response.user().email());
        assertNotEquals("A-strong-test-password", users.findByEmail("student.test@example.edu").orElseThrow().getPassword());
        assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> authService.register(new RegisterRequest("Duplicate", "STUDENT.TEST@example.edu", "Another-test-password", Role.HOD, null, null, null)));
    }
    @Test void profileAndMalformedTokensRequireAuthentication() throws Exception {
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/auth/me"))
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isUnauthorized());
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/auth/me").header("Authorization", "Bearer malformed-token"))
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isUnauthorized());
    }
}
