import request from 'supertest';
import { type TestApp, createTestApp, truncateAll } from './helpers/app';

describe('AppController (e2e)', () => {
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

  it('GET / é público e responde Hello World!', async () => {
    await request(ctx.app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });
});
