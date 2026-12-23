package com.campusconnect.auth;

import com.campusconnect.user.UserProfileResponse;

public record AuthResponse(
        String token,
        UserProfileResponse user) {
}
