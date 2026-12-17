"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const dotenv_1 = __importDefault(require("dotenv"));
const seed_categories_1 = require("./seed-categories");
const seed_measurements_1 = require("./seed-measurements");
dotenv_1.default.config();
const prisma = new client_1.PrismaClient();
async function seedAdmin() {
    const adminEmail = process.env.INITIAL_ADMIN_EMAIL || 'admin@tailorshop.com';
    const adminPassword = process.env.INITIAL_ADMIN_PASSWORD || 'AdminSecurePass@2026!';
    const firstName = process.env.INITIAL_ADMIN_FIRST_NAME || 'Boutique';
    const lastName = process.env.INITIAL_ADMIN_LAST_NAME || 'Owner';
    const phone = process.env.INITIAL_ADMIN_PHONE || '9876543210';
    console.log(`🔄 Checking Initial Shop Administrator (${adminEmail})...`);
    // Check if an admin already exists in the system
    const existingAdmin = await prisma.user.findFirst({
        where: { role: client_1.Role.ADMIN },
    });
    const salt = await bcryptjs_1.default.genSalt(10);
    const passwordHash = await bcryptjs_1.default.hash(adminPassword, salt);
    if (existingAdmin) {
        console.log(`ℹ️ Admin account already exists (ID: ${existingAdmin.id}, Email: ${existingAdmin.email}).`);
        // Ensure adminSlot invariant is 1
        if (existingAdmin.adminSlot !== 1) {
            await prisma.user.update({
                where: { id: existingAdmin.id },
                data: { adminSlot: 1 },
            });
            console.log('  ✓ Enforced adminSlot = 1 constraint on existing admin.');
        }
        return existingAdmin;
    }
    // Create initial administrator with adminSlot = 1
    const newAdmin = await prisma.user.create({
        data: {
            email: adminEmail.toLowerCase().trim(),
            passwordHash,
            role: client_1.Role.ADMIN,
            adminSlot: 1, // Enforces single-admin constraint at DB level
            firstName,
            lastName,
            phone,
            isActive: true,
        },
    });
    console.log(`✅ Single shop administrator created successfully: ${newAdmin.email}`);
    return newAdmin;
}
async function main() {
    console.log('========================================================');
    console.log('🚀 TSMS Database Seeder: Initializing Tailor Shop System');
    console.log('========================================================');
    try {
        // 1. Seed Single Shop Administrator
        await seedAdmin();
        // 2. Seed Predefined Categories & Subcategories
        await (0, seed_categories_1.seedCategories)(prisma);
        // 3. Seed Category-specific Measurement Templates & Fields
        await (0, seed_measurements_1.seedMeasurements)(prisma);
        console.log('========================================================');
        console.log('🎉 Seeding completed successfully!');
        console.log('========================================================');
    }
    catch (err) {
        console.error('❌ Seeding failed:', err);
        process.exit(1);
    }
    finally {
        await prisma.$disconnect();
    }
}
main();
