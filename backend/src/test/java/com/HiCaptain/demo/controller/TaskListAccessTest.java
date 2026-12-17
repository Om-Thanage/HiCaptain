package com.HiCaptain.demo.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.HiCaptain.demo.model.*;
import com.HiCaptain.demo.repository.*;
import com.HiCaptain.demo.service.JwtService;
import com.HiCaptain.demo.util.Role;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** The dashboard's task list works for every role and only shows tasks the caller may see. */
@SpringBootTest(properties = "spring.data.mongodb.database=hicaptain_automated_tests")
@ActiveProfiles("test")
@AutoConfigureMockMvc
class TaskListAccessTest {
  @Autowired MockMvc mvc;
  @Autowired ObjectMapper json;
  @Autowired JwtService jwt;
  @Autowired UserRepository users;
  @Autowired MembershipRepository memberships;
  @Autowired ProjectRepository projects;
  @Autowired TaskRepository tasks;

  String org;
  final Map<String, User> people = new HashMap<>();
  final Map<String, String> tokens = new HashMap<>();
  final List<String> projectIds = new ArrayList<>();

  @BeforeEach
  void seed() {
    org = "task-list-" + UUID.randomUUID();
    for (String name : List.of("developer", "client", "outsider")) member(name);
    String ours = project(people.get("developer").getId(), people.get("client").getId());
    String theirs = project("someone-else", "someone-else");
    task(ours, "Visible task");
    task(theirs, "Hidden task");
  }

  @AfterEach
  void cleanup() {
    projectIds.forEach(id -> tasks.deleteAll(tasks.findByProjectId(id)));
    projects.deleteAllById(projectIds);
    memberships.deleteAll(memberships.findByOrganizationId(org));
    users.deleteAll(people.values());
  }

  void member(String name) {
    User u = new User();
    u.setName(name);
    u.setEmail(UUID.randomUUID() + "@tasks.test");
    u = users.insert(u);
    Membership m = new Membership();
    m.setOrganizationId(org);
    m.setUserId(u.getId());
    m.setRoles(Set.of(name.equals("client") ? Role.Client : Role.Developer));
    memberships.insert(m);
    people.put(name, u);
    tokens.put(name, jwt.generateToken(u, m));
  }

  String project(String developerId, String clientId) {
    Project p = new Project();
    p.setOrganizationId(org);
    p.setName("Task list project");
    p.setStatus("in-progress");
    p.setStartDate(LocalDate.now());
    p.setDeveloperIds(List.of(developerId));
    p.setClientId(clientId);
    String id = projects.insert(p).getId();
    projectIds.add(id);
    return id;
  }

  void task(String projectId, String title) {
    Task t = new Task();
    t.setProjectId(projectId);
    t.setTitle(title);
    t.setStatus("pending");
    t.setDeadline(LocalDate.now().plusDays(3));
    tasks.insert(t);
  }

  List<String> titles(String who) throws Exception {
    var response = mvc.perform(get("/tasks").header("Authorization", "Bearer " + tokens.get(who)))
        .andReturn().getResponse();
    assertEquals(200, response.getStatus(), who + ": " + response.getContentAsString());
    List<String> titles = new ArrayList<>();
    for (JsonNode task : json.readTree(response.getContentAsByteArray())) titles.add(task.path("title").asText());
    return titles;
  }

  @Test
  void developersAndClientsListOnlyTheirOwnProjectsTasks() throws Exception {
    assertEquals(List.of("Visible task"), titles("developer"));
    assertEquals(List.of("Visible task"), titles("client"));
    assertEquals(List.of(), titles("outsider"));
  }
}
