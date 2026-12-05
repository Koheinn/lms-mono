import { PasswordService } from './password.service';

describe('PasswordService', () => {
  const service = new PasswordService();

  it('hashes with Argon2id and verifies matching passwords', async () => {
    const hash = await service.hash('Str0ng-Pass!');
    expect(hash).toContain('argon2id');
    await expect(service.verify(hash, 'Str0ng-Pass!')).resolves.toBe(true);
    await expect(service.verify(hash, 'wrong-password')).resolves.toBe(false);
  });
});
