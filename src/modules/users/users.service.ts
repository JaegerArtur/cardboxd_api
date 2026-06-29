import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { ClsService } from 'nestjs-cls';
import { AuditAction } from '../../../generated/prisma/enums';
import type { User } from '../../../generated/prisma/client';
import { AuditService } from '../audit/audit.service';
import { CLS_USER_ID } from '../../common/cls/cls-keys';
import { PrismaService } from '../../prisma/prisma.service';
import type { RegisterUserDto } from './dto/register-user.dto';
import type { UpdateUserDto } from './dto/update-user.dto';
import { type UserResponse, toUserResponse } from './dto/user-response.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly cls: ClsService,
  ) {}

  async create(dto: RegisterUserDto): Promise<UserResponse> {
    const passwordHash = await argon2.hash(dto.password);
    let user: User;
    try {
      user = await this.prisma.user.create({
        data: {
          email: dto.email,
          username: dto.username,
          passwordHash,
          displayName: dto.displayName,
        },
      });
    } catch (err) {
      if (this.isUniqueViolation(err)) {
        throw new ConflictException('email ou username já em uso');
      }
      throw err;
    }

    this.cls.set(CLS_USER_ID, user.id);
    const safe = toUserResponse(user);
    await this.audit.log({
      action: AuditAction.CREATE,
      entity: 'User',
      entityId: user.id,
      after: safe,
    });
    return safe;
  }

  async findById(id: string): Promise<UserResponse> {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
    });
    if (!user) throw new NotFoundException('user não encontrado');
    return toUserResponse(user);
  }

  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.prisma.user.findFirst({ where: { email, deletedAt: null } });
  }

  async update(id: string, dto: UpdateUserDto): Promise<UserResponse> {
    const before = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
    });
    if (!before) throw new NotFoundException('user não encontrado');

    const after = await this.prisma.user.update({
      where: { id },
      data: dto,
    });
    const safeAfter = toUserResponse(after);
    await this.audit.log({
      action: AuditAction.UPDATE,
      entity: 'User',
      entityId: id,
      before: toUserResponse(before),
      after: safeAfter,
    });
    return safeAfter;
  }

  async softDelete(id: string): Promise<void> {
    const before = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
    });
    if (!before) throw new NotFoundException('user não encontrado');

    await this.prisma.user.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit.log({
      action: AuditAction.DELETE,
      entity: 'User',
      entityId: id,
      before: toUserResponse(before),
    });
  }

  // ---- Perfil público e relação social (follow) ---------------------------

  async getPublicProfile(username: string) {
    const user = await this.prisma.user.findFirst({
      where: { username, deletedAt: null },
      include: { _count: { select: { followers: true, following: true } } },
    });
    if (!user) throw new NotFoundException('usuário não encontrado');
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
      followerCount: user._count.followers,
      followingCount: user._count.following,
    };
  }

  async follow(followerId: string, followingId: string): Promise<void> {
    if (followerId === followingId) {
      throw new BadRequestException('não é possível seguir a si mesmo');
    }
    const target = await this.prisma.user.findFirst({
      where: { id: followingId, deletedAt: null },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('usuário não encontrado');

    await this.prisma.follow.upsert({
      where: { followerId_followingId: { followerId, followingId } },
      update: {},
      create: { followerId, followingId },
    });
  }

  async unfollow(followerId: string, followingId: string): Promise<void> {
    await this.prisma.follow.deleteMany({
      where: { followerId, followingId },
    });
  }

  async isFollowing(followerId: string, followingId: string): Promise<boolean> {
    const follow = await this.prisma.follow.findUnique({
      where: { followerId_followingId: { followerId, followingId } },
    });
    return follow !== null;
  }

  private isUniqueViolation(err: unknown): boolean {
    return (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      err.code === 'P2002'
    );
  }
}
