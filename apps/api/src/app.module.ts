/**
 * Application module — composition root. All wiring uses explicit DI tokens
 * (works without decorator metadata). See docs/ARCHITECTURE.md §4.
 */
import type { MiddlewareConsumer, NestModule } from '@nestjs/common';
import { Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';

import { assertProductionSecrets, ENV, loadEnv } from './config/env.js';
import { DATABASE, type Database } from './db/database.port.js';
import { PrismaDatabase } from './db/prisma.database.js';
import { AllExceptionsFilter, EnvelopeInterceptor } from './common/envelope.js';
import { OriginGuardMiddleware } from './common/http.js';
import { SESSION_SERVICE, SessionService } from './auth/session.service.js';
import { AUTH_SERVICE, AuthService } from './auth/auth.service.js';
import { AuthController } from './auth/auth.controller.js';
import { GITHUB_CLIENT, GitHubClient } from './github/github.client.js';
import { GITHUB_SERVICE, GitHubService } from './github/github.service.js';
import { GitHubController } from './github/github.controller.js';
import { TokenVault } from './github/token-vault.js';
import { USERS_SERVICE, UsersService } from './users/users.service.js';
import { UsersController } from './users/users.controller.js';
import { PROJECTS_SERVICE, ProjectsService } from './projects/projects.service.js';
import { ProjectsController } from './projects/projects.controller.js';
import { EXECUTION_SERVICE, ExecutionService } from './execution/execution.service.js';
import { ExecutionController } from './execution/execution.controller.js';
import { WORKER_CLIENT, HttpWorkerClient, type WorkerClient } from './execution/worker.client.js';
import { LEARNING_SERVICE, LearningController } from './learning/learning.controller.js';
import { LearningService } from './learning/learning.service.js';
import { HealthController } from './health.controller.js';

export const env = loadEnv();
assertProductionSecrets(env);

@Module({
  controllers: [
    HealthController,
    AuthController,
    GitHubController,
    ProjectsController,
    UsersController,
    ExecutionController,
    LearningController,
  ],
  providers: [
    { provide: ENV, useValue: env },
    {
      provide: DATABASE,
      useFactory: (): Database => new PrismaDatabase(env.DATABASE_URL),
    },
    {
      provide: TokenVault,
      useFactory: (): TokenVault => new TokenVault(env.EZGIT_TOKEN_ENCRYPTION_KEY),
    },
    {
      provide: GITHUB_CLIENT,
      useFactory: (): GitHubClient => new GitHubClient(env),
    },
    OriginGuardMiddleware,
    {
      provide: SESSION_SERVICE,
      useFactory: (db: Database): SessionService => new SessionService(db, env.SESSION_TTL_DAYS),
      inject: [DATABASE],
    },
    {
      provide: AUTH_SERVICE,
      useFactory: (
        db: Database,
        github: GitHubClient,
        vault: TokenVault,
        sessions: SessionService,
      ): AuthService => new AuthService(env, db, github, vault, sessions),
      inject: [DATABASE, GITHUB_CLIENT, TokenVault, SESSION_SERVICE],
    },
    {
      provide: USERS_SERVICE,
      useFactory: (db: Database): UsersService => new UsersService(db),
      inject: [DATABASE],
    },
    {
      provide: GITHUB_SERVICE,
      useFactory: (db: Database, github: GitHubClient, auth: AuthService): GitHubService =>
        new GitHubService(env, db, github, auth),
      inject: [DATABASE, GITHUB_CLIENT, AUTH_SERVICE],
    },
    {
      provide: PROJECTS_SERVICE,
      useFactory: (db: Database, github: GitHubClient, auth: AuthService): ProjectsService =>
        new ProjectsService(env, db, github, auth),
      inject: [DATABASE, GITHUB_CLIENT, AUTH_SERVICE],
    },
    {
      provide: WORKER_CLIENT,
      useFactory: (): WorkerClient =>
        new HttpWorkerClient(env.EZGIT_WORKER_URL, env.EZGIT_WORKER_TOKEN),
    },
    {
      provide: EXECUTION_SERVICE,
      useFactory: (db: Database, vault: TokenVault, worker: WorkerClient): ExecutionService =>
        new ExecutionService(db, vault, worker),
      inject: [DATABASE, TokenVault, WORKER_CLIENT],
    },
    {
      provide: LEARNING_SERVICE,
      useFactory: (db: Database, execution: ExecutionService): LearningService =>
        new LearningService(db, execution),
      inject: [DATABASE, EXECUTION_SERVICE],
    },
    { provide: APP_INTERCEPTOR, useClass: EnvelopeInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(OriginGuardMiddleware).forRoutes('*');
  }
}
