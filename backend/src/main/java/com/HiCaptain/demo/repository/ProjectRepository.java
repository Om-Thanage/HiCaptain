package com.HiCaptain.demo.repository;

import com.HiCaptain.demo.model.Project;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface ProjectRepository extends MongoRepository<Project, String> {
    java.util.List<Project> findByOrganizationId(String organizationId);
}
