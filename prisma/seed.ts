import bcrypt from "bcryptjs";
import { PrismaClient, UserRole, BookingStatus } from "@prisma/client";
import { INITIAL_VENDORS, MEAL_SLOT_IDS } from "../src/lib/vendors";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding SpinEat Sunway database...");

  // 1. Seed 15 realistic Sunway eateries + all 5 meal-slot quotas each
  for (const v of INITIAL_VENDORS) {
    await prisma.vendor.upsert({
      where: { id: v.id },
      update: {
        name: v.name,
        area: v.area,
        address: v.address,
        campusLandmark: v.campusLandmark,
        cuisine: v.cuisine,
        dietaryTags: v.dietaryTags,
        budgetTier: v.budgetTier,
        distanceKm: v.distanceKm,
        distanceRing: v.distanceRing,
        walkMinutes: v.walkMinutes,
        signatureDish: v.signatureDish,
        signaturePriceRm: v.signaturePriceRm,
        avgPriceRm: v.avgPriceRm,
        offerNote: v.offerNote,
        soloFriendly: v.soloFriendly,
        maxPartySize: v.maxPartySize,
        vibeNote: v.vibeNote,
        lat: v.coords.lat,
        lng: v.coords.lng,
        mapsUrl: v.mapsUrl,
        imageUrl: v.imageUrl,
        active: v.active,
        approved: v.approved,
      },
      create: {
        id: v.id,
        name: v.name,
        area: v.area,
        address: v.address,
        campusLandmark: v.campusLandmark,
        cuisine: v.cuisine,
        dietaryTags: v.dietaryTags,
        budgetTier: v.budgetTier,
        distanceKm: v.distanceKm,
        distanceRing: v.distanceRing,
        walkMinutes: v.walkMinutes,
        signatureDish: v.signatureDish,
        signaturePriceRm: v.signaturePriceRm,
        avgPriceRm: v.avgPriceRm,
        offerNote: v.offerNote,
        soloFriendly: v.soloFriendly,
        maxPartySize: v.maxPartySize,
        vibeNote: v.vibeNote,
        lat: v.coords.lat,
        lng: v.coords.lng,
        mapsUrl: v.mapsUrl,
        imageUrl: v.imageUrl,
        active: v.active,
        approved: v.approved,
      },
    });

    for (const slot of MEAL_SLOT_IDS) {
      const q = v.quotas[slot];
      await prisma.vendorQuota.upsert({
        where: { vendorId_mealSlot: { vendorId: v.id, mealSlot: slot } },
        update: {
          isOpen: q.enabled,
          seatsTotal: q.totalTables,
          seatsRemaining: q.remainingTables,
          maxDiscount: q.maxDiscount,
        },
        create: {
          vendorId: v.id,
          mealSlot: slot,
          isOpen: q.enabled,
          seatsTotal: q.totalTables,
          seatsRemaining: q.remainingTables,
          maxDiscount: q.maxDiscount,
        },
      });
    }
  }

  console.log(`Seeded ${INITIAL_VENDORS.length} Sunway eateries and ${INITIAL_VENDORS.length * 5} meal-slot quotas.`);

  // 2. Seed 3 ready-to-test demo accounts
  const studentHash = await bcrypt.hash("Sunway123!", 10);
  const vendorHash = await bcrypt.hash("Vendor123!", 10);
  const adminHash = await bcrypt.hash("Admin123!", 10);

  const student = await prisma.user.upsert({
    where: { email: "student@imail.sunway.edu.my" },
    update: {
      name: "Wei Lin",
      passwordHash: studentHash,
      role: UserRole.STUDENT,
      campus: "Sunway University",
      verified: true,
      trustScore: 100,
    },
    create: {
      id: "demo-student-1",
      name: "Wei Lin",
      email: "student@imail.sunway.edu.my",
      passwordHash: studentHash,
      role: UserRole.STUDENT,
      campus: "Sunway University",
      verified: true,
      trustScore: 100,
    },
  });

  const firstSunwayGeo = INITIAL_VENDORS.find((v) => v.area === "Sunway Geo") ?? INITIAL_VENDORS[0];

  const vendorUser = await prisma.user.upsert({
    where: { email: "vendor@sunwaygeo.my" },
    update: {
      name: "Kopi & Kaya Geo Manager",
      passwordHash: vendorHash,
      role: UserRole.VENDOR,
      campus: "Sunway Geo",
      verified: true,
      vendorId: firstSunwayGeo.id,
    },
    create: {
      id: "demo-vendor-1",
      name: "Kopi & Kaya Geo Manager",
      email: "vendor@sunwaygeo.my",
      passwordHash: vendorHash,
      role: UserRole.VENDOR,
      campus: "Sunway Geo",
      verified: true,
      vendorId: firstSunwayGeo.id,
    },
  });

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@makanwheel.my" },
    update: {
      name: "MakanWheel Ops Admin",
      passwordHash: adminHash,
      role: UserRole.ADMIN,
      campus: "Sunway HQ",
      verified: true,
    },
    create: {
      id: "demo-admin-1",
      name: "MakanWheel Ops Admin",
      email: "admin@makanwheel.my",
      passwordHash: adminHash,
      role: UserRole.ADMIN,
      campus: "Sunway HQ",
      verified: true,
    },
  });

  // 3. Seed baseline history for demo student if none exist
  const existingBookings = await prisma.booking.count({ where: { userId: student.id } });
  if (existingBookings === 0) {
    const now = Date.now();
    await prisma.booking.createMany({
      data: [
        {
          id: "BK-SUN01",
          code: "4185",
          qrToken: "MW-QR-SUN01-4185",
          userId: student.id,
          vendorId: "nasi-lemak-lagoon",
          mealSlot: "lunch",
          partySize: 1,
          discountPercent: 20,
          estimatedSavedRm: 2.7,
          etaMinutes: 15,
          arriveBy: new Date(now - 48 * 3600 * 1000),
          status: BookingStatus.CHECKED_IN,
          createdAt: new Date(now - 48 * 3600 * 1000 - 15 * 60 * 1000),
          checkedInAt: new Date(now - 48 * 3600 * 1000 - 3 * 60 * 1000),
        },
        {
          id: "BK-SUN02",
          code: "7392",
          qrToken: "MW-QR-SUN02-7392",
          userId: student.id,
          vendorId: "bowl-club-geo",
          mealSlot: "dinner",
          partySize: 2,
          discountPercent: 20,
          estimatedSavedRm: 8.36,
          etaMinutes: 30,
          arriveBy: new Date(now - 24 * 3600 * 1000),
          status: BookingStatus.CHECKED_IN,
          createdAt: new Date(now - 24 * 3600 * 1000 - 30 * 60 * 1000),
          checkedInAt: new Date(now - 24 * 3600 * 1000 - 8 * 60 * 1000),
        },
      ],
    });

    await prisma.trustEvent.createMany({
      data: [
        {
          userId: student.id,
          delta: 0,
          reason: "Campus email verified — starting Trust Score 100",
          createdAt: new Date(now - 72 * 3600 * 1000),
        },
        {
          userId: student.id,
          delta: 0,
          reason: "Checked in on time at Nasi Lemak Lagoon 11 (max 100)",
          bookingId: "BK-SUN01",
          createdAt: new Date(now - 48 * 3600 * 1000),
        },
        {
          userId: student.id,
          delta: 0,
          reason: "Checked in on time at The Bowl Club (max 100)",
          bookingId: "BK-SUN02",
          createdAt: new Date(now - 24 * 3600 * 1000),
        },
      ],
    });
  }

  // 4. Seed initial audit log
  const existingLogs = await prisma.auditLog.count();
  if (existingLogs === 0) {
    await prisma.auditLog.create({
      data: {
        actorId: adminUser.id,
        action: "SYSTEM_SEED",
        targetType: "SYSTEM",
        targetId: "spineat-sunway",
        meta: {
          vendorsSeeded: INITIAL_VENDORS.length,
          demoVendorUser: vendorUser.email,
        },
      },
    });
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
