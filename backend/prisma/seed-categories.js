"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.INITIAL_CATEGORIES = void 0;
exports.seedCategories = seedCategories;
exports.INITIAL_CATEGORIES = [
    {
        name: 'Suit',
        slug: 'suit',
        description: 'Custom stitched ladies suits, salwar kameez, and anarkali sets',
        displayOrder: 1,
        subcategories: [
            {
                name: 'Straight Suit',
                slug: 'straight-suit',
                description: 'Classic straight cut kurta with straight pants or salwar',
                displayOrder: 1,
            },
            {
                name: 'Anarkali Suit',
                slug: 'anarkali-suit',
                description: 'Flared regal Anarkali silhouette with churidar or dupatta',
                displayOrder: 2,
            },
            {
                name: 'Palazzo Suit',
                slug: 'palazzo-suit',
                description: 'Contemporary short or long kurti paired with wide palazzo bottoms',
                displayOrder: 3,
            },
        ],
    },
    {
        name: 'Blouse',
        slug: 'blouse',
        description: 'Designer, traditional saree blouses and crop tops tailored to perfection',
        displayOrder: 2,
        subcategories: [
            {
                name: 'Regular Blouse',
                slug: 'regular-blouse',
                description: 'Everyday comfortable saree blouse with standard hooks/zipper',
                displayOrder: 1,
            },
            {
                name: 'Designer Blouse',
                slug: 'designer-blouse',
                description: 'Intricate back patterns, sweetheart necks, and designer cuts',
                displayOrder: 2,
            },
            {
                name: 'Bridal Blouse',
                slug: 'bridal-blouse',
                description: 'Heavy embroidery, zardozi work, padded cups, and royal finishes',
                displayOrder: 3,
            },
        ],
    },
    {
        name: 'Lacha / Lehenga',
        slug: 'lacha-lehenga',
        description: 'Festive and bridal flared skirts with coordinated choli and odhni',
        displayOrder: 3,
        subcategories: [
            {
                name: 'Bridal Lacha',
                slug: 'bridal-lacha',
                description: 'Grand bridal lehenga with heavy flare, can-can lining, and embellishments',
                displayOrder: 1,
            },
            {
                name: 'Party Wear Lacha',
                slug: 'party-wear-lacha',
                description: 'Lightweight elegant festive lehengas for sangeet and celebrations',
                displayOrder: 2,
            },
        ],
    },
];
/**
 * Idempotently seeds predefined categories and subcategories.
 * Can be run multiple times safely without producing duplicate records.
 */
async function seedCategories(prisma) {
    console.log('🔄 Seeding Categories and Subcategories...');
    for (const catData of exports.INITIAL_CATEGORIES) {
        const category = await prisma.category.upsert({
            where: { name: catData.name },
            update: {
                slug: catData.slug,
                description: catData.description,
                displayOrder: catData.displayOrder,
                isActive: true,
            },
            create: {
                name: catData.name,
                slug: catData.slug,
                description: catData.description,
                displayOrder: catData.displayOrder,
                isActive: true,
            },
        });
        for (const sub of catData.subcategories) {
            await prisma.subcategory.upsert({
                where: {
                    categoryId_name: {
                        categoryId: category.id,
                        name: sub.name,
                    },
                },
                update: {
                    slug: sub.slug,
                    description: sub.description,
                    displayOrder: sub.displayOrder,
                    isActive: true,
                },
                create: {
                    categoryId: category.id,
                    name: sub.name,
                    slug: sub.slug,
                    description: sub.description,
                    displayOrder: sub.displayOrder,
                    isActive: true,
                },
            });
        }
        console.log(`  ✓ Synced category: ${catData.name} (${catData.subcategories.length} subcategories)`);
    }
    console.log('✅ Categories and Subcategories synced successfully.');
}
