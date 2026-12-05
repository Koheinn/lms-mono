import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegisterDto } from './register.dto';

describe('RegisterDto', () => {
  it('accepts a valid student registration payload', async () => {
    const dto = plainToInstance(RegisterDto, {
      name: 'Sofia Nguyen',
      email: 'sofia@example.com',
      password: 'Str0ng-Pass!',
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('does not declare role fields (role escalation must be stripped by ValidationPipe whitelist)', () => {
    expect(Object.keys(new RegisterDto())).not.toContain('role');
    expect(Object.getOwnPropertyNames(RegisterDto.prototype)).not.toContain('role');
  });
});
