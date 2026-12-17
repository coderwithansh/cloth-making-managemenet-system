import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { CreateAddressInput, UpdateAddressInput } from './addresses.validator';

/**
 * Retrieves all delivery addresses for a customer.
 */
export async function getCustomerAddresses(customerId: string) {
  return prisma.deliveryAddress.findMany({
    where: { customerId },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
  });
}

/**
 * Retrieves a single delivery address with ownership verification.
 */
export async function getAddressById(id: string, customerId: string, isAdmin = false) {
  const address = await prisma.deliveryAddress.findUnique({
    where: { id },
  });

  if (!address) {
    throw new AppError('Delivery address not found', 404);
  }

  if (address.customerId !== customerId && !isAdmin) {
    throw new AppError('Access denied: You do not have permission to view this address.', 403);
  }

  return address;
}

/**
 * Creates a new delivery address for the customer.
 */
export async function createAddress(customerId: string, input: CreateAddressInput) {
  const count = await prisma.deliveryAddress.count({ where: { customerId } });
  const shouldBeDefault = input.isDefault || count === 0;

  if (shouldBeDefault) {
    await prisma.deliveryAddress.updateMany({
      where: { customerId },
      data: { isDefault: false },
    });
  }

  return prisma.deliveryAddress.create({
    data: {
      customerId,
      recipient: input.recipient || null,
      phone: input.phone,
      addressLine1: input.addressLine1,
      addressLine2: input.addressLine2 || null,
      city: input.city,
      state: input.state,
      postalCode: input.postalCode,
      landmark: input.landmark || null,
      isDefault: shouldBeDefault,
    },
  });
}

/**
 * Updates an existing delivery address.
 */
export async function updateAddress(
  id: string,
  customerId: string,
  input: UpdateAddressInput
) {
  const address = await prisma.deliveryAddress.findUnique({ where: { id } });
  if (!address) {
    throw new AppError('Delivery address not found', 404);
  }

  if (address.customerId !== customerId) {
    throw new AppError('Access denied: You do not own this address.', 403);
  }

  if (input.isDefault) {
    await prisma.deliveryAddress.updateMany({
      where: { customerId },
      data: { isDefault: false },
    });
  }

  return prisma.deliveryAddress.update({
    where: { id },
    data: {
      ...(input.recipient !== undefined ? { recipient: input.recipient || null } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.addressLine1 !== undefined ? { addressLine1: input.addressLine1 } : {}),
      ...(input.addressLine2 !== undefined ? { addressLine2: input.addressLine2 || null } : {}),
      ...(input.city !== undefined ? { city: input.city } : {}),
      ...(input.state !== undefined ? { state: input.state } : {}),
      ...(input.postalCode !== undefined ? { postalCode: input.postalCode } : {}),
      ...(input.landmark !== undefined ? { landmark: input.landmark || null } : {}),
      ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
    },
  });
}

/**
 * Deletes a delivery address.
 */
export async function deleteAddress(id: string, customerId: string) {
  const address = await prisma.deliveryAddress.findUnique({ where: { id } });
  if (!address) {
    throw new AppError('Delivery address not found', 404);
  }

  if (address.customerId !== customerId) {
    throw new AppError('Access denied: You do not own this address.', 403);
  }

  await prisma.deliveryAddress.delete({ where: { id } });

  // If deleted address was default, make the next one default
  if (address.isDefault) {
    const nextAddress = await prisma.deliveryAddress.findFirst({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
    });
    if (nextAddress) {
      await prisma.deliveryAddress.update({
        where: { id: nextAddress.id },
        data: { isDefault: true },
      });
    }
  }

  return { message: 'Address deleted successfully' };
}
