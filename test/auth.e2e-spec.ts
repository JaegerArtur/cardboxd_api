import request from 'supertest';
import { type TestApp, createTestApp, truncateAll, v1 } from './helpers/app';

const validUser = {
  email: 'alice@example.com',
  username: 'alice',
  password: 'password123',
  displayName: 'Alice',
};

describe('AuthController (e2e)', () => {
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

  describe('POST /auth/register', () => {
    it('cria user, retorna tokens e grava AuditLog CREATE com userId próprio', async () => {
      const res = await request(ctx.app.getHttpServer())
        .post(v1('/auth/register'))
        .send(validUser)
        .expect(201);

      expect(res.body).toMatchObject({
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
        tokenType: 'Bearer',
        expiresIn: expect.any(Number),
      });

      const user = await ctx.prisma.user.findUnique({
        where: { email: validUser.email },
      });
      expect(user).not.toBeNull();
      expect(user?.passwordHash).not.toBe(validUser.password);

      const audit = await ctx.prisma.auditLog.findMany({
        where: { entity: 'User', action: 'CREATE' },
      });
      expect(audit).toHaveLength(1);
      expect(audit[0].userId).toBe(user!.id);
      const after = audit[0].after as Record<string, unknown> | null;
      expect(after).not.toHaveProperty('passwordHash');
    });

    it('rejeita senha curta com 400', async () => {
      await request(ctx.app.getHttpServer())
        .post(v1('/auth/register'))
        .send({ ...validUser, password: 'short' })
        .expect(400);
    });

    it('rejeita campo extra com 400 (forbidNonWhitelisted)', async () => {
      await request(ctx.app.getHttpServer())
        .post(v1('/auth/register'))
        .send({ ...validUser, role: 'admin' })
        .expect(400);
    });

    it('rejeita email duplicado com 409', async () => {
      await request(ctx.app.getHttpServer())
        .post(v1('/auth/register'))
        .send(validUser)
        .expect(201);

      await request(ctx.app.getHttpServer())
        .post(v1('/auth/register'))
        .send({ ...validUser, username: 'alice2' })
        .expect(409);
    });

    it('rejeita username duplicado com 409', async () => {
      await request(ctx.app.getHttpServer())
        .post(v1('/auth/register'))
        .send(validUser)
        .expect(201);

      await request(ctx.app.getHttpServer())
        .post(v1('/auth/register'))
        .send({ ...validUser, email: 'other@example.com' })
        .expect(409);
    });
  });

  describe('POST /auth/login', () => {
    beforeEach(async () => {
      await request(ctx.app.getHttpServer())
        .post(v1('/auth/register'))
        .send(validUser)
        .expect(201);
    });

    it('emite tokens com credenciais válidas', async () => {
      const res = await request(ctx.app.getHttpServer())
        .post(v1('/auth/login'))
        .send({ email: validUser.email, password: validUser.password })
        .expect(200);

      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.refreshToken).toEqual(expect.any(String));
    });

    it('retorna 401 com senha errada', async () => {
      await request(ctx.app.getHttpServer())
        .post(v1('/auth/login'))
        .send({ email: validUser.email, password: 'errada-mesmo' })
        .expect(401);
    });

    it('retorna 401 com email inexistente', async () => {
      await request(ctx.app.getHttpServer())
        .post(v1('/auth/login'))
        .send({ email: 'naoexiste@example.com', password: 'password123' })
        .expect(401);
    });
  });

  describe('POST /auth/refresh', () => {
    it('emite novos tokens com refresh válido', async () => {
      const reg = await request(ctx.app.getHttpServer())
        .post(v1('/auth/register'))
        .send(validUser)
        .expect(201);

      const res = await request(ctx.app.getHttpServer())
        .post(v1('/auth/refresh'))
        .send({ refreshToken: reg.body.refreshToken })
        .expect(200);

      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.refreshToken).toEqual(expect.any(String));
    });

    it('retorna 401 com refresh token forjado', async () => {
      await request(ctx.app.getHttpServer())
        .post(v1('/auth/refresh'))
        .send({
          refreshToken:
            'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ4In0.invalida',
        })
        .expect(401);
    });
  });

  describe('POST /auth/logout', () => {
    it('exige token (401 sem auth)', async () => {
      await request(ctx.app.getHttpServer())
        .post(v1('/auth/logout'))
        .expect(401);
    });

    it('retorna 204 com token válido', async () => {
      const reg = await request(ctx.app.getHttpServer())
        .post(v1('/auth/register'))
        .send(validUser)
        .expect(201);

      await request(ctx.app.getHttpServer())
        .post(v1('/auth/logout'))
        .set('Authorization', `Bearer ${reg.body.accessToken}`)
        .expect(204);
    });
  });
});
