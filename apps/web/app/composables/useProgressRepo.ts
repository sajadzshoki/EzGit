/**
 * ProgressRepository seam — components resolve the repository here so tests
 * can provide `MockProgressRepository` while the app talks to the REST API.
 */
import { inject, type InjectionKey } from 'vue';

import { ApiProgressRepository, type ProgressRepository } from '~/repositories/progress.repository';

export const PROGRESS_REPO_KEY: InjectionKey<ProgressRepository> = Symbol('progress-repository');

export function useProgressRepo(): ProgressRepository {
  return inject(PROGRESS_REPO_KEY, new ApiProgressRepository());
}
