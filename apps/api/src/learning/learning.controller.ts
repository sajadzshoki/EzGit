/**
 * Learning REST API — profile/onboarding, progress, exercise validation, and
 * repository snapshots for the Visualize tab (task §2, §7–§9).
 */
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import type { UserLevel } from '@ezgit/shared-types';
import { AppError } from '@ezgit/shared-types';

import { AuthGuard, currentSession, type AuthedRequest } from '../common/http.js';
import { LearningError, LearningService } from './learning.service.js';

export const LEARNING_SERVICE = Symbol('LEARNING_SERVICE');

@Controller('api/v1/learning')
@UseGuards(AuthGuard)
export class LearningController {
  constructor(@Inject(LEARNING_SERVICE) private readonly learning: LearningService) {}

  /** Progress summary + profile (null profile = first-time user). */
  @Get('profile')
  profile(@Req() request: AuthedRequest) {
    return this.#mapErrors(() => this.learning.getSummary(currentSession(request).userId));
  }

  /** Onboarding: select/change experience level (task §2). */
  @Post('profile')
  @HttpCode(200)
  setLevel(@Req() request: AuthedRequest, @Body() body: { level?: UserLevel }) {
    return this.#mapErrors(async () => {
      const level = body.level;
      if (level !== 'beginner' && level !== 'intermediate' && level !== 'advanced') {
        throw new LearningError(
          'VALIDATION_FAILED',
          'level must be beginner|intermediate|advanced',
          400,
        );
      }
      return this.learning.setLevel(currentSession(request).userId, level);
    });
  }

  /** Remember the current lesson (resume support). */
  @Post('lessons/:lessonId/select')
  @HttpCode(200)
  selectLesson(@Req() request: AuthedRequest, @Param('lessonId') lessonId: string) {
    return this.#mapErrors(() =>
      this.learning.selectLesson(currentSession(request).userId, lessonId),
    );
  }

  /** Persist step completion (idempotent). */
  @Post('lessons/:lessonId/steps/:stepId')
  @HttpCode(200)
  completeStep(
    @Req() request: AuthedRequest,
    @Param('lessonId') lessonId: string,
    @Param('stepId') stepId: string,
    @Body() body: { projectId?: string },
  ) {
    return this.#mapErrors(() => {
      if (typeof body.projectId !== 'string' || body.projectId === '') {
        throw new LearningError('VALIDATION_FAILED', 'projectId is required', 400);
      }
      return this.learning.completeStep(
        currentSession(request).userId,
        body.projectId,
        lessonId,
        stepId,
      );
    });
  }

  /** Validate one exercise against real repository state (task §7). */
  @Post('lessons/:lessonId/exercises/:exerciseId/validate')
  @HttpCode(200)
  validateExercise(
    @Req() request: AuthedRequest,
    @Param('lessonId') lessonId: string,
    @Param('exerciseId') exerciseId: string,
    @Body() body: { projectId?: string },
  ) {
    return this.#mapErrors(() => {
      if (typeof body.projectId !== 'string' || body.projectId === '') {
        throw new LearningError('VALIDATION_FAILED', 'projectId is required', 400);
      }
      return this.learning.validateExerciseForUser(
        currentSession(request).userId,
        body.projectId,
        lessonId,
        exerciseId,
      );
    });
  }

  /** Live repository snapshot for the Visualize tab (task §8). */
  @Get('projects/:projectId/state')
  repoState(@Req() request: AuthedRequest, @Param('projectId') projectId: string) {
    return this.#mapErrors(() =>
      this.learning.captureRepoState(currentSession(request).userId, projectId),
    );
  }

  async #mapErrors<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof LearningError) {
        throw new AppError(error.code as never, { message: error.message });
      }
      throw error;
    }
  }
}
