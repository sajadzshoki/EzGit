/**
 * Users service — profile + preferences (docs/DATABASE.md §2).
 */
import { AppError } from '@ezgit/shared-types';

import type {
  Database,
  UpdatePreferencesInput,
  UserPreferencesRecord,
  UserRecord,
} from '../db/database.port.js';

export class UsersService {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async getProfile(userId: string): Promise<UserRecord> {
    const user = await this.#db.findUserById(userId);
    if (user === null) throw new AppError('NOT_FOUND', { message: 'User not found' });
    return user;
  }

  async getPreferences(userId: string): Promise<UserPreferencesRecord> {
    return (await this.#db.getPreferences(userId)) ?? this.#db.upsertPreferences(userId, {});
  }

  async updatePreferences(
    userId: string,
    input: UpdatePreferencesInput,
  ): Promise<UserPreferencesRecord> {
    if (input.activeProjectId !== undefined && input.activeProjectId !== null) {
      const project = await this.#db.findProjectForUser(userId, input.activeProjectId);
      if (project === null || project.status === 'deleted') {
        throw new AppError('NOT_FOUND', { message: 'Project not found' });
      }
    }
    return this.#db.upsertPreferences(userId, input);
  }
}

export const USERS_SERVICE = Symbol('USERS_SERVICE');
