package com.HiCaptain.demo.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.regex.Pattern;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * The public demo shares one set of published logins, so actions that would lock other visitors
 * out or wreck the shared data are refused while the "demo" profile is active.
 */
@Component
@Profile("demo")
public class DemoGuardFilter extends OncePerRequestFilter {
  private record Rule(String method, Pattern path) {}

  private static final List<Rule> BLOCKED =
      List.of(
          new Rule("POST", Pattern.compile("/users/me/password")),
          new Rule("PUT", Pattern.compile("/organizations/[^/]+/members/[^/]+/roles")),
          new Rule("DELETE", Pattern.compile("/organizations/[^/]+/members/[^/]+")),
          new Rule("POST", Pattern.compile("/organizations/[^/]+/invitations")),
          new Rule("DELETE", Pattern.compile("/projects/[^/]+")),
          // A visitor could otherwise raise the token allowance and spend the owner's model key.
          new Rule("POST", Pattern.compile("/api/agents/providers")),
          new Rule("PUT", Pattern.compile("/api/agents/providers/[^/]+")));

  static boolean blocked(String method, String path) {
    return BLOCKED.stream().anyMatch(r -> r.method().equals(method) && r.path().matcher(path).matches());
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    if (!blocked(request.getMethod(), request.getServletPath())) {
      chain.doFilter(request, response);
      return;
    }
    response.setStatus(HttpServletResponse.SC_FORBIDDEN);
    response.setContentType("application/json");
    response
        .getWriter()
        .write("{\"status\":403,\"message\":\"This action is turned off in the public demo.\"}");
  }
}
