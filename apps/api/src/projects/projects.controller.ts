/**
 * Project/repository surface (Phase 2 requirement §4, §5).
 */
import { Controller, Delete, Get, Inject, Param, Post, Req, UseGuards } from '@nestjs/common';

import type { Project, ProjectCreateResult, ProjectRepositoryStatus } from '@ezgit/shared-types';

import { AuthGuard, currentSession, type AuthedRequest } from '../common/http.js';
import { PROJECTS_SERVICE, type ProjectsService } from './projects.service.js';

@Controller('api/v1/projects')
@UseGuards(AuthGuard)
export class ProjectsController {
  constructor(@Inject(PROJECTS_SERVICE) private readonly projects: ProjectsService) {}

  @Get()
  list(
    @Req() request: AuthedRequest,
  ): Promise<{ projects: Project[]; activeProjectId: string | null }> {
    return this.projects.listForUser(currentSession(request).userId);
  }

  /** Creates `tutorial-N` under the user's GitHub account. */
  @Post()
  create(@Req() request: AuthedRequest): Promise<ProjectCreateResult> {
    return this.projects.create(currentSession(request).userId);
  }

  @Get(':id')
  get(@Req() request: AuthedRequest, @Param('id') id: string): Promise<Project> {
    return this.projects.getForUser(currentSession(request).userId, id);
  }

  @Post(':id/activate')
  activate(@Req() request: AuthedRequest, @Param('id') id: string): Promise<Project> {
    return this.projects.activate(currentSession(request).userId, id);
  }

  @Get(':id/status')
  status(@Req() request: AuthedRequest, @Param('id') id: string): Promise<ProjectRepositoryStatus> {
    return this.projects.repositoryStatus(currentSession(request).userId, id);
  }

  /** Permission-gated repository deletion (requirement §5). */
  @Delete(':id')
  delete(@Req() request: AuthedRequest, @Param('id') id: string): Promise<{ projectId: string }> {
    return this.projects.delete(currentSession(request).userId, id);
  }
}
