package com.campusconnect.attendance;

public record AttendanceSummaryResponse(
        String subject,
        long presentCount,
        long totalClasses,
        double percentage) {
}
