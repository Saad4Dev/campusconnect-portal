package com.campusconnect.auth;

import com.campusconnect.security.JwtService;
import com.campusconnect.user.Role;
import com.campusconnect.user.User;
import com.campusconnect.user.UserProfileResponse;
import com.campusconnect.user.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;
    private final String defaultDepartment;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AuthenticationManager authenticationManager,
            @Value("${app.institution.default-department:General Studies}") String defaultDepartment) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.authenticationManager = authenticationManager;
        this.defaultDepartment = defaultDepartment;
    }

    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(java.util.Locale.ROOT);
        if (userRepository.findByEmail(normalizedEmail).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "User already exists with this email");
        }

        User user = new User();
        user.setFullName(request.fullName());
        user.setEmail(normalizedEmail);
        user.setPassword(passwordEncoder.encode(request.password()));
        // Staff roles must be provisioned through trusted administration, never public registration.
        user.setRole(Role.STUDENT);
        user.setDepartment(defaultDepartment);
        user.setYearOfStudy(request.yearOfStudy());
        user.setDivision(request.division());
        user.setPhoneNumber(request.phoneNumber());

        User saved = userRepository.save(user);
        return new AuthResponse(jwtService.generateToken(saved), UserProfileResponse.from(saved));
    }

    public AuthResponse login(LoginRequest request) {
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.email().trim().toLowerCase(java.util.Locale.ROOT), request.password()));
        User user = userRepository.findByEmail(request.email().toLowerCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        return new AuthResponse(jwtService.generateToken(user), UserProfileResponse.from(user));
    }
}
