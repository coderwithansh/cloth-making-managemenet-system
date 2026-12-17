import bcrypt from 'bcryptjs';
import { Role, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { generateToken } from '../../utils/jwt';
import { AppError } from '../../middleware/errorHandler';
import {
  RegisterInput,
  LoginInput,
  ChangePasswordInput,
  UpdateProfileInput,
} from './auth.validator';

export interface UserResponse {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: Role;
  createdAt: Date;
}

function sanitizeUser(user: {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: Role;
  createdAt: Date;
}): UserResponse {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    role: user.role,
    createdAt: user.createdAt,
  };
}

/**
 * Public Customer Registration.
 * Invariant: Strictly registers users with Role.CUSTOMER and adminSlot = NULL.
 */
export async function registerCustomer(input: RegisterInput) {
  const normalizedEmail = input.email.toLowerCase().trim();

  // Check for email collision
  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser) {
    throw new AppError('An account with this email address already exists', 409);
  }

  // Hash password securely
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(input.password, salt);

  // Single-admin rule enforcement: Hardcoded Role.CUSTOMER, adminSlot = null
  const newUser = await prisma.user.create({
    data: {
      email: normalizedEmail,
      passwordHash,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      phone: input.phone ? input.phone.trim() : null,
      role: Role.CUSTOMER,
      adminSlot: null,
      isActive: true,
    },
  });

  const token = generateToken({
    userId: newUser.id,
    email: newUser.email,
    role: newUser.role,
  });

  return {
    user: sanitizeUser(newUser),
    token,
  };
}

/**
 * Authenticates Customer or Admin.
 * Verifies credentials, records admin login audit logs, and issues JWT.
 */
export async function loginUser(
  input: LoginInput,
  clientMeta?: { ipAddress?: string; userAgent?: string }
) {
  const normalizedEmail = input.email.toLowerCase().trim();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Please contact support.', 403);
  }

  const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password', 401);
  }

  // Record audit log if shop administrator logs in
  if (user.role === Role.ADMIN) {
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorEmail: user.email,
        action: 'ADMIN_LOGIN_SUCCESS',
        targetType: 'User',
        targetId: user.id,
        ipAddress: clientMeta?.ipAddress || null,
        userAgent: clientMeta?.userAgent || null,
        metadata: { timestamp: new Date().toISOString() },
      },
    });
  }

  const token = generateToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return {
    user: sanitizeUser(user),
    token,
  };
}

/**
 * Retrieves the current authenticated user's profile.
 */
export async function getCurrentUserProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      role: true,
      createdAt: true,
      isActive: true,
    },
  });

  if (!user) {
    throw new AppError('User profile not found', 404);
  }

  return sanitizeUser(user);
}

/**
 * Updates user profile details (name, phone).
 */
export async function updateUserProfile(userId: string, input: UpdateProfileInput) {
  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.firstName !== undefined ? { firstName: input.firstName.trim() } : {}),
      ...(input.lastName !== undefined ? { lastName: input.lastName.trim() } : {}),
      ...(input.phone !== undefined ? { phone: input.phone ? input.phone.trim() : null } : {}),
    },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      role: true,
      createdAt: true,
      isActive: true,
    },
  });

  return sanitizeUser(updatedUser);
}

/**
 * Changes an authenticated user's password securely.
 */
export async function changeUserPassword(userId: string, input: ChangePasswordInput) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  const isCurrentPasswordValid = await bcrypt.compare(input.currentPassword, user.passwordHash);
  if (!isCurrentPasswordValid) {
    throw new AppError('Current password is incorrect', 400);
  }

  if (input.currentPassword === input.newPassword) {
    throw new AppError('New password must be different from the current password', 400);
  }

  const salt = await bcrypt.genSalt(10);
  const newPasswordHash = await bcrypt.hash(input.newPassword, salt);

  await prisma.user.update({
    where: { id: userId },
    data: {
      passwordHash: newPasswordHash,
    },
  });

  // Log password change in audit log
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      actorEmail: user.email,
      action: 'PASSWORD_CHANGED',
      targetType: 'User',
      targetId: user.id,
    },
  });

  return { message: 'Password has been successfully changed' };
}

export async function getCustomers(query: { search?: string; limit?: number; page?: number }) {
  const limit = Math.min(Math.max(Number(query.limit) || 50, 1), 100);
  const page = Math.max(Number(query.page) || 1, 1);
  const skip = (page - 1) * limit;

  const where: Prisma.UserWhereInput = {
    role: Role.CUSTOMER,
    ...(query.search && query.search.trim() !== ''
      ? {
          OR: [
            { firstName: { contains: query.search.trim(), mode: 'insensitive' } },
            { lastName: { contains: query.search.trim(), mode: 'insensitive' } },
            { email: { contains: query.search.trim(), mode: 'insensitive' } },
            { phone: { contains: query.search.trim(), mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        isActive: true,
        createdAt: true,
        _count: {
          select: {
            orders: true,
            measurements: true,
          },
        },
      },
    }),
  ]);

  const customers = users.map((u) => ({
    ...u,
    name: `${u.firstName} ${u.lastName}`.trim() || u.email,
  }));

  return {
    customers,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}
