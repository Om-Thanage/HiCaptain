package com.HiCaptain.demo.security;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class DemoGuardFilterTest {
  @Test
  void blocksActionsThatWouldSpoilTheSharedDemo() {
    assertTrue(DemoGuardFilter.blocked("POST", "/users/me/password"));
    assertTrue(DemoGuardFilter.blocked("PUT", "/organizations/o1/members/u1/roles"));
    assertTrue(DemoGuardFilter.blocked("DELETE", "/organizations/o1/members/u1"));
    assertTrue(DemoGuardFilter.blocked("POST", "/organizations/o1/invitations"));
    assertTrue(DemoGuardFilter.blocked("DELETE", "/projects/p1"));
    assertTrue(DemoGuardFilter.blocked("POST", "/api/agents/providers"));
    assertTrue(DemoGuardFilter.blocked("PUT", "/api/agents/providers/demo-ollama"));
  }

  @Test
  void leavesEverydayWorkAvailable() {
    assertFalse(DemoGuardFilter.blocked("PATCH", "/users/me/profile"));
    assertFalse(DemoGuardFilter.blocked("POST", "/projects"));
    assertFalse(DemoGuardFilter.blocked("PUT", "/projects/p1"));
    assertFalse(DemoGuardFilter.blocked("GET", "/organizations/o1/members"));
    assertFalse(DemoGuardFilter.blocked("DELETE", "/tasks/t1"));
    assertFalse(DemoGuardFilter.blocked("GET", "/api/agents/providers"));
    assertFalse(DemoGuardFilter.blocked("POST", "/api/agents/projects/p1/runs"));
  }

  @Test
  void refusesBlockedRequestsWithoutCallingTheApp() throws Exception {
    var request = new MockHttpServletRequest("DELETE", "/projects/p1");
    request.setServletPath("/projects/p1");
    var response = new MockHttpServletResponse();
    var chain = new MockFilterChain();
    new DemoGuardFilter().doFilter(request, response, chain);
    assertEquals(403, response.getStatus());
    assertNull(chain.getRequest());
    assertTrue(response.getContentAsString().contains("public demo"));
  }
}
