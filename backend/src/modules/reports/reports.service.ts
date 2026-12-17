import { prisma } from '../../config/prisma';
import {
  OrderStatus,
  PaymentVerificationStatus,
  PaymentMethod,
  Role,
  Prisma,
} from '@prisma/client';
import { DateRangeReportInput } from './reports.validator';

/**
 * Computes high-level dashboard metrics for the shop command center.
 */
export async function getDashboardAnalytics() {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    totalCustomers,
    totalOrders,
    pendingOrders,
    inStitchingOrders,
    readyForDeliveryOrders,
    deliveredOrders,
    pendingVerifications,
    activeInventory,
    overdueOrders,
    todayPaymentsAgg,
    monthPaymentsAgg,
    monthSalesAgg,
    outstandingBalanceAgg,
    recentOrders,
    recentPayments,
  ] = await Promise.all([
    prisma.user.count({ where: { role: Role.CUSTOMER } }),
    prisma.order.count(),
    prisma.order.count({ where: { status: OrderStatus.PENDING } }),
    prisma.order.count({
      where: {
        status: {
          in: [
            OrderStatus.CONFIRMED,
            OrderStatus.CUTTING,
            OrderStatus.IN_STITCHING,
            OrderStatus.FINISHING,
            OrderStatus.QUALITY_CHECK,
          ],
        },
      },
    }),
    prisma.order.count({ where: { status: OrderStatus.READY_FOR_DELIVERY } }),
    prisma.order.count({ where: { status: OrderStatus.DELIVERED } }),
    prisma.paymentTransaction.count({
      where: { status: PaymentVerificationStatus.PENDING_VERIFICATION },
    }),
    prisma.inventoryItem.findMany({
      where: { isActive: true },
      select: { stockQuantity: true, minStockLevel: true },
    }),
    prisma.order.count({
      where: {
        expectedCompletionDate: { lt: now },
        status: { notIn: [OrderStatus.DELIVERED, OrderStatus.CANCELLED] },
      },
    }),
    prisma.paymentTransaction.aggregate({
      where: {
        status: PaymentVerificationStatus.VERIFIED,
        createdAt: { gte: todayStart },
      },
      _sum: { amount: true },
    }),
    prisma.paymentTransaction.aggregate({
      where: {
        status: PaymentVerificationStatus.VERIFIED,
        createdAt: { gte: monthStart },
      },
      _sum: { amount: true },
    }),
    prisma.order.aggregate({
      where: {
        createdAt: { gte: monthStart },
        status: { not: OrderStatus.CANCELLED },
      },
      _sum: { totalAmount: true },
    }),
    prisma.order.aggregate({
      where: {
        status: { notIn: [OrderStatus.DELIVERED, OrderStatus.CANCELLED] },
      },
      _sum: { remainingBalance: true },
    }),
    prisma.order.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        customer: { select: { firstName: true, lastName: true, phone: true } },
      },
    }),
    prisma.paymentTransaction.findMany({
      where: { status: PaymentVerificationStatus.VERIFIED },
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        order: {
          select: {
            orderNumber: true,
            customer: { select: { firstName: true, lastName: true } },
          },
        },
      },
    }),
  ]);

  // Compute low stock items
  const lowStockCount = activeInventory.filter((item) =>
    item.stockQuantity.lessThanOrEqualTo(item.minStockLevel)
  ).length;

  // Generate last 6 months trend
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const revenueByMonth = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const nextD = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    const mName = monthNames[d.getMonth()];
    const agg = await prisma.paymentTransaction.aggregate({
      where: {
        status: PaymentVerificationStatus.VERIFIED,
        createdAt: { gte: d, lt: nextD },
      },
      _sum: { amount: true },
    });
    revenueByMonth.push({
      month: mName,
      revenue: (agg._sum.amount || new Prisma.Decimal(0)).toNumber(),
    });
  }

  const totalRevenue = (monthSalesAgg._sum.totalAmount || new Prisma.Decimal(0)).toNumber();
  const activeOrders = pendingOrders + inStitchingOrders + readyForDeliveryOrders;

  const [unpaidOrdersCount, unpaidOrders] = await Promise.all([
    prisma.order.count({
      where: {
        status: { not: OrderStatus.CANCELLED },
        remainingBalance: { gt: 0 },
      },
    }),
    prisma.order.findMany({
      where: {
        status: { not: OrderStatus.CANCELLED },
        remainingBalance: { gt: 0 },
      },
      take: 5,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        totalAmount: true,
        verifiedAmountPaid: true,
        remainingBalance: true,
        createdAt: true,
        customer: { select: { id: true, firstName: true, lastName: true, phone: true } },
      },
    }),
  ]);

  return {
    kpis: {
      totalCustomers,
      totalOrders,
      pendingOrders,
      inStitchingOrders,
      readyForDeliveryOrders,
      deliveredOrders,
      pendingVerifications,
      overdueOrdersCount: overdueOrders,
      lowStockCount,
      todayCollections: todayPaymentsAgg._sum.amount || new Prisma.Decimal(0),
      monthCollections: monthPaymentsAgg._sum.amount || new Prisma.Decimal(0),
      monthSalesTotal: monthSalesAgg._sum.totalAmount || new Prisma.Decimal(0),
      outstandingBalances: outstandingBalanceAgg._sum.remainingBalance || new Prisma.Decimal(0),
      unpaidOrdersCount,
    },
    totalRevenue,
    activeOrders,
    pendingPayments: pendingVerifications,
    unpaidOrdersCount,
    unpaidOrders,
    totalCustomers,
    ordersByStatus: {
      PENDING: pendingOrders,
      IN_STITCHING: inStitchingOrders,
      READY_FOR_DELIVERY: readyForDeliveryOrders,
      DELIVERED: deliveredOrders,
    },
    revenueByMonth,
    recentOrders,
    recentPayments,
  };
}

export async function getPeriodicReport(period: 'daily' | 'weekly' | 'monthly') {
  const now = new Date();
  let startDate: Date;
  const revenueData: Array<{ label: string; revenue: number; expenses: number }> = [];

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  if (period === 'daily') {
    // Last 7 days
    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    for (let i = 6; i >= 0; i--) {
      const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i + 1);
      const label = `${dayNames[dayStart.getDay()]} (${monthNames[dayStart.getMonth()]} ${dayStart.getDate()})`;

      const [payments, expenses] = await Promise.all([
        prisma.paymentTransaction.aggregate({
          where: {
            status: PaymentVerificationStatus.VERIFIED,
            createdAt: { gte: dayStart, lt: dayEnd },
          },
          _sum: { amount: true },
        }),
        prisma.expense.aggregate({
          where: {
            expenseDate: { gte: dayStart, lt: dayEnd },
          },
          _sum: { amount: true },
        }),
      ]);

      revenueData.push({
        label,
        revenue: (payments._sum.amount || new Prisma.Decimal(0)).toNumber(),
        expenses: (expenses._sum.amount || new Prisma.Decimal(0)).toNumber(),
      });
    }
  } else if (period === 'weekly') {
    // Last 4 weeks
    startDate = new Date(now.getTime() - 28 * 24 * 60 * 60 * 1000);
    for (let i = 3; i >= 0; i--) {
      const weekStart = new Date(now.getTime() - (i + 1) * 7 * 24 * 60 * 60 * 1000);
      const weekEnd = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
      const label = `Week ${4 - i}`;

      const [payments, expenses] = await Promise.all([
        prisma.paymentTransaction.aggregate({
          where: {
            status: PaymentVerificationStatus.VERIFIED,
            createdAt: { gte: weekStart, lt: weekEnd },
          },
          _sum: { amount: true },
        }),
        prisma.expense.aggregate({
          where: {
            expenseDate: { gte: weekStart, lt: weekEnd },
          },
          _sum: { amount: true },
        }),
      ]);

      revenueData.push({
        label,
        revenue: (payments._sum.amount || new Prisma.Decimal(0)).toNumber(),
        expenses: (expenses._sum.amount || new Prisma.Decimal(0)).toNumber(),
      });
    }
  } else {
    // Monthly - Last 6 months
    startDate = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    for (let i = 5; i >= 0; i--) {
      const mStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const label = monthNames[mStart.getMonth()];

      const [payments, expenses] = await Promise.all([
        prisma.paymentTransaction.aggregate({
          where: {
            status: PaymentVerificationStatus.VERIFIED,
            createdAt: { gte: mStart, lt: mEnd },
          },
          _sum: { amount: true },
        }),
        prisma.expense.aggregate({
          where: {
            expenseDate: { gte: mStart, lt: mEnd },
          },
          _sum: { amount: true },
        }),
      ]);

      revenueData.push({
        label,
        revenue: (payments._sum.amount || new Prisma.Decimal(0)).toNumber(),
        expenses: (expenses._sum.amount || new Prisma.Decimal(0)).toNumber(),
      });
    }
  }

  // Summary across the period
  const [totalSalesAgg, totalPaymentsAgg, totalExpensesAgg, ordersByStatus] = await Promise.all([
    prisma.order.aggregate({
      where: {
        createdAt: { gte: startDate },
        status: { not: OrderStatus.CANCELLED },
      },
      _sum: { totalAmount: true },
    }),
    prisma.paymentTransaction.aggregate({
      where: {
        status: PaymentVerificationStatus.VERIFIED,
        createdAt: { gte: startDate },
      },
      _sum: { amount: true },
    }),
    prisma.expense.aggregate({
      where: {
        expenseDate: { gte: startDate },
      },
      _sum: { amount: true },
    }),
    prisma.order.groupBy({
      by: ['status'],
      where: {
        createdAt: { gte: startDate },
      },
      _count: true,
    }),
  ]);

  const totalRevenue = (totalSalesAgg._sum.totalAmount || new Prisma.Decimal(0)).toNumber();
  const totalCollected = (totalPaymentsAgg._sum.amount || new Prisma.Decimal(0)).toNumber();
  const totalExpenses = (totalExpensesAgg._sum.amount || new Prisma.Decimal(0)).toNumber();
  const grossProfit = totalCollected - totalExpenses;

  const ordersMap: Record<string, number> = {};
  for (const group of ordersByStatus) {
    ordersMap[group.status] = group._count;
  }

  return {
    period,
    summary: {
      totalRevenue,
      totalCollected,
      totalExpenses,
      grossProfit,
    },
    revenueData,
    [period]: revenueData,
    orders: ordersMap,
  };
}

/**
 * Computes financial reports: revenue, collections, expenses, and gross profit in date range.
 */
export async function getFinancialReport(input: DateRangeReportInput) {
  const { startDate, endDate } = input;

  const dateFilter = {
    ...(startDate || endDate
      ? {
          createdAt: {
            ...(startDate ? { gte: startDate } : {}),
            ...(endDate ? { lte: endDate } : {}),
          },
        }
      : {}),
  };

  const expenseDateFilter = {
    ...(startDate || endDate
      ? {
          expenseDate: {
            ...(startDate ? { gte: startDate } : {}),
            ...(endDate ? { lte: endDate } : {}),
          },
        }
      : {}),
  };

  const [
    salesAgg,
    verifiedPaymentsAgg,
    cashPaymentsAgg,
    upiPaymentsAgg,
    expensesAgg,
    expensesByCategory,
    purchasesAgg,
  ] = await Promise.all([
    // 1. Sales (Total Order Bookings)
    prisma.order.aggregate({
      where: {
        ...dateFilter,
        status: { not: OrderStatus.CANCELLED },
      },
      _sum: {
        totalAmount: true,
        stitchingSubtotal: true,
        deliveryCharge: true,
        additionalCharges: true,
        discountAmount: true,
      },
      _count: true,
    }),
    // 2. Verified Collections
    prisma.paymentTransaction.aggregate({
      where: {
        ...dateFilter,
        status: PaymentVerificationStatus.VERIFIED,
        type: 'PAYMENT',
      },
      _sum: { amount: true },
      _count: true,
    }),
    // 3. Cash Collections
    prisma.paymentTransaction.aggregate({
      where: {
        ...dateFilter,
        status: PaymentVerificationStatus.VERIFIED,
        paymentMethod: PaymentMethod.CASH,
        type: 'PAYMENT',
      },
      _sum: { amount: true },
    }),
    // 4. UPI Collections
    prisma.paymentTransaction.aggregate({
      where: {
        ...dateFilter,
        status: PaymentVerificationStatus.VERIFIED,
        paymentMethod: PaymentMethod.UPI,
        type: 'PAYMENT',
      },
      _sum: { amount: true },
    }),
    // 5. Total Expenses
    prisma.expense.aggregate({
      where: expenseDateFilter,
      _sum: { amount: true },
      _count: true,
    }),
    // 6. Expenses by Category
    prisma.expense.groupBy({
      by: ['category'],
      where: expenseDateFilter,
      _sum: { amount: true },
      _count: true,
    }),
    // 7. Material Purchases
    prisma.purchase.aggregate({
      where: {
        ...(startDate || endDate
          ? {
              purchaseDate: {
                ...(startDate ? { gte: startDate } : {}),
                ...(endDate ? { lte: endDate } : {}),
              },
            }
          : {}),
      },
      _sum: { totalAmount: true },
      _count: true,
    }),
  ]);

  const totalSales = salesAgg._sum.totalAmount || new Prisma.Decimal(0);
  const totalCollections = verifiedPaymentsAgg._sum.amount || new Prisma.Decimal(0);
  const totalExpenses = expensesAgg._sum.amount || new Prisma.Decimal(0);
  const totalMaterialPurchases = purchasesAgg._sum.totalAmount || new Prisma.Decimal(0);

  // Gross profit = Collections received minus operational expenses and material costs
  const grossProfit = totalCollections.minus(totalExpenses);

  return {
    period: {
      startDate: startDate || null,
      endDate: endDate || null,
    },
    sales: {
      orderCount: salesAgg._count,
      totalSales,
      stitchingSubtotal: salesAgg._sum.stitchingSubtotal || new Prisma.Decimal(0),
      deliveryCharges: salesAgg._sum.deliveryCharge || new Prisma.Decimal(0),
      additionalCharges: salesAgg._sum.additionalCharges || new Prisma.Decimal(0),
      discounts: salesAgg._sum.discountAmount || new Prisma.Decimal(0),
    },
    collections: {
      transactionCount: verifiedPaymentsAgg._count,
      totalCollections,
      cashCollections: cashPaymentsAgg._sum.amount || new Prisma.Decimal(0),
      upiCollections: upiPaymentsAgg._sum.amount || new Prisma.Decimal(0),
    },
    expenses: {
      expenseCount: expensesAgg._count,
      totalExpenses,
      categories: expensesByCategory.map((c) => ({
        category: c.category,
        total: c._sum.amount || new Prisma.Decimal(0),
        count: c._count,
      })),
    },
    materialPurchases: {
      purchaseCount: purchasesAgg._count,
      totalAmount: totalMaterialPurchases,
    },
    profitability: {
      estimatedGrossProfit: grossProfit,
    },
  };
}

/**
 * Generates downloadable CSV report of sales and orders.
 */
export async function exportSalesReportCSV(input: DateRangeReportInput): Promise<string> {
  const { startDate, endDate } = input;

  const orders = await prisma.order.findMany({
    where: {
      ...(startDate || endDate
        ? {
            createdAt: {
              ...(startDate ? { gte: startDate } : {}),
              ...(endDate ? { lte: endDate } : {}),
            },
          }
        : {}),
    },
    include: {
      customer: { select: { firstName: true, lastName: true, email: true, phone: true } },
      items: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  const headers = [
    'Order Number',
    'Date',
    'Customer Name',
    'Phone',
    'Email',
    'Delivery Mode',
    'Status',
    'Items Count',
    'Subtotal',
    'Delivery Fee',
    'Total Amount',
    'Verified Paid',
    'Remaining Balance',
  ];

  const rows = orders.map((o) => [
    o.orderNumber,
    o.createdAt.toISOString().split('T')[0],
    `"${o.customer.firstName} ${o.customer.lastName}"`,
    o.customer.phone || '',
    o.customer.email,
    o.deliveryMode,
    o.status,
    o.items.length,
    Number(o.stitchingSubtotal).toFixed(2),
    Number(o.deliveryCharge).toFixed(2),
    Number(o.totalAmount).toFixed(2),
    Number(o.verifiedAmountPaid).toFixed(2),
    Number(o.remainingBalance).toFixed(2),
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
