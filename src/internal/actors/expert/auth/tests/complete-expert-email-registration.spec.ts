import 'reflect-metadata';
import { createHash } from 'crypto';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CompleteExpertRegisterDto } from '../dto/expert-register.dto';
import { CompleteExpertEmailRegistrationUseCase } from '../use-cases/complete-expert-email-registration.usecase';

describe('CompleteExpertRegisterDto & UseCase', () => {
  describe('DTO validation', () => {
    it('accepts first_name with optional last_name omitted', async () => {
      const dto = plainToInstance(CompleteExpertRegisterDto, {
        email: 'expert@example.com',
        otp: '123456',
        password: 'password123',
        first_name: 'Aarav',
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('rejects missing first_name', async () => {
      const dto = plainToInstance(CompleteExpertRegisterDto, {
        email: 'expert@example.com',
        otp: '123456',
        password: 'password123',
        first_name: '',
        last_name: 'Sharma',
      });
      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'first_name')).toBe(true);
    });
  });

  describe('CompleteExpertEmailRegistrationUseCase', () => {
    let useCase: CompleteExpertEmailRegistrationUseCase;
    let userUpdates: Record<string, unknown>[];
    let accountInserts: Record<string, unknown>[];

    const otpHash = createHash('sha256').update('123456').digest('hex');

    beforeEach(() => {
      userUpdates = [];
      accountInserts = [];

      let selectCall = 0;
      const mockTx: any = {
        select: vi.fn().mockImplementation(() => {
          selectCall += 1;
          const callIndex = selectCall;
          const chain: any = {
            from: vi.fn().mockReturnThis(),
            where: vi.fn().mockReturnThis(),
            orderBy: vi.fn().mockReturnThis(),
            limit: vi.fn().mockImplementation(async () => {
              if (callIndex === 1) {
                return [
                  {
                    id: 1,
                    attempts: 0,
                    expires_at: new Date(Date.now() + 60_000),
                    otp: otpHash,
                  },
                ];
              }
              if (callIndex === 2) {
                return [
                  {
                    id: 10,
                    email: 'expert@example.com',
                    email_verified_at: null,
                    avatar: null,
                  },
                ];
              }
              return [];
            }),
          };
          return chain;
        }),
        delete: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue(undefined),
        }),
        update: vi.fn().mockImplementation(() => ({
          set: vi.fn().mockImplementation((payload: Record<string, unknown>) => {
            userUpdates.push(payload);
            return {
              where: vi.fn().mockResolvedValue(undefined),
            };
          }),
        })),
        insert: vi.fn().mockImplementation(() => ({
          values: vi.fn().mockImplementation((payload: Record<string, unknown>) => {
            accountInserts.push(payload);
            return {
              returning: vi.fn().mockResolvedValue([
                { id: 99, email: 'expert@example.com' },
              ]),
            };
          }),
        })),
      };

      const mockDb: any = {
        transaction: vi.fn((cb: (tx: any) => Promise<unknown>) => cb(mockTx)),
      };
      const mockTokenCrypto: any = {
        createAccessToken: vi.fn().mockResolvedValue('access.jwt'),
        createRefreshToken: vi.fn().mockResolvedValue({
          raw: 'raw-refresh',
          hash: 'hashed-refresh',
        }),
      };
      const mockHasher: any = {
        hash: vi.fn().mockResolvedValue('hashed-password'),
      };

      useCase = new CompleteExpertEmailRegistrationUseCase(
        mockDb,
        mockTokenCrypto,
        mockHasher,
      );
    });

    it('persists first_name, last_name, and derived name when both are provided', async () => {
      const res = await useCase.execute({
        email: 'expert@example.com',
        otp: '123456',
        password: 'password123',
        first_name: 'Aarav',
        last_name: 'Sharma',
      });

      expect(res.accessToken).toBe('access.jwt');
      expect(userUpdates[0]).toMatchObject({
        first_name: 'Aarav',
        last_name: 'Sharma',
        full_name: 'Aarav Sharma',
        name: 'Aarav Sharma',
      });
      expect(accountInserts[0]).toMatchObject({
        first_name: 'Aarav',
        last_name: 'Sharma',
        name: 'Aarav Sharma',
      });
    });

    it('persists first_name and null last_name when last_name is omitted', async () => {
      await useCase.execute({
        email: 'expert@example.com',
        otp: '123456',
        password: 'password123',
        first_name: 'Aarav',
      });

      expect(userUpdates[0]).toMatchObject({
        first_name: 'Aarav',
        last_name: null,
        full_name: 'Aarav',
        name: 'Aarav',
      });
      expect(accountInserts[0]).toMatchObject({
        first_name: 'Aarav',
        last_name: null,
        name: 'Aarav',
      });
    });
  });
});
