/**
 * Authentication HTTP surface (docs/ARCHITECTURE.md §4).
 * Public routes: session probe, OAuth start/callback, dev login (gated).
 * Logout is session-guarded.
 */
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { z } from 'zod';

import type { SessionInfo } from '@ezgit/shared-types';

import { ENV, type Env } from '../config/env.js';
import { AuthGuard, currentSession, type AuthedRequest } from '../common/http.js';
import { AUTH_SERVICE, type AuthService } from './auth.service.js';
import {
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_COOKIE_OPTIONS,
  createOAuthState,
  verifyOAuthState,
} from './oauth-state.js';
import { SESSION_COOKIE, SESSION_SERVICE, type SessionService } from './session.service.js';

const devLoginSchema = z.object({
  displayName: z.string().min(1).max(80).default('Dev User'),
});

const callbackQuerySchema = z.object({
  code: z.string().min(1).max(200),
  state: z.string().min(1).max(200),
});

@Controller('api/v1/auth')
export class AuthController {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(AUTH_SERVICE) private readonly auth: AuthService,
    @Inject(SESSION_SERVICE) private readonly sessions: SessionService,
  ) {}

  /** Always 200 — `authenticated: false` for signed-out visitors. */
  @Get('session')
  async session(@Req() request: Request): Promise<SessionInfo> {
    const token = request.cookies?.[SESSION_COOKIE] as string | undefined;
    const empty: SessionInfo = { authenticated: false, user: null, github: null };
    if (typeof token !== 'string') return empty;
    const session = await this.sessions.validate(token);
    if (session === null) return empty;
    return this.auth.sessionInfo(session);
  }

  /** Starts the GitHub OAuth authorization flow. */
  @Get('github/start')
  start(@Res() response: Response): void {
    const { state, cookieValue } = createOAuthState(this.env.EZGIT_SESSION_SECRET);
    response.cookie(OAUTH_STATE_COOKIE, cookieValue, OAUTH_STATE_COOKIE_OPTIONS);
    response.redirect(this.auth.buildAuthorizeUrl(state));
  }

  /** OAuth callback: validates state + code, opens an EZgit session. */
  @Get('github/callback')
  async callback(
    @Query() query: Record<string, string>,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const parsed = callbackQuerySchema.safeParse(query);
    const state = query['state'] ?? '';
    const cookieValue = request.cookies?.[OAUTH_STATE_COOKIE] as string | undefined;
    response.clearCookie(OAUTH_STATE_COOKIE, { path: '/' });

    if (!parsed.success || !verifyOAuthState(state, cookieValue, this.env.EZGIT_SESSION_SECRET)) {
      response.redirect(`${this.env.WEB_ORIGIN}/?auth_error=state`);
      return;
    }
    try {
      const signedIn = await this.auth.handleOAuthCallback(parsed.data.code);
      response.cookie(SESSION_COOKIE, signedIn.sessionToken, this.sessions.cookieOptions());
      response.redirect(`${this.env.WEB_ORIGIN}/?auth=connected`);
    } catch {
      response.redirect(`${this.env.WEB_ORIGIN}/?auth_error=github`);
    }
  }

  @Post('logout')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  async logout(@Req() request: AuthedRequest, @Res() response: Response): Promise<void> {
    await this.auth.signOut(currentSession(request));
    response.clearCookie(SESSION_COOKIE, { path: '/' });
    response.json({ data: { ok: true } });
  }

  /**
   * DEV/TEST ONLY — sign in without GitHub. 404-unreachable unless explicitly
   * enabled via EZGIT_ENABLE_DEV_LOGIN; never available in production.
   */
  @Post('dev-login')
  @HttpCode(200)
  async devLogin(@Body() body: unknown, @Res() response: Response): Promise<void> {
    if (this.env.NODE_ENV === 'production' || !this.env.EZGIT_ENABLE_DEV_LOGIN) {
      throw new UnauthorizedException();
    }
    const parsed = devLoginSchema.safeParse(body ?? {});
    if (!parsed.success) throw new UnauthorizedException();
    const signedIn = await this.auth.devSignIn(parsed.data.displayName);
    response.cookie(SESSION_COOKIE, signedIn.sessionToken, this.sessions.cookieOptions());
    response.json({ data: { ok: true, displayName: parsed.data.displayName } });
  }
}
