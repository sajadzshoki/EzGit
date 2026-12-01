/**
 * Execution REST API — session lifecycle + Project Files access
 * (docs/ARCHITECTURE.md §4.2, docs/GIT-ENGINE.md §5/§6/§8).
 */
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import type { FileNode, FilePreview, ResetMode, SessionInfo } from '@ezgit/git-core';
import { AppError } from '@ezgit/shared-types';

import { AuthGuard, currentSession, type AuthedRequest } from '../common/http.js';
import { EXECUTION_SERVICE, ExecutionError, type ExecutionPort } from './execution.service.js';

@Controller('api/v1/projects/:projectId/execution')
@UseGuards(AuthGuard)
export class ExecutionController {
  constructor(@Inject(EXECUTION_SERVICE) private readonly execution: ExecutionPort) {}

  /** Creates or reuses the sandbox session for a project. */
  @Post()
  @HttpCode(200)
  createSession(
    @Req() request: AuthedRequest,
    @Param('projectId') projectId: string,
  ): Promise<SessionInfo> {
    return this.#mapErrors(() =>
      this.execution.ensureSession(currentSession(request).userId, projectId),
    );
  }

  @Post('/reset')
  @HttpCode(200)
  reset(
    @Req() request: AuthedRequest,
    @Param('projectId') projectId: string,
    @Body() body: { mode?: ResetMode; confirmRemoteReset?: boolean },
  ): Promise<SessionInfo> {
    return this.#mapErrors(() =>
      this.execution.reset(
        currentSession(request).userId,
        projectId,
        body.mode ?? 'workspace',
        body.confirmRemoteReset === true,
      ),
    );
  }

  @Get('/files')
  listFiles(
    @Req() request: AuthedRequest,
    @Param('projectId') projectId: string,
    @Query('path') path = '',
  ): Promise<FileNode[]> {
    return this.#mapErrors(() =>
      this.execution.listFiles(currentSession(request).userId, projectId, path),
    );
  }

  @Get('/file')
  readFile(
    @Req() request: AuthedRequest,
    @Param('projectId') projectId: string,
    @Query('path') path = '',
  ): Promise<FilePreview> {
    return this.#mapErrors(() =>
      this.execution.readFile(currentSession(request).userId, projectId, path),
    );
  }

  @Delete()
  @HttpCode(200)
  destroy(
    @Req() request: AuthedRequest,
    @Param('projectId') projectId: string,
  ): Promise<{ destroyed: boolean }> {
    return this.#mapErrors(async () => {
      await this.execution.destroy(currentSession(request).userId, projectId);
      return { destroyed: true };
    });
  }

  async #mapErrors<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof ExecutionError) {
        throw new AppError(error.code as never, { message: error.message });
      }
      throw error;
    }
  }
}
