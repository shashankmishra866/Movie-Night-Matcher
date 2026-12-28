import { describe, expect, it } from '@jest/globals';

import {
  forgotPasswordSchema,
  guestSchema,
  linkGuestToEmailSchema,
  signInSchema,
  signUpSchema,
} from '@/features/auth/schemas';

describe('auth schemas', () => {
  describe('signInSchema', () => {
    it('accepts valid email and password and trims email', () => {
      const result = signInSchema.safeParse({
        email: '  viewer@example.com  ',
        password: 'secret',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.email).toBe('viewer@example.com');
      }
    });

    it('rejects invalid email and empty password', () => {
      const result = signInSchema.safeParse({ email: 'not-an-email', password: '' });
      expect(result.success).toBe(false);
    });
  });

  describe('signUpSchema', () => {
    it('accepts matching passwords and valid fields', () => {
      const result = signUpSchema.safeParse({
        displayName: 'Alex Rivera',
        email: 'alex@example.com',
        password: 'password123',
        confirmPassword: 'password123',
      });
      expect(result.success).toBe(true);
    });

    it('rejects mismatched passwords', () => {
      const result = signUpSchema.safeParse({
        displayName: 'Alex',
        email: 'alex@example.com',
        password: 'password123',
        confirmPassword: 'password999',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual(['confirmPassword']);
      }
    });

    it('rejects short display name and short password', () => {
      const result = signUpSchema.safeParse({
        displayName: 'A',
        email: 'alex@example.com',
        password: '123',
        confirmPassword: '123',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.length).toBeGreaterThanOrEqual(2);
      }
    });
  });

  describe('forgotPasswordSchema', () => {
    it('accepts a valid email', () => {
      expect(forgotPasswordSchema.safeParse({ email: 'test@example.com' }).success).toBe(true);
    });

    it('rejects empty email', () => {
      expect(forgotPasswordSchema.safeParse({ email: '   ' }).success).toBe(false);
    });
  });

  describe('guestSchema', () => {
    it('allows omitted display name', () => {
      expect(guestSchema.safeParse({}).success).toBe(true);
    });

    it('rejects display name over 40 characters', () => {
      expect(guestSchema.safeParse({ displayName: 'x'.repeat(41) }).success).toBe(false);
    });
  });

  describe('linkGuestToEmailSchema', () => {
    it('uses the same validation rules as sign-up', () => {
      expect(linkGuestToEmailSchema).toBe(signUpSchema);
    });
  });
});
