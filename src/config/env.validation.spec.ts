import { validateEnv } from './env.validation';

describe('validateEnv', () => {
  it('accepts a complete valid environment', () => {
    const result = validateEnv({
      NODE_ENV: 'test',
      PORT: '3001',
      DATABASE_URL: 'postgresql://garage:garage@localhost:5432/garage_pro',
      REDIS_URL: 'redis://localhost:6379',
    });

    expect(result.PORT).toBe(3001);
  });

  it('rejects an environment without required infrastructure URLs', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'test',
        DATABASE_URL: '',
        REDIS_URL: '',
      }),
    ).toThrow('Invalid environment configuration');
  });
});
