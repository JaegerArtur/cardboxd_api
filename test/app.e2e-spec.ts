import request from 'supertest';
import { type TestApp, createTestApp, truncateAll } from './helpers/app';

describe('Health (e2e)', () => {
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

  it('GET /health responde { status: "ok" } sem versionamento', async () => {
    const res = await request(ctx.app.getHttpServer())
      .get('/health')
      .expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
