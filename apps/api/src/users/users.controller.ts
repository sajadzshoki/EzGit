/**
 * Users surface — profile + preferences (docs/DATABASE.md §2).
 */
import { Body, Controller, Get, Inject, Patch, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';

import { AppError, type UserPreferences } from '@ezgit/shared-types';

import { AuthGuard, currentSession, type AuthedRequest } from '../common/http.js';
import { USERS_SERVICE, type UsersService } from './users.service.js';

const preferencesSchema = z
  .object({
    preferredLocale: z.enum(['en', 'fa']).optional(),
    themePreference: z.enum(['light', 'dark', 'system']).optional(),
    sidebarCollapsed: z.boolean().optional(),
    docsPanelOpen: z.boolean().optional(),
    level: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
    activeProjectId: z.string().uuid().nullable().optional(),
  })
  .strict();

@Controller('api/v1/users')
@UseGuards(AuthGuard)
export class UsersController {
  constructor(@Inject(USERS_SERVICE) private readonly users: UsersService) {}

  @Get('me/preferences')
  async preferences(@Req() request: AuthedRequest): Promise<UserPreferences> {
    return { ...(await this.users.getPreferences(currentSession(request).userId)) };
  }

  @Patch('me/preferences')
  async updatePreferences(
    @Req() request: AuthedRequest,
    @Body() body: unknown,
  ): Promise<UserPreferences> {
    const parsed = preferencesSchema.safeParse(body ?? {});
    if (!parsed.success) {
      throw new AppError('VALIDATION_FAILED', {
        message: 'Invalid preferences payload',
        details: { fields: parsed.error.issues.map((issue) => issue.path.join('.')) },
      });
    }
    return {
      ...(await this.users.updatePreferences(currentSession(request).userId, parsed.data)),
    };
  }
}
