---
title: "Property Platform: Source Code"
---

# Property Platform: Source Code

## Contents

- `README.md`
- `.env.example`
- `next.config.mjs`
- `package.json`
- `prisma/schema.prisma`
- `prisma/seed.ts`
- `src/actions/agents.ts`
- `src/actions/auth.ts`
- `src/actions/bookings.ts`
- `src/actions/enquiries.ts`
- `src/actions/listings.ts`
- `src/actions/units.ts`
- `src/actions/vehicles.ts`
- `src/app/admin/agents/page.tsx`
- `src/app/admin/bookings/page.tsx`
- `src/app/admin/commissions/page.tsx`
- `src/app/admin/enquiries/page.tsx`
- `src/app/admin/layout.tsx`
- `src/app/admin/listings/page.tsx`
- `src/app/admin/page.tsx`
- `src/app/admin/projects/[id]/page.tsx`
- `src/app/admin/vehicles/page.tsx`
- `src/app/api/auth/[...nextauth]/route.ts`
- `src/app/dashboard/new/page.tsx`
- `src/app/dashboard/page.tsx`
- `src/app/land/[id]/page.tsx`
- `src/app/layout.tsx`
- `src/app/login/page.tsx`
- `src/app/page.tsx`
- `src/app/projects/[slug]/page.tsx`
- `src/app/stays/[id]/page.tsx`
- `src/components/EnquiryForm.tsx`
- `src/components/EnquiryStatusForm.tsx`
- `src/components/ListingForm.tsx`
- `src/components/PublishToggle.tsx`
- `src/lib/access.ts`
- `src/lib/auth.ts`
- `src/lib/format.ts`
- `src/lib/guards.ts`
- `src/lib/prisma.ts`
- `tsconfig.json`
- `types/next-auth.d.ts`


## `README.md`

````markdown
# Property Platform

A full-stack system for real estate developments, land, short-let stays, and car hire.

Stack: Next.js 15 (App Router, TypeScript), PostgreSQL, Prisma, NextAuth v5 (credentials login).

## What's included

**Public site**
- Developments with units, land plots, and stays, each with a map link and photo
- Enquiry form on every listing; enquiries are routed to the listing's agent

**Admin console (`/admin`)**
- Overview with counts
- Agents and freelance agents, each with their own login and commission rate
- Listings: add developments, land, and stays; assign agents; publish or unpublish
- Units inside each development: add units and set them Available, Reserved, or Sold
- Enquiries inbox with status tracking
- Vehicles for car hire
- Bookings for stays and cars, with overlap protection
- Commissions: totals per agent, calculated from sold units

**Agent dashboard (`/dashboard`)**
- Only the agent's own listings and enquiries
- Units sold, sales value, and commission earned
- Create new listings, which are saved as drafts until the admin publishes them

## Known limits in this version

- Commission is calculated from sold units only. Stay and car-hire commission is not yet included.
- Photos are web addresses (paste a link), not uploads.
- Public car-hire booking is not yet available; bookings are made by the admin.
- Agent accounts can be created but not disabled from the screen yet.
- Form errors show as a generic error page. Friendlier messages are the next polish step.
- Booking and listing pages have not been tested in a browser.

## 1. Install

You need Node.js 20 or later and a PostgreSQL database.

```bash
npm install
cp .env.example .env
```

Edit `.env`:
- `DATABASE_URL`: your Postgres connection string
- `AUTH_SECRET`: run `openssl rand -base64 32` and paste the output
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: your first admin login

## 2. Create the database tables

```bash
npx prisma migrate dev --name init
```

Run this once. The schema has changed since the first version, so if you created an earlier migration, delete the `prisma/migrations` folder first, then run this command.

## 3. Create the first admin

```bash
npm run db:seed
```

The database starts empty apart from this one admin account.

## 4. Run locally

```bash
npm run dev
```

- Public site: http://localhost:3000
- Login: http://localhost:3000/login
- Admin console: http://localhost:3000/admin

## 5. Set up the business

1. Sign in as admin and open **Agents**. Add your company agents and freelance agents, and give each a temporary password.
2. Open **Listings** and add a development, land plot, or stay. Assign an agent and tick **Publish** when it's ready.
3. For a development, click **Units** and add the units with prices. Mark sold units as **Sold** so commissions update.
4. Agents sign in at `/login` and land on `/dashboard`, where they can add their own listings as drafts.

## 6. Deploy

Recommended: Vercel for the app, and a managed PostgreSQL service such as Neon or Supabase.

1. Push this folder to a GitHub repository.
2. Create a Postgres database and copy its connection string.
3. In Vercel, import the repository and add the environment variables from `.env.example`. Set `AUTH_URL` to your live domain.
4. Create the tables on the live database once:
   ```bash
   DATABASE_URL="your-live-connection-string" npx prisma migrate deploy
   ```
5. Create the admin account once:
   ```bash
   DATABASE_URL="your-live-connection-string" ADMIN_EMAIL="you@example.com" ADMIN_PASSWORD="your-password" npm run db:seed
   ```

## Security notes before real clients use it

- Use a strong `AUTH_SECRET` and a long admin password.
- Agents can only see and change their own records. Admin-only pages and actions are checked on the server.
- Before launch, add rate limiting on login and an email-based password reset.
- Have someone experienced review the code before you take payments or store client personal data.

## Verifying the build

This session could not install packages, so the code has not been compiled or run. Run `npm run build` once. If it reports errors, send me the output and I'll fix them.
````


## `.env.example`

```bash
# Copy this file to .env and fill in the values.

# PostgreSQL connection string (local or from your hosted database provider)
DATABASE_URL="postgresql://user:password@localhost:5432/property_platform"

# Secret for signing login sessions. Generate with: openssl rand -base64 32
AUTH_SECRET="replace-with-a-long-random-string"

# Public URL of the site
AUTH_URL="http://localhost:3000"

# First admin account, created by `npm run db:seed`
ADMIN_EMAIL="you@example.com"
ADMIN_PASSWORD="choose-a-long-password"
```


## `next.config.mjs`

```javascript
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
```


## `package.json`

```json
{
  "name": "property-platform",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "prisma generate && next build",
    "start": "next start",
    "db:migrate": "prisma migrate dev",
    "db:deploy": "prisma migrate deploy",
    "db:seed": "tsx prisma/seed.ts",
    "postinstall": "prisma generate"
  },
  "prisma": {
    "seed": "tsx prisma/seed.ts"
  },
  "dependencies": {
    "@prisma/client": "5.22.0",
    "bcryptjs": "2.4.3",
    "next": "15.1.0",
    "next-auth": "5.0.0-beta.25",
    "react": "19.0.0",
    "react-dom": "19.0.0",
    "zod": "3.23.8"
  },
  "devDependencies": {
    "@types/bcryptjs": "2.4.6",
    "@types/node": "22.9.0",
    "@types/react": "19.0.0",
    "prisma": "5.22.0",
    "tsx": "4.19.2",
    "typescript": "5.6.3"
  }
}
```


## `prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ---------- Enums ----------

enum Role {
  ADMIN
  AGENT
}

enum AgentKind {
  INTERNAL   // works directly for the company
  FREELANCE  // freelances under the company, paid by commission
}

enum UnitStatus {
  AVAILABLE
  RESERVED
  SOLD
}

enum EnquiryStatus {
  NEW
  CONTACTED
  CLOSED
}

enum EnquiryTarget {
  PROJECT
  LAND
  STAY
}

enum BookingKind {
  STAY
  CAR
}

enum BookingStatus {
  BOOKED
  CANCELLED
}

enum VehicleStatus {
  AVAILABLE
  IN_SERVICE
}

// ---------- Users and agents ----------

model User {
  id           String   @id @default(cuid())
  email        String   @unique
  name         String
  passwordHash String
  role         Role     @default(AGENT)
  active       Boolean  @default(true)
  createdAt    DateTime @default(now())
  agent        Agent?
}

model Agent {
  id            String     @id @default(cuid())
  userId        String     @unique
  user          User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  phone         String
  kind          AgentKind  @default(INTERNAL)
  commissionPct Float      @default(0)
  createdAt     DateTime   @default(now())
  projects      Project[]
  lands         Land[]
  rentals       Rental[]
  enquiries     Enquiry[]
}

// ---------- Listings ----------

model Project {
  id           String   @id @default(cuid())
  title        String
  slug         String   @unique
  location     String
  lat          Float?
  lng          Float?
  description  String
  imageUrl     String?
  priceFromKes Int?
  published    Boolean  @default(false)
  agentId      String?
  agent        Agent?   @relation(fields: [agentId], references: [id], onDelete: SetNull)
  units        Unit[]
  createdAt    DateTime @default(now())
}

model Unit {
  id        String     @id @default(cuid())
  projectId String
  project   Project    @relation(fields: [projectId], references: [id], onDelete: Cascade)
  code      String
  bedrooms  Int
  priceKes  Int
  status    UnitStatus @default(AVAILABLE)
  createdAt DateTime   @default(now())

  @@unique([projectId, code])
}

model Land {
  id          String   @id @default(cuid())
  title       String
  location    String
  lat         Float?
  lng         Float?
  description String
  imageUrl    String?
  sizeAcres   Float
  priceKes    Int
  published   Boolean  @default(false)
  agentId     String?
  agent       Agent?   @relation(fields: [agentId], references: [id], onDelete: SetNull)
  createdAt   DateTime @default(now())
}

model Rental {
  id             String    @id @default(cuid())
  title          String
  location       String
  lat            Float?
  lng            Float?
  description    String
  imageUrl       String?
  nightlyRateKes Int
  published      Boolean   @default(false)
  agentId        String?
  agent          Agent?    @relation(fields: [agentId], references: [id], onDelete: SetNull)
  bookings       Booking[]
  createdAt      DateTime  @default(now())
}

// ---------- Car hire and bookings ----------

model Vehicle {
  id           String        @id @default(cuid())
  make         String
  model        String
  plate        String        @unique
  dailyRateKes Int
  status       VehicleStatus @default(AVAILABLE)
  bookings     Booking[]
  createdAt    DateTime      @default(now())
}

model Booking {
  id         String        @id @default(cuid())
  kind       BookingKind
  rentalId   String?
  rental     Rental?       @relation(fields: [rentalId], references: [id], onDelete: Cascade)
  vehicleId  String?
  vehicle    Vehicle?      @relation(fields: [vehicleId], references: [id], onDelete: Cascade)
  guestName  String
  phone      String
  startDate  DateTime
  endDate    DateTime
  days       Int
  totalKes   Int
  status     BookingStatus @default(BOOKED)
  createdAt  DateTime      @default(now())

  @@index([rentalId, status])
  @@index([vehicleId, status])
}

// ---------- Enquiries from the public site ----------

model Enquiry {
  id         String         @id @default(cuid())
  targetType EnquiryTarget
  targetId   String
  name       String
  phone      String
  email      String?
  message    String
  status     EnquiryStatus  @default(NEW)
  agentId    String?
  agent      Agent?         @relation(fields: [agentId], references: [id], onDelete: SetNull)
  createdAt  DateTime       @default(now())

  @@index([agentId])
}
```


## `prisma/seed.ts`

```typescript
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

// Creates only the first admin account. No sample listings are added,
// so the system starts empty as requested.
const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL?.toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password || password.length < 8) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (min 8 characters) in your .env file.");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Admin ${email} already exists. Nothing to do.`);
    return;
  }

  await prisma.user.create({
    data: {
      email,
      name: "Administrator",
      passwordHash: await bcrypt.hash(password, 12),
      role: "ADMIN",
    },
  });

  console.log(`Created admin account ${email}.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
```


## `src/actions/agents.ts`

```typescript
"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/guards";

const AgentInput = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Enter a valid email"),
  phone: z.string().min(6, "Enter a phone number"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  kind: z.enum(["INTERNAL", "FREELANCE"]),
  commissionPct: z.coerce.number().min(0).max(100),
});

/** Admin creates an agent or a freelance agent with their own login. */
export async function createAgent(formData: FormData) {
  await requireRole("ADMIN");

  const data = AgentInput.parse(Object.fromEntries(formData));
  const passwordHash = await bcrypt.hash(data.password, 12);

  await prisma.user.create({
    data: {
      email: data.email.toLowerCase(),
      name: data.name,
      passwordHash,
      role: "AGENT",
      agent: {
        create: {
          phone: data.phone,
          kind: data.kind,
          commissionPct: data.commissionPct,
        },
      },
    },
  });

  revalidatePath("/admin/agents");
}
```


## `src/actions/auth.ts`

```typescript
"use server";

import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/lib/auth";

export async function login(formData: FormData) {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/dashboard",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      redirect("/login?error=1");
    }
    // Re-throw so Next.js can complete the redirect after a successful sign-in.
    throw error;
  }
}

export async function logout() {
  await signOut({ redirectTo: "/login" });
}
```


## `src/actions/bookings.ts`

```typescript
"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/guards";

const DAY_MS = 86_400_000;

const BookingInput = z.object({
  kind: z.enum(["STAY", "CAR"]),
  targetId: z.string().min(1, "Choose a stay or vehicle"),
  guestName: z.string().min(2, "Guest name is required"),
  phone: z.string().min(6, "Phone is required"),
  start: z.coerce.date({ invalid_type_error: "Start date is required" }),
  end: z.coerce.date({ invalid_type_error: "End date is required" }),
});

/**
 * Admin books a stay or a car for a date range.
 * The check and the insert run in one serializable transaction, so two
 * bookings for the same dates cannot both succeed.
 */
export async function createBooking(formData: FormData) {
  await requireRole("ADMIN");

  const [kindRaw, targetId] = String(formData.get("target") ?? "").split(":");

  const input = BookingInput.parse({
    kind: kindRaw,
    targetId,
    guestName: String(formData.get("guestName") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
    start: formData.get("startDate"),
    end: formData.get("endDate"),
  });

  if (input.end <= input.start) {
    throw new Error("End date must be after the start date.");
  }

  const days = Math.max(1, Math.ceil((input.end.getTime() - input.start.getTime()) / DAY_MS));

  await prisma.$transaction(
    async (tx) => {
      let rate: number;

      if (input.kind === "STAY") {
        const stay = await tx.rental.findUnique({ where: { id: input.targetId } });
        if (!stay) throw new Error("Stay not found.");
        rate = stay.nightlyRateKes;
      } else {
        const vehicle = await tx.vehicle.findUnique({ where: { id: input.targetId } });
        if (!vehicle || vehicle.status !== "AVAILABLE") {
          throw new Error("This vehicle is not available for booking.");
        }
        rate = vehicle.dailyRateKes;
      }

      const clash = await tx.booking.findFirst({
        where: {
          kind: input.kind,
          status: "BOOKED",
          ...(input.kind === "STAY"
            ? { rentalId: input.targetId }
            : { vehicleId: input.targetId }),
          startDate: { lt: input.end },
          endDate: { gt: input.start },
        },
      });
      if (clash) {
        throw new Error("Those dates overlap an existing booking.");
      }

      await tx.booking.create({
        data: {
          kind: input.kind,
          rentalId: input.kind === "STAY" ? input.targetId : null,
          vehicleId: input.kind === "CAR" ? input.targetId : null,
          guestName: input.guestName,
          phone: input.phone,
          startDate: input.start,
          endDate: input.end,
          days,
          totalKes: days * rate,
        },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  revalidatePath("/admin/bookings");
}

export async function cancelBooking(formData: FormData) {
  await requireRole("ADMIN");

  const id = String(formData.get("id"));
  await prisma.booking.update({ where: { id }, data: { status: "CANCELLED" } });
  revalidatePath("/admin/bookings");
}
```


## `src/actions/enquiries.ts`

```typescript
"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAccess } from "@/lib/access";

const EnquiryInput = z.object({
  targetType: z.enum(["PROJECT", "LAND", "STAY"]),
  targetId: z.string().min(1),
  name: z.string().min(2, "Enter your name"),
  phone: z.string().min(6, "Enter a phone number"),
  email: z.string().email("Enter a valid email").nullable(),
  message: z.string().min(5, "Add a short message"),
  returnTo: z
    .string()
    .startsWith("/")
    .refine((path) => !path.startsWith("//"), "Invalid return path"),
});

/** Looks up a published listing and the agent who owns it. */
async function ownerOf(
  type: "PROJECT" | "LAND" | "STAY",
  id: string,
): Promise<{ found: boolean; agentId: string | null }> {
  if (type === "PROJECT") {
    const row = await prisma.project.findFirst({
      where: { id, published: true },
      select: { agentId: true },
    });
    return row ? { found: true, agentId: row.agentId } : { found: false, agentId: null };
  }
  if (type === "LAND") {
    const row = await prisma.land.findFirst({
      where: { id, published: true },
      select: { agentId: true },
    });
    return row ? { found: true, agentId: row.agentId } : { found: false, agentId: null };
  }
  const row = await prisma.rental.findFirst({
    where: { id, published: true },
    select: { agentId: true },
  });
  return row ? { found: true, agentId: row.agentId } : { found: false, agentId: null };
}

/** Public: anyone can send an enquiry on a published listing. */
export async function submitEnquiry(formData: FormData) {
  const emailRaw = String(formData.get("email") ?? "").trim();

  const data = EnquiryInput.parse({
    targetType: String(formData.get("targetType")),
    targetId: String(formData.get("targetId")),
    name: String(formData.get("name") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
    email: emailRaw || null,
    message: String(formData.get("message") ?? "").trim(),
    returnTo: String(formData.get("returnTo") ?? "/"),
  });

  const owner = await ownerOf(data.targetType, data.targetId);
  if (!owner.found) {
    throw new Error("This listing is no longer available.");
  }

  await prisma.enquiry.create({
    data: {
      targetType: data.targetType,
      targetId: data.targetId,
      name: data.name,
      phone: data.phone,
      email: data.email,
      message: data.message,
      agentId: owner.agentId,
    },
  });

  redirect(`${data.returnTo}?sent=1`);
}

/** Admin sees all enquiries; an agent can only update their own. */
export async function updateEnquiryStatus(formData: FormData) {
  const access = await getAccess();

  const id = String(formData.get("id"));
  const status = z.enum(["NEW", "CONTACTED", "CLOSED"]).parse(formData.get("status"));

  const result = await prisma.enquiry.updateMany({
    where: access.isAdmin ? { id } : { id, agentId: access.agentId },
    data: { status },
  });
  if (result.count === 0) {
    throw new Error("Enquiry not found.");
  }

  revalidatePath("/admin/enquiries");
  revalidatePath("/dashboard");
}
```


## `src/actions/listings.ts`

```typescript
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAccess } from "@/lib/access";
import { requireRole } from "@/lib/guards";

function num(formData: FormData, key: string): number | null {
  const raw = formData.get(key);
  if (raw == null || String(raw).trim() === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function str(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

const Base = z.object({
  type: z.enum(["PROJECT", "LAND", "STAY"]),
  title: z.string().min(3, "Title is required"),
  location: z.string().min(2, "Location is required"),
  description: z.string().min(10, "Add a short description"),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
  imageUrl: z.string().url("Photo must be a full web address").nullable(),
  agentId: z.string().nullable(),
  published: z.boolean(),
});

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `${base}-${Date.now().toString(36)}`;
}

function revalidateListings() {
  revalidatePath("/");
  revalidatePath("/admin/listings");
  revalidatePath("/dashboard");
}

/**
 * Creates a development, land plot, or stay.
 * Admins can assign any agent and publish immediately.
 * Agents create drafts assigned to themselves; the admin publishes them later.
 */
export async function createListing(formData: FormData) {
  const access = await getAccess();

  const parsed = Base.parse({
    type: str(formData, "type"),
    title: str(formData, "title"),
    location: str(formData, "location"),
    description: str(formData, "description"),
    lat: num(formData, "lat"),
    lng: num(formData, "lng"),
    imageUrl: str(formData, "imageUrl") || null,
    agentId: access.isAdmin ? str(formData, "agentId") || null : access.agentId,
    published: access.isAdmin && formData.get("published") === "on",
  });

  const { type, ...fields } = parsed;

  if (type === "PROJECT") {
    await prisma.project.create({
      data: {
        ...fields,
        slug: slugify(fields.title),
        priceFromKes: num(formData, "priceFromKes"),
      },
    });
  } else if (type === "LAND") {
    const sizeAcres = num(formData, "sizeAcres");
    const priceKes = num(formData, "priceKes");
    if (sizeAcres == null || priceKes == null) {
      throw new Error("Land needs a size in acres and a price.");
    }
    await prisma.land.create({ data: { ...fields, sizeAcres, priceKes } });
  } else {
    const nightlyRateKes = num(formData, "nightlyRateKes");
    if (nightlyRateKes == null) {
      throw new Error("Stays need a nightly rate.");
    }
    await prisma.rental.create({ data: { ...fields, nightlyRateKes } });
  }

  revalidateListings();
}

/** Admin only: publish or unpublish a listing on the public site. */
export async function togglePublished(formData: FormData) {
  await requireRole("ADMIN");

  const type = str(formData, "type");
  const id = str(formData, "id");
  const published = str(formData, "published") === "true";

  if (type === "PROJECT") {
    await prisma.project.update({ where: { id }, data: { published } });
  } else if (type === "LAND") {
    await prisma.land.update({ where: { id }, data: { published } });
  } else if (type === "STAY") {
    await prisma.rental.update({ where: { id }, data: { published } });
  } else {
    throw new Error("Unknown listing type.");
  }

  revalidateListings();
}
```


## `src/actions/units.ts`

```typescript
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/guards";

const UnitInput = z.object({
  projectId: z.string().min(1),
  code: z.string().min(1, "Unit code is required"),
  bedrooms: z.coerce.number().int().min(0).max(20),
  priceKes: z.coerce.number().int().min(0),
});

export async function addUnit(formData: FormData) {
  await requireRole("ADMIN");

  const data = UnitInput.parse(Object.fromEntries(formData));

  const exists = await prisma.unit.findUnique({
    where: { projectId_code: { projectId: data.projectId, code: data.code } },
  });
  if (exists) {
    throw new Error(`Unit ${data.code} already exists in this development.`);
  }

  await prisma.unit.create({ data });

  revalidatePath(`/admin/projects/${data.projectId}`);
  revalidatePath("/");
}

export async function setUnitStatus(formData: FormData) {
  await requireRole("ADMIN");

  const unitId = String(formData.get("unitId"));
  const projectId = String(formData.get("projectId"));
  const status = z.enum(["AVAILABLE", "RESERVED", "SOLD"]).parse(formData.get("status"));

  await prisma.unit.update({ where: { id: unitId }, data: { status } });

  revalidatePath(`/admin/projects/${projectId}`);
  revalidatePath(`/admin/commissions`);
  revalidatePath("/");
}
```


## `src/actions/vehicles.ts`

```typescript
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/guards";

const VehicleInput = z.object({
  make: z.string().min(2, "Make is required"),
  model: z.string().min(1, "Model is required"),
  plate: z.string().min(3, "Plate is required"),
  dailyRateKes: z.coerce.number().int().min(0),
});

export async function createVehicle(formData: FormData) {
  await requireRole("ADMIN");

  const data = VehicleInput.parse({
    make: String(formData.get("make") ?? "").trim(),
    model: String(formData.get("model") ?? "").trim(),
    plate: String(formData.get("plate") ?? "").trim().toUpperCase(),
    dailyRateKes: formData.get("dailyRateKes"),
  });

  const exists = await prisma.vehicle.findUnique({ where: { plate: data.plate } });
  if (exists) {
    throw new Error(`A vehicle with plate ${data.plate} already exists.`);
  }

  await prisma.vehicle.create({ data });
  revalidatePath("/admin/vehicles");
}

export async function setVehicleStatus(formData: FormData) {
  await requireRole("ADMIN");

  const id = String(formData.get("id"));
  const status = z.enum(["AVAILABLE", "IN_SERVICE"]).parse(formData.get("status"));

  await prisma.vehicle.update({ where: { id }, data: { status } });
  revalidatePath("/admin/vehicles");
  revalidatePath("/admin/bookings");
}
```


## `src/app/admin/agents/page.tsx`

```tsx
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/guards";
import { createAgent } from "@/actions/agents";

export const dynamic = "force-dynamic";

export default async function AgentsPage() {
  await requireRole("ADMIN");

  const agents = await prisma.agent.findMany({
    include: { user: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <>
      <h1>Agents</h1>

      <section className="card">
        <h2>Add an agent</h2>
        <form action={createAgent} className="form-grid">
          <label>
            Full name
            <input name="name" required />
          </label>
          <label>
            Email (login)
            <input name="email" type="email" required />
          </label>
          <label>
            Phone
            <input name="phone" required />
          </label>
          <label>
            Temporary password
            <input name="password" type="password" minLength={8} required />
          </label>
          <label>
            Type
            <select name="kind" defaultValue="INTERNAL">
              <option value="INTERNAL">Company agent</option>
              <option value="FREELANCE">Freelance agent</option>
            </select>
          </label>
          <label>
            Commission %
            <input name="commissionPct" type="number" min={0} max={100} step="0.1" defaultValue={5} required />
          </label>
          <div style={{ alignSelf: "end" }}>
            <button type="submit">Create agent</button>
          </div>
        </form>
      </section>

      <section className="card">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Type</th>
              <th>Commission</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {agents.map((a) => (
              <tr key={a.id}>
                <td>{a.user.name}</td>
                <td>{a.user.email}</td>
                <td>{a.phone}</td>
                <td>{a.kind === "FREELANCE" ? "Freelance" : "Company"}</td>
                <td>{a.commissionPct}%</td>
                <td>{a.user.active ? "Active" : "Disabled"}</td>
              </tr>
            ))}
            {agents.length === 0 && (
              <tr>
                <td colSpan={6} className="muted">No agents yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </>
  );
}
```


## `src/app/admin/bookings/page.tsx`

```tsx
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/guards";
import { createBooking, cancelBooking } from "@/actions/bookings";
import { formatKES } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function BookingsPage() {
  await requireRole("ADMIN");

  const [rentals, vehicles, bookings] = await Promise.all([
    prisma.rental.findMany({ orderBy: { title: "asc" } }),
    prisma.vehicle.findMany({ where: { status: "AVAILABLE" }, orderBy: { make: "asc" } }),
    prisma.booking.findMany({
      include: { rental: true, vehicle: true },
      orderBy: { startDate: "desc" },
      take: 200,
    }),
  ]);

  return (
    <>
      <h1>Bookings</h1>

      <section className="card">
        <h2>New booking</h2>
        <form action={createBooking} className="form-grid">
          <label>
            Stay or car
            <select name="target" required defaultValue="">
              <option value="" disabled>Choose…</option>
              {rentals.map((r) => (
                <option key={r.id} value={`STAY:${r.id}`}>Stay: {r.title}</option>
              ))}
              {vehicles.map((v) => (
                <option key={v.id} value={`CAR:${v.id}`}>Car: {v.make} {v.model} ({v.plate})</option>
              ))}
            </select>
          </label>
          <label>
            Guest name
            <input name="guestName" required />
          </label>
          <label>
            Phone
            <input name="phone" required />
          </label>
          <label>
            From
            <input name="startDate" type="date" required />
          </label>
          <label>
            To
            <input name="endDate" type="date" required />
          </label>
          <div style={{ alignSelf: "end" }}>
            <button type="submit">Book</button>
          </div>
        </form>
        <p className="muted">Only available vehicles appear in the car list. Overlapping dates are rejected.</p>
      </section>

      <section className="card">
        <table>
          <thead>
            <tr><th>Dates</th><th>Guest</th><th>Item</th><th>Days</th><th>Total</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {bookings.map((b) => (
              <tr key={b.id}>
                <td>{b.startDate.toLocaleDateString("en-KE")} → {b.endDate.toLocaleDateString("en-KE")}</td>
                <td>{b.guestName} · {b.phone}</td>
                <td>
                  {b.kind === "STAY" ? `Stay: ${b.rental?.title}` : `Car: ${b.vehicle?.make} ${b.vehicle?.model}`}
                </td>
                <td>{b.days}</td>
                <td>{formatKES(b.totalKes)}</td>
                <td>{b.status === "BOOKED" ? "Booked" : "Cancelled"}</td>
                <td>
                  {b.status === "BOOKED" && (
                    <form action={cancelBooking}>
                      <input type="hidden" name="id" value={b.id} />
                      <button type="submit">Cancel</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {bookings.length === 0 && (
              <tr><td colSpan={7} className="muted">No bookings yet.</td></tr>
            )}
          </tbody>
        </table>
      </section>
    </>
  );
}
```


## `src/app/admin/commissions/page.tsx`

```tsx
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/guards";
import { formatKES } from "@/lib/format";

export const dynamic = "force-dynamic";

type Row = {
  key: string;
  name: string;
  kind: string;
  pct: number;
  count: number;
  value: number;
  commission: number;
};

/**
 * Commission is calculated from units marked SOLD:
 * sale price x the agent's commission percentage.
 * Stay and car-hire bookings are not included here yet.
 */
export default async function CommissionsPage() {
  await requireRole("ADMIN");

  const soldUnits = await prisma.unit.findMany({
    where: { status: "SOLD" },
    include: { project: { include: { agent: { include: { user: true } } } } },
  });

  const byAgent = new Map<string, Row>();
  for (const unit of soldUnits) {
    const agent = unit.project.agent;
    const key = agent?.id ?? "unassigned";
    const row =
      byAgent.get(key) ??
      {
        key,
        name: agent?.user.name ?? "Unassigned",
        kind: agent ? (agent.kind === "FREELANCE" ? "Freelance" : "Company") : "-",
        pct: agent?.commissionPct ?? 0,
        count: 0,
        value: 0,
        commission: 0,
      };
    row.count += 1;
    row.value += unit.priceKes;
    row.commission = Math.round((row.value * row.pct) / 100);
    byAgent.set(key, row);
  }

  const rows = [...byAgent.values()].sort((a, b) => b.commission - a.commission);
  const totalCommission = rows.reduce((sum, r) => sum + r.commission, 0);

  return (
    <>
      <h1>Commissions</h1>
      <p className="muted">Total commission owed on unit sales: <strong>{formatKES(totalCommission)}</strong></p>
      <section className="card">
        <table>
          <thead>
            <tr><th>Agent</th><th>Type</th><th>Rate</th><th>Units sold</th><th>Sales value</th><th>Commission</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>{r.name}</td>
                <td>{r.kind}</td>
                <td>{r.pct}%</td>
                <td>{r.count}</td>
                <td>{formatKES(r.value)}</td>
                <td>{formatKES(r.commission)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="muted">No units sold yet.</td></tr>
            )}
          </tbody>
        </table>
      </section>
    </>
  );
}
```


## `src/app/admin/enquiries/page.tsx`

```tsx
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/guards";
import { EnquiryStatusForm } from "@/components/EnquiryStatusForm";

export const dynamic = "force-dynamic";

export default async function EnquiriesPage() {
  await requireRole("ADMIN");

  const enquiries = await prisma.enquiry.findMany({
    include: { agent: { include: { user: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <>
      <h1>Enquiries</h1>
      <section className="card">
        <table>
          <thead>
            <tr><th>Date</th><th>Name</th><th>Contact</th><th>Message</th><th>For</th><th>Agent</th><th>Status</th></tr>
          </thead>
          <tbody>
            {enquiries.map((e) => (
              <tr key={e.id}>
                <td>{e.createdAt.toLocaleDateString("en-KE")}</td>
                <td>{e.name}</td>
                <td>{e.phone}{e.email ? ` · ${e.email}` : ""}</td>
                <td>{e.message}</td>
                <td>{e.targetType.toLowerCase()}</td>
                <td>{e.agent?.user.name ?? "Unassigned"}</td>
                <td><EnquiryStatusForm id={e.id} status={e.status} /></td>
              </tr>
            ))}
            {enquiries.length === 0 && (
              <tr><td colSpan={7} className="muted">No enquiries yet.</td></tr>
            )}
          </tbody>
        </table>
      </section>
    </>
  );
}
```


## `src/app/admin/layout.tsx`

```tsx
import Link from "next/link";
import type { ReactNode } from "react";
import { requireRole } from "@/lib/guards";
import { logout } from "@/actions/auth";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireRole("ADMIN");

  return (
    <>
      <header>
        <strong>Admin console</strong>
        <nav>
          <Link href="/admin">Overview</Link>
          <Link href="/admin/agents">Agents</Link>
          <Link href="/admin/listings">Listings</Link>
          <Link href="/admin/enquiries">Enquiries</Link>
          <Link href="/admin/vehicles">Vehicles</Link>
          <Link href="/admin/bookings">Bookings</Link>
          <Link href="/admin/commissions">Commissions</Link>
          <Link href="/">View site</Link>
          <form action={logout} style={{ display: "inline" }}>
            <button type="submit" style={{ marginLeft: 16 }}>Sign out</button>
          </form>
        </nav>
      </header>
      <main>{children}</main>
    </>
  );
}
```


## `src/app/admin/listings/page.tsx`

```tsx
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/guards";
import { ListingForm } from "@/components/ListingForm";
import { PublishToggle } from "@/components/PublishToggle";
import { formatKES } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ListingsPage() {
  await requireRole("ADMIN");

  const [agents, projects, lands, rentals] = await Promise.all([
    prisma.agent.findMany({ include: { user: true }, orderBy: { createdAt: "desc" } }),
    prisma.project.findMany({ include: { agent: { include: { user: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.land.findMany({ include: { agent: { include: { user: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.rental.findMany({ include: { agent: { include: { user: true } } }, orderBy: { createdAt: "desc" } }),
  ]);

  const agentOptions = agents.map((a) => ({ id: a.id, name: a.user.name, kind: a.kind }));

  const rows = [
    ...projects.map((p) => ({
      key: p.id, type: "PROJECT" as const, label: "Development", id: p.id,
      title: p.title, location: p.location, price: formatKES(p.priceFromKes),
      agent: p.agent?.user.name ?? "Unassigned", published: p.published, hasUnits: true,
    })),
    ...lands.map((l) => ({
      key: l.id, type: "LAND" as const, label: "Land", id: l.id,
      title: l.title, location: l.location, price: formatKES(l.priceKes),
      agent: l.agent?.user.name ?? "Unassigned", published: l.published, hasUnits: false,
    })),
    ...rentals.map((r) => ({
      key: r.id, type: "STAY" as const, label: "Stay", id: r.id,
      title: r.title, location: r.location, price: `${formatKES(r.nightlyRateKes)} / night`,
      agent: r.agent?.user.name ?? "Unassigned", published: r.published, hasUnits: false,
    })),
  ];

  return (
    <>
      <h1>Listings</h1>

      <section className="card">
        <h2>Add a listing</h2>
        <ListingForm agents={agentOptions} isAdmin={true} />
      </section>

      <section className="card">
        <h2>All listings</h2>
        <table>
          <thead>
            <tr>
              <th>Type</th><th>Title</th><th>Location</th><th>Price</th><th>Agent</th><th>Published</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>{r.label}</td>
                <td>{r.title}</td>
                <td>{r.location}</td>
                <td>{r.price}</td>
                <td>{r.agent}</td>
                <td>{r.published ? "Yes" : "No"}</td>
                <td style={{ display: "flex", gap: 8 }}>
                  <PublishToggle type={r.type} id={r.id} published={r.published} />
                  {r.hasUnits && <Link href={`/admin/projects/${r.id}`}>Units</Link>}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={7} className="muted">No listings yet.</td></tr>
            )}
          </tbody>
        </table>
      </section>
    </>
  );
}
```


## `src/app/admin/page.tsx`

```tsx
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminOverview() {
  const [agents, freelance, projects, lands, rentals] = await Promise.all([
    prisma.agent.count(),
    prisma.agent.count({ where: { kind: "FREELANCE" } }),
    prisma.project.count(),
    prisma.land.count(),
    prisma.rental.count(),
  ]);

  const stats = [
    { label: "Agents", value: agents },
    { label: "Freelance agents", value: freelance },
    { label: "Developments", value: projects },
    { label: "Land plots", value: lands },
    { label: "Stays", value: rentals },
  ];

  return (
    <>
      <h1>Overview</h1>
      <div className="grid">
        {stats.map((s) => (
          <div className="card" key={s.label}>
            <p className="muted">{s.label}</p>
            <p style={{ fontSize: 28, margin: 0 }}>{s.value}</p>
          </div>
        ))}
      </div>
    </>
  );
}
```


## `src/app/admin/projects/[id]/page.tsx`

```tsx
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/guards";
import { addUnit, setUnitStatus } from "@/actions/units";
import { formatKES } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ProjectUnitsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("ADMIN");
  const { id } = await params;

  const project = await prisma.project.findUnique({
    where: { id },
    include: { units: { orderBy: { code: "asc" } } },
  });
  if (!project) notFound();

  const sold = project.units.filter((u) => u.status === "SOLD").length;

  return (
    <>
      <h1>{project.title}</h1>
      <p className="muted">
        {project.location} · {project.units.length} units · {sold} sold
      </p>

      <section className="card">
        <h2>Add a unit</h2>
        <form action={addUnit} className="form-grid">
          <input type="hidden" name="projectId" value={project.id} />
          <label>
            Unit code
            <input name="code" placeholder="e.g. A1" required />
          </label>
          <label>
            Bedrooms
            <input name="bedrooms" type="number" min={0} max={20} required />
          </label>
          <label>
            Price (KES)
            <input name="priceKes" type="number" min={0} required />
          </label>
          <div style={{ alignSelf: "end" }}>
            <button type="submit">Add unit</button>
          </div>
        </form>
      </section>

      <section className="card">
        <table>
          <thead>
            <tr><th>Unit</th><th>Bedrooms</th><th>Price</th><th>Status</th></tr>
          </thead>
          <tbody>
            {project.units.map((u) => (
              <tr key={u.id}>
                <td>{u.code}</td>
                <td>{u.bedrooms}</td>
                <td>{formatKES(u.priceKes)}</td>
                <td>
                  <form action={setUnitStatus} style={{ display: "flex", gap: 8 }}>
                    <input type="hidden" name="unitId" value={u.id} />
                    <input type="hidden" name="projectId" value={project.id} />
                    <select name="status" defaultValue={u.status}>
                      <option value="AVAILABLE">Available</option>
                      <option value="RESERVED">Reserved</option>
                      <option value="SOLD">Sold</option>
                    </select>
                    <button type="submit">Save</button>
                  </form>
                </td>
              </tr>
            ))}
            {project.units.length === 0 && (
              <tr><td colSpan={4} className="muted">No units yet.</td></tr>
            )}
          </tbody>
        </table>
      </section>
    </>
  );
}
```


## `src/app/admin/vehicles/page.tsx`

```tsx
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/guards";
import { createVehicle, setVehicleStatus } from "@/actions/vehicles";
import { formatKES } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function VehiclesPage() {
  await requireRole("ADMIN");

  const vehicles = await prisma.vehicle.findMany({ orderBy: { createdAt: "desc" } });

  return (
    <>
      <h1>Vehicles (car hire)</h1>

      <section className="card">
        <h2>Add a vehicle</h2>
        <form action={createVehicle} className="form-grid">
          <label>
            Make
            <input name="make" required />
          </label>
          <label>
            Model
            <input name="model" required />
          </label>
          <label>
            Plate number
            <input name="plate" required />
          </label>
          <label>
            Daily rate (KES)
            <input name="dailyRateKes" type="number" min={0} required />
          </label>
          <div style={{ alignSelf: "end" }}>
            <button type="submit">Add vehicle</button>
          </div>
        </form>
      </section>

      <section className="card">
        <table>
          <thead>
            <tr><th>Vehicle</th><th>Plate</th><th>Daily rate</th><th>Status</th></tr>
          </thead>
          <tbody>
            {vehicles.map((v) => (
              <tr key={v.id}>
                <td>{v.make} {v.model}</td>
                <td>{v.plate}</td>
                <td>{formatKES(v.dailyRateKes)}</td>
                <td>
                  <form action={setVehicleStatus} style={{ display: "flex", gap: 8 }}>
                    <input type="hidden" name="id" value={v.id} />
                    <select name="status" defaultValue={v.status}>
                      <option value="AVAILABLE">Available</option>
                      <option value="IN_SERVICE">In service</option>
                    </select>
                    <button type="submit">Save</button>
                  </form>
                </td>
              </tr>
            ))}
            {vehicles.length === 0 && (
              <tr><td colSpan={4} className="muted">No vehicles yet.</td></tr>
            )}
          </tbody>
        </table>
      </section>
    </>
  );
}
```


## `src/app/api/auth/[...nextauth]/route.ts`

```typescript
import { handlers } from "@/lib/auth";

export const { GET, POST } = handlers;
```


## `src/app/dashboard/new/page.tsx`

```tsx
import Link from "next/link";
import { requireRole } from "@/lib/guards";
import { ListingForm } from "@/components/ListingForm";

export default async function NewListingPage() {
  await requireRole("AGENT");

  return (
    <main>
      <p><Link href="/dashboard">← Back to dashboard</Link></p>
      <h1>New listing</h1>
      <p className="muted">
        Your listing is saved as a draft and assigned to you. The office publishes it after review.
      </p>
      <section className="card">
        <ListingForm agents={null} isAdmin={false} />
      </section>
    </main>
  );
}
```


## `src/app/dashboard/page.tsx`

```tsx
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/guards";
import { logout } from "@/actions/auth";
import { formatKES, mapsLink } from "@/lib/format";
import { EnquiryStatusForm } from "@/components/EnquiryStatusForm";

export const dynamic = "force-dynamic";

/** Agent dashboard: only this agent's listings, enquiries, and commission. */
export default async function AgentDashboard() {
  const user = await requireRole("AGENT");

  const agent = await prisma.agent.findUnique({
    where: { userId: user.id },
    include: {
      projects: { orderBy: { createdAt: "desc" } },
      lands: { orderBy: { createdAt: "desc" } },
      rentals: { orderBy: { createdAt: "desc" } },
      enquiries: { orderBy: { createdAt: "desc" }, take: 50 },
    },
  });

  if (!agent) {
    return (
      <main>
        <p>Your account is not linked to an agent profile. Contact the office.</p>
        <form action={logout}><button type="submit">Sign out</button></form>
      </main>
    );
  }

  const soldUnits = await prisma.unit.findMany({
    where: { status: "SOLD", project: { agentId: agent.id } },
  });
  const soldValue = soldUnits.reduce((sum, u) => sum + u.priceKes, 0);
  const commission = Math.round((soldValue * agent.commissionPct) / 100);

  return (
    <main>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>Welcome, {user.name ?? "agent"}</h1>
        <form action={logout}><button type="submit">Sign out</button></form>
      </div>
      <p className="muted">
        {agent.kind === "FREELANCE" ? "Freelance agent" : "Agent"} · Commission {agent.commissionPct}%
      </p>

      <div className="grid">
        <div className="card">
          <p className="muted">Units sold</p>
          <p style={{ fontSize: 24, margin: 0 }}>{soldUnits.length}</p>
        </div>
        <div className="card">
          <p className="muted">Sales value</p>
          <p style={{ fontSize: 24, margin: 0 }}>{formatKES(soldValue)}</p>
        </div>
        <div className="card">
          <p className="muted">Commission earned</p>
          <p style={{ fontSize: 24, margin: 0 }}>{formatKES(commission)}</p>
        </div>
      </div>

      <div style={{ margin: "16px 0" }}>
        <Link href="/dashboard/new"><button type="button">+ New listing</button></Link>
      </div>

      <h2>Enquiries</h2>
      <div className="card">
        <table>
          <thead>
            <tr><th>Date</th><th>Name</th><th>Contact</th><th>Message</th><th>For</th><th>Status</th></tr>
          </thead>
          <tbody>
            {agent.enquiries.map((e) => (
              <tr key={e.id}>
                <td>{e.createdAt.toLocaleDateString("en-KE")}</td>
                <td>{e.name}</td>
                <td>{e.phone}{e.email ? ` · ${e.email}` : ""}</td>
                <td>{e.message}</td>
                <td>{e.targetType.toLowerCase()}</td>
                <td><EnquiryStatusForm id={e.id} status={e.status} /></td>
              </tr>
            ))}
            {agent.enquiries.length === 0 && (
              <tr><td colSpan={6} className="muted">No enquiries yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <h2>My developments</h2>
      <div className="grid">
        {agent.projects.map((p) => (
          <div className="card" key={p.id}>
            <h3>{p.title}</h3>
            <p className="muted">{p.location} · {p.published ? "Published" : "Draft"}</p>
            <p>{formatKES(p.priceFromKes)}</p>
            <a href={mapsLink(p.lat, p.lng, p.location)} target="_blank" rel="noopener noreferrer">View location</a>
          </div>
        ))}
        {agent.projects.length === 0 && <p className="muted">None yet.</p>}
      </div>

      <h2>My land</h2>
      <div className="grid">
        {agent.lands.map((l) => (
          <div className="card" key={l.id}>
            <h3>{l.title}</h3>
            <p className="muted">{l.location} · {l.sizeAcres} acres · {l.published ? "Published" : "Draft"}</p>
            <p>{formatKES(l.priceKes)}</p>
            <a href={mapsLink(l.lat, l.lng, l.location)} target="_blank" rel="noopener noreferrer">View location</a>
          </div>
        ))}
        {agent.lands.length === 0 && <p className="muted">None yet.</p>}
      </div>

      <h2>My stays</h2>
      <div className="grid">
        {agent.rentals.map((r) => (
          <div className="card" key={r.id}>
            <h3>{r.title}</h3>
            <p className="muted">{r.location} · {r.published ? "Published" : "Draft"}</p>
            <p>{formatKES(r.nightlyRateKes)} per night</p>
            <a href={mapsLink(r.lat, r.lng, r.location)} target="_blank" rel="noopener noreferrer">View location</a>
          </div>
        ))}
        {agent.rentals.length === 0 && <p className="muted">None yet.</p>}
      </div>
    </main>
  );
}
```


## `src/app/land/[id]/page.tsx`

```tsx
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatKES, mapsLink } from "@/lib/format";
import { EnquiryForm } from "@/components/EnquiryForm";

export const dynamic = "force-dynamic";

export default async function LandPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sent?: string }>;
}) {
  const { id } = await params;
  const { sent } = await searchParams;

  const land = await prisma.land.findFirst({ where: { id, published: true } });
  if (!land) notFound();

  return (
    <>
      <header>
        <Link href="/" style={{ color: "#f5efe3" }}>← All listings</Link>
      </header>
      <main>
        <h1>{land.title}</h1>
        <p className="muted">{land.location} · {land.sizeAcres} acres</p>
        {land.imageUrl && <img src={land.imageUrl} alt={land.title} style={{ width: "100%", borderRadius: 10 }} />}
        <p><strong>{formatKES(land.priceKes)}</strong></p>
        <p>{land.description}</p>
        <p><a href={mapsLink(land.lat, land.lng, land.location)} target="_blank" rel="noopener noreferrer">View location</a></p>

        <EnquiryForm targetType="LAND" targetId={land.id} returnTo={`/land/${land.id}`} sent={sent === "1"} />
      </main>
    </>
  );
}
```


## `src/app/layout.tsx`

```tsx
import type { ReactNode } from "react";

export const metadata = {
  title: "Property Platform",
  description: "Real estate, land, and rentals",
};

const styles = `
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; color: #1a1a1a; background: #faf8f4; }
  a { color: #7a4f1d; }
  header { display: flex; justify-content: space-between; align-items: center; padding: 16px 24px; background: #1f2a24; color: #f5efe3; }
  header a { color: #f5efe3; text-decoration: none; margin-left: 16px; }
  main { max-width: 1100px; margin: 0 auto; padding: 24px; }
  .card { background: #fff; border: 1px solid #e6dfd1; border-radius: 10px; padding: 16px; margin-bottom: 16px; }
  .grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
  .form-grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
  label { display: flex; flex-direction: column; font-size: 14px; gap: 4px; }
  input, select, textarea { padding: 8px; border: 1px solid #cfc6b4; border-radius: 6px; font: inherit; }
  textarea { min-height: 80px; }
  button { padding: 10px 16px; background: #1f2a24; color: #f5efe3; border: 0; border-radius: 6px; cursor: pointer; font: inherit; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th, td { text-align: left; padding: 8px; border-bottom: 1px solid #e6dfd1; }
  .muted { color: #6b6b6b; font-size: 14px; }
  .error { color: #a12b2b; }
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <style dangerouslySetInnerHTML={{ __html: styles }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
```


## `src/app/login/page.tsx`

```tsx
import { login } from "@/actions/auth";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main style={{ maxWidth: 380 }}>
      <h1>Sign in</h1>
      {error && <p className="error">Email or password is incorrect.</p>}
      <form action={login} className="card" style={{ display: "grid", gap: 12 }}>
        <label>
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Password
          <input name="password" type="password" required autoComplete="current-password" />
        </label>
        <button type="submit">Sign in</button>
      </form>
    </main>
  );
}
```


## `src/app/page.tsx`

```tsx
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatKES, mapsLink } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [projects, lands, rentals] = await Promise.all([
    prisma.project.findMany({ where: { published: true }, orderBy: { createdAt: "desc" } }),
    prisma.land.findMany({ where: { published: true }, orderBy: { createdAt: "desc" } }),
    prisma.rental.findMany({ where: { published: true }, orderBy: { createdAt: "desc" } }),
  ]);

  return (
    <>
      <header>
        <strong>Property Platform</strong>
        <nav>
          <Link href="/login">Agent login</Link>
        </nav>
      </header>
      <main>
        <h1>Developments</h1>
        <div className="grid">
          {projects.map((p) => (
            <div className="card" key={p.id}>
              {p.imageUrl && <img src={p.imageUrl} alt={p.title} style={{ width: "100%", borderRadius: 8 }} />}
              <h3><Link href={`/projects/${p.slug}`}>{p.title}</Link></h3>
              <p className="muted">{p.location}</p>
              <p>From {formatKES(p.priceFromKes)}</p>
              <a href={mapsLink(p.lat, p.lng, p.location)} target="_blank" rel="noopener noreferrer">View location</a>
            </div>
          ))}
          {projects.length === 0 && <p className="muted">No published developments yet.</p>}
        </div>

        <h1>Land</h1>
        <div className="grid">
          {lands.map((l) => (
            <div className="card" key={l.id}>
              {l.imageUrl && <img src={l.imageUrl} alt={l.title} style={{ width: "100%", borderRadius: 8 }} />}
              <h3><Link href={`/land/${l.id}`}>{l.title}</Link></h3>
              <p className="muted">{l.location} · {l.sizeAcres} acres</p>
              <p>{formatKES(l.priceKes)}</p>
              <a href={mapsLink(l.lat, l.lng, l.location)} target="_blank" rel="noopener noreferrer">View location</a>
            </div>
          ))}
          {lands.length === 0 && <p className="muted">No published land yet.</p>}
        </div>

        <h1>Stays</h1>
        <div className="grid">
          {rentals.map((r) => (
            <div className="card" key={r.id}>
              {r.imageUrl && <img src={r.imageUrl} alt={r.title} style={{ width: "100%", borderRadius: 8 }} />}
              <h3><Link href={`/stays/${r.id}`}>{r.title}</Link></h3>
              <p className="muted">{r.location}</p>
              <p>{formatKES(r.nightlyRateKes)} per night</p>
              <a href={mapsLink(r.lat, r.lng, r.location)} target="_blank" rel="noopener noreferrer">View location</a>
            </div>
          ))}
          {rentals.length === 0 && <p className="muted">No published stays yet.</p>}
        </div>
      </main>
    </>
  );
}
```


## `src/app/projects/[slug]/page.tsx`

```tsx
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatKES, mapsLink } from "@/lib/format";
import { EnquiryForm } from "@/components/EnquiryForm";

export const dynamic = "force-dynamic";

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sent?: string }>;
}) {
  const { slug } = await params;
  const { sent } = await searchParams;

  const project = await prisma.project.findFirst({
    where: { slug, published: true },
    include: { units: { where: { status: "AVAILABLE" }, orderBy: { code: "asc" } } },
  });
  if (!project) notFound();

  return (
    <>
      <header>
        <Link href="/" style={{ color: "#f5efe3" }}>← All listings</Link>
      </header>
      <main>
        <h1>{project.title}</h1>
        <p className="muted">{project.location}</p>
        {project.imageUrl && <img src={project.imageUrl} alt={project.title} style={{ width: "100%", borderRadius: 10 }} />}
        <p>{project.description}</p>
        <p><a href={mapsLink(project.lat, project.lng, project.location)} target="_blank" rel="noopener noreferrer">View location</a></p>

        <h2>Available units</h2>
        <div className="card">
          <table>
            <thead>
              <tr><th>Unit</th><th>Bedrooms</th><th>Price</th></tr>
            </thead>
            <tbody>
              {project.units.map((u) => (
                <tr key={u.id}>
                  <td>{u.code}</td>
                  <td>{u.bedrooms}</td>
                  <td>{formatKES(u.priceKes)}</td>
                </tr>
              ))}
              {project.units.length === 0 && (
                <tr><td colSpan={3} className="muted">No units currently available. Send an enquiry to ask about upcoming phases.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <EnquiryForm
          targetType="PROJECT"
          targetId={project.id}
          returnTo={`/projects/${project.slug}`}
          sent={sent === "1"}
        />
      </main>
    </>
  );
}
```


## `src/app/stays/[id]/page.tsx`

```tsx
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatKES, mapsLink } from "@/lib/format";
import { EnquiryForm } from "@/components/EnquiryForm";

export const dynamic = "force-dynamic";

export default async function StayPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sent?: string }>;
}) {
  const { id } = await params;
  const { sent } = await searchParams;

  const stay = await prisma.rental.findFirst({ where: { id, published: true } });
  if (!stay) notFound();

  return (
    <>
      <header>
        <Link href="/" style={{ color: "#f5efe3" }}>← All listings</Link>
      </header>
      <main>
        <h1>{stay.title}</h1>
        <p className="muted">{stay.location}</p>
        {stay.imageUrl && <img src={stay.imageUrl} alt={stay.title} style={{ width: "100%", borderRadius: 10 }} />}
        <p><strong>{formatKES(stay.nightlyRateKes)}</strong> per night</p>
        <p>{stay.description}</p>
        <p><a href={mapsLink(stay.lat, stay.lng, stay.location)} target="_blank" rel="noopener noreferrer">View location</a></p>

        <EnquiryForm targetType="STAY" targetId={stay.id} returnTo={`/stays/${stay.id}`} sent={sent === "1"} />
      </main>
    </>
  );
}
```


## `src/components/EnquiryForm.tsx`

```tsx
import { submitEnquiry } from "@/actions/enquiries";

export function EnquiryForm({
  targetType,
  targetId,
  returnTo,
  sent,
}: {
  targetType: "PROJECT" | "LAND" | "STAY";
  targetId: string;
  returnTo: string;
  sent: boolean;
}) {
  if (sent) {
    return (
      <div className="card">
        <p>Thank you. An agent will contact you shortly.</p>
      </div>
    );
  }

  return (
    <form action={submitEnquiry} className="card" style={{ display: "grid", gap: 12 }}>
      <h2 style={{ margin: 0 }}>Enquire about this listing</h2>
      <input type="hidden" name="targetType" value={targetType} />
      <input type="hidden" name="targetId" value={targetId} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <label>
        Name
        <input name="name" required />
      </label>
      <label>
        Phone
        <input name="phone" required />
      </label>
      <label>
        Email (optional)
        <input name="email" type="email" />
      </label>
      <label>
        Message
        <textarea name="message" required />
      </label>
      <button type="submit">Send enquiry</button>
    </form>
  );
}
```


## `src/components/EnquiryStatusForm.tsx`

```tsx
import { updateEnquiryStatus } from "@/actions/enquiries";

export function EnquiryStatusForm({
  id,
  status,
}: {
  id: string;
  status: "NEW" | "CONTACTED" | "CLOSED";
}) {
  return (
    <form action={updateEnquiryStatus} style={{ display: "flex", gap: 8 }}>
      <input type="hidden" name="id" value={id} />
      <select name="status" defaultValue={status}>
        <option value="NEW">New</option>
        <option value="CONTACTED">Contacted</option>
        <option value="CLOSED">Closed</option>
      </select>
      <button type="submit">Save</button>
    </form>
  );
}
```


## `src/components/ListingForm.tsx`

```tsx
import { createListing } from "@/actions/listings";

type AgentOption = { id: string; name: string; kind: "INTERNAL" | "FREELANCE" };

/** Used by admins (with an agent picker) and by agents (no picker, drafts only). */
export function ListingForm({
  agents,
  isAdmin,
}: {
  agents: AgentOption[] | null;
  isAdmin: boolean;
}) {
  return (
    <form action={createListing} className="form-grid">
      <label>
        Type
        <select name="type" defaultValue="PROJECT">
          <option value="PROJECT">Development (sell units)</option>
          <option value="LAND">Land plot</option>
          <option value="STAY">Stay (short-let)</option>
        </select>
      </label>
      <label>
        Title
        <input name="title" required />
      </label>
      <label>
        Location
        <input name="location" required />
      </label>
      <label>
        Latitude (optional)
        <input name="lat" type="number" step="any" />
      </label>
      <label>
        Longitude (optional)
        <input name="lng" type="number" step="any" />
      </label>
      <label>
        Photo web address (optional)
        <input name="imageUrl" type="url" placeholder="https://..." />
      </label>
      <label>
        Development: price from (KES)
        <input name="priceFromKes" type="number" min={0} />
      </label>
      <label>
        Land: size (acres)
        <input name="sizeAcres" type="number" step="any" min={0} />
      </label>
      <label>
        Land: price (KES)
        <input name="priceKes" type="number" min={0} />
      </label>
      <label>
        Stay: nightly rate (KES)
        <input name="nightlyRateKes" type="number" min={0} />
      </label>
      {isAdmin && agents && (
        <label>
          Assigned agent
          <select name="agentId" defaultValue="">
            <option value="">Unassigned</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.kind === "FREELANCE" ? "freelance" : "company"})
              </option>
            ))}
          </select>
        </label>
      )}
      <label style={{ gridColumn: "1 / -1" }}>
        Description
        <textarea name="description" required />
      </label>
      {isAdmin && (
        <label>
          <span>
            <input type="checkbox" name="published" /> Publish on site now
          </span>
        </label>
      )}
      <div style={{ alignSelf: "end" }}>
        <button type="submit">Save listing</button>
      </div>
    </form>
  );
}
```


## `src/components/PublishToggle.tsx`

```tsx
import { togglePublished } from "@/actions/listings";

export function PublishToggle({
  type,
  id,
  published,
}: {
  type: "PROJECT" | "LAND" | "STAY";
  id: string;
  published: boolean;
}) {
  return (
    <form action={togglePublished} style={{ display: "inline" }}>
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="published" value={String(!published)} />
      <button type="submit">{published ? "Unpublish" : "Publish"}</button>
    </form>
  );
}
```


## `src/lib/access.ts`

```typescript
import { requireUser } from "./guards";
import { prisma } from "./prisma";

export type Access = {
  userId: string;
  isAdmin: boolean;
  /** The agent profile id for agent accounts. Null for admins. */
  agentId: string | null;
};

/**
 * Returns who is acting. Use this in server actions shared by admins and agents.
 * Agents are limited to their own records; admins can act on any record.
 */
export async function getAccess(): Promise<Access> {
  const user = await requireUser();

  if (user.role === "ADMIN") {
    return { userId: user.id, isAdmin: true, agentId: null };
  }

  const agent = await prisma.agent.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });
  if (!agent) {
    throw new Error("This account is not linked to an agent profile.");
  }
  return { userId: user.id, isAdmin: false, agentId: agent.id };
}
```


## `src/lib/auth.ts`

```typescript
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "./prisma";

const LoginInput = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(raw) {
        const parsed = LoginInput.safeParse(raw);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email.toLowerCase() },
        });
        if (!user || !user.active) return null;

        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        return { id: user.id, email: user.email, name: user.name, role: user.role };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.sub ?? "";
      session.user.role = token.role ?? "AGENT";
      return session;
    },
  },
});
```


## `src/lib/format.ts`

```typescript
/** Formats an amount in Kenya shillings, e.g. 4500000 -> "KES 4,500,000". */
export function formatKES(amount: number | null | undefined): string {
  if (amount == null) return "Price on request";
  return `KES ${amount.toLocaleString("en-KE")}`;
}

/** Google Maps link that opens the exact pin when coordinates exist, otherwise a search by name. */
export function mapsLink(lat: number | null, lng: number | null, fallbackQuery: string): string {
  if (lat != null && lng != null) {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fallbackQuery)}`;
}
```


## `src/lib/guards.ts`

```typescript
import { redirect } from "next/navigation";
import { auth } from "./auth";

/** Returns the signed-in user, or sends them to the login page. */
export async function requireUser() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  return session.user;
}

/**
 * Allows only the given role. Anyone else is sent to their own area.
 * Use this at the top of every admin or agent page and server action.
 */
export async function requireRole(role: "ADMIN" | "AGENT") {
  const user = await requireUser();
  if (user.role !== role) {
    redirect(user.role === "ADMIN" ? "/admin" : "/dashboard");
  }
  return user;
}
```


## `src/lib/prisma.ts`

```typescript
import { PrismaClient } from "@prisma/client";

// Reuse one client in development so hot reloads don't open many connections.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
```


## `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```


## `types/next-auth.d.ts`

```typescript
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    role?: "ADMIN" | "AGENT";
  }
  interface Session {
    user: {
      id: string;
      role: "ADMIN" | "AGENT";
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: "ADMIN" | "AGENT";
  }
}
```
