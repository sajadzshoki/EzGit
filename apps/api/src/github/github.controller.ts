/**
 * GitHub connection surface (docs/GITHUB-INTEGRATION.md §2).
 */
import { Controller, Delete, Get, Inject, Req, UseGuards } from '@nestjs/common';

import type { GitHubConnectionInfo } from '@ezgit/shared-types';

import { AuthGuard, currentSession, type AuthedRequest } from '../common/http.js';
import { GITHUB_SERVICE, type GitHubService } from './github.service.js';

@Controller('api/v1/github')
@UseGuards(AuthGuard)
export class GitHubController {
  constructor(@Inject(GITHUB_SERVICE) private readonly github: GitHubService) {}

  @Get('connection')
  connection(@Req() request: AuthedRequest): Promise<GitHubConnectionInfo | null> {
    return this.github.getConnectionInfo(currentSession(request).userId);
  }

  @Delete('connection')
  async disconnect(@Req() request: AuthedRequest): Promise<{ disconnected: true }> {
    await this.github.disconnect(currentSession(request).userId);
    return { disconnected: true };
  }
}
