import request from 'supertest';
import { type TestApp, createTestApp, truncateAll, v1 } from './helpers/app';

const validUser = {
  email: 'bob@example.com',
  username: 'bob',
  password: 'password123',
  displayName: 'Bob',
};

async function registerAndGetToken(ctx: TestApp): Promise<{
  accessToken: string;
  userId: string;
}> {
  const res = await request(ctx.app.getHttpServer())
    .post(v1('/auth/register'))
    .send(validUser)
    .expect(201);

  const user = await ctx.prisma.user.findUniqueOrThrow({
    where: { email: validUser.email },
  });

  return { accessToken: res.body.accessToken, userId: user.id };
}

describe('UsersController (e2e)', () => {
  let ctx: TestApp;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  beforeEach(async () => {
    await truncateAll(ctx.prisma);
  });

  afterAll(async () => {
    await ctx.close();
  });

  describe('GET /users/me', () => {
    it('retorna 401 sem token', async () => {
      await request(ctx.app.getHttpServer()).get(v1('/users/me')).expect(401);
    });

    it('retorna user autenticado sem passwordHash', async () => {
      const { accessToken } = await registerAndGetToken(ctx);

      const res = await request(ctx.app.getHttpServer())
        .get(v1('/users/me'))
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body).toMatchObject({
        email: validUser.email,
        username: validUser.username,
        displayName: validUser.displayName,
      });
      expect(res.body).not.toHaveProperty('passwordHash');
    });

    it('retorna 401 com token forjado', async () => {
      await request(ctx.app.getHttpServer())
        .get(v1('/users/me'))
        .set('Authorization', 'Bearer naoeumtokenvalido')
        .expect(401);
    });
  });

  describe('PATCH /users/me', () => {
    it('atualiza bio + grava AuditLog UPDATE com before/after sem passwordHash', async () => {
      const { accessToken, userId } = await registerAndGetToken(ctx);

      const res = await request(ctx.app.getHttpServer())
        .patch(v1('/users/me'))
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ bio: 'amo jogos' })
        .expect(200);

      expect(res.body.bio).toBe('amo jogos');

      const audit = await ctx.prisma.auditLog.findMany({
        where: { entity: 'User', action: 'UPDATE', entityId: userId },
      });
      expect(audit).toHaveLength(1);
      expect(audit[0].userId).toBe(userId);
      expect(audit[0].ip).not.toBeNull();
      const after = audit[0].after as Record<string, unknown> | null;
      const before = audit[0].before as Record<string, unknown> | null;
      expect(after).not.toHaveProperty('passwordHash');
      expect(before).not.toHaveProperty('passwordHash');
      expect(after?.bio).toBe('amo jogos');
      expect(before?.bio).toBeNull();
    });

    it('rejeita campo não permitido (email) com 400', async () => {
      const { accessToken } = await registerAndGetToken(ctx);

      await request(ctx.app.getHttpServer())
        .patch(v1('/users/me'))
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ email: 'novo@example.com' })
        .expect(400);
    });

    it('aceita avatarUrl válida', async () => {
      const { accessToken } = await registerAndGetToken(ctx);

      const res = await request(ctx.app.getHttpServer())
        .patch(v1('/users/me'))
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ avatarUrl: 'https://example.com/a.png' })
        .expect(200);

      expect(res.body.avatarUrl).toBe('https://example.com/a.png');
    });

    it('rejeita avatarUrl inválida (não é URL) com 400', async () => {
      const { accessToken } = await registerAndGetToken(ctx);

      await request(ctx.app.getHttpServer())
        .patch(v1('/users/me'))
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ avatarUrl: 'isso-nao-e-url' })
        .expect(400);
    });
  });

  describe('DELETE /users/me', () => {
    it('faz soft delete (deletedAt preenchido) + grava AuditLog DELETE', async () => {
      const { accessToken, userId } = await registerAndGetToken(ctx);

      await request(ctx.app.getHttpServer())
        .delete(v1('/users/me'))
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(204);

      const user = await ctx.prisma.user.findUnique({ where: { id: userId } });
      expect(user).not.toBeNull();
      expect(user?.deletedAt).not.toBeNull();

      const audit = await ctx.prisma.auditLog.findMany({
        where: { entity: 'User', action: 'DELETE', entityId: userId },
      });
      expect(audit).toHaveLength(1);
      const before = audit[0].before as Record<string, unknown> | null;
      expect(before).not.toHaveProperty('passwordHash');
    });

    it('GET /users/me após delete retorna 404 (user soft-deleted é invisível)', async () => {
      const { accessToken } = await registerAndGetToken(ctx);

      await request(ctx.app.getHttpServer())
        .delete(v1('/users/me'))
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(204);

      // Token ainda é válido (stateless, 15min), mas o user não aparece mais
      await request(ctx.app.getHttpServer())
        .get(v1('/users/me'))
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(404);
    });
  });
});
