import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import type { RegisterUserDto } from '../users/dto/register-user.dto';
import { UsersService } from '../users/users.service';
import type { LoginDto } from './dto/login.dto';
import type { TokenResponse } from './dto/token-response.dto';

interface JwtPayload {
  sub: string;
  email: string;
  username: string;
}

@Injectable()
export class AuthService {
  private readonly accessExpires: string;
  private readonly refreshSecret: string;
  private readonly refreshExpires: string;

  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    config: ConfigService,
  ) {
    this.accessExpires = config.getOrThrow<string>('JWT_ACCESS_EXPIRES_IN');
    this.refreshSecret = config.getOrThrow<string>('JWT_REFRESH_SECRET');
    this.refreshExpires = config.getOrThrow<string>('JWT_REFRESH_EXPIRES_IN');
  }

  async register(dto: RegisterUserDto): Promise<TokenResponse> {
    const user = await this.users.create(dto);
    return this.issueTokens({
      sub: user.id,
      email: user.email,
      username: user.username,
    });
  }

  async login(dto: LoginDto): Promise<TokenResponse> {
    const user = await this.users.findByEmailWithPassword(dto.email);
    if (!user) throw new UnauthorizedException('credenciais inválidas');
    const ok = await argon2.verify(user.passwordHash, dto.password);
    if (!ok) throw new UnauthorizedException('credenciais inválidas');
    return this.issueTokens({
      sub: user.id,
      email: user.email,
      username: user.username,
    });
  }

  async refresh(refreshToken: string): Promise<TokenResponse> {
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.refreshSecret,
      });
    } catch {
      throw new UnauthorizedException('refresh token inválido ou expirado');
    }
    return this.issueTokens({
      sub: payload.sub,
      email: payload.email,
      username: payload.username,
    });
  }

  private async issueTokens(payload: JwtPayload): Promise<TokenResponse> {
    const accessToken = await this.jwt.signAsync(payload, {
      expiresIn: this.accessExpires as JwtSignOptions['expiresIn'],
    });
    const refreshToken = await this.jwt.signAsync(payload, {
      secret: this.refreshSecret,
      expiresIn: this.refreshExpires as JwtSignOptions['expiresIn'],
    });
    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: this.parseExpires(this.accessExpires),
    };
  }

  private parseExpires(value: string): number {
    const m = /^(\d+)\s*([smhd]?)$/.exec(value.trim());
    if (!m) return 0;
    const n = Number(m[1]);
    switch (m[2]) {
      case 's':
      case '':
        return n;
      case 'm':
        return n * 60;
      case 'h':
        return n * 3600;
      case 'd':
        return n * 86400;
      default:
        return 0;
    }
  }
}
