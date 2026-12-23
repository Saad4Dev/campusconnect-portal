package com.campusconnect.auth;

import com.campusconnect.user.Role;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank String fullName,
        @Email @NotBlank String email,
        @NotBlank @Size(min = 8, max = 128) String password,
        Role role,
        String yearOfStudy,
        String division,
        String phoneNumber) {
}
