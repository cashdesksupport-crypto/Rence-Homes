# Rence Homes Limited — Remaining Client Form Components & Admin Audit Page

Drop each block below into its corresponding file path inside your Next.js 15 project.

---

## 1. `src/components/ListingForm.tsx`

```tsx
"use client";

import { useActionState, useState } from "react";
import { createListing } from "@/actions/listings";
import type { ActionState } from "@/actions/auth";

export type AgentOption = {
  id: string;
  name: string;
  kind: "INTERNAL" | "FREELANCE";
};

export function ListingForm({
  agents,
  isAdmin,
}: {
  agents: AgentOption[] | null;
  isAdmin: boolean;
}) {
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(
    createListing,
    {},
  );
  const [listingType, setListingType] = useState<"PROJECT" | "LAND" | "STAY">("PROJECT");

  return (
    <form action={formAction} className="form-grid" noValidate>
      {state.error && (
        <p className="error" role="alert" style={{ gridColumn: "1 / -1" }}>
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="success" role="status" style={{ gridColumn: "1 / -1" }}>
          {state.success}
        </p>
      )}

      <label htmlFor="listing-type">
        Listing type
        <select
          id="listing-type"
          name="type"
          value={listingType}
          onChange={(e) => setListingType(e.target.value as "PROJECT" | "LAND" | "STAY")}
        >
          <option value="PROJECT">Development (sell units)</option>
          <option value="LAND">Land plot</option>
          <option value="STAY">Stay (short-let)</option>
        </select>
      </label>

      <label htmlFor="listing-title">
        Title
        <input
          id="listing-title"
          name="title"
          type="text"
          placeholder="e.g. Kiserian Ridge Phase 1"
          required
        />
      </label>

      <label htmlFor="listing-location">
        Location
        <input
          id="listing-location"
          name="location"
          type="text"
          placeholder="e.g. Kiserian, Kajiado"
          required
        />
      </label>

      <label htmlFor="listing-lat">
        Latitude (optional)
        <input
          id="listing-lat"
          name="lat"
          type="number"
          step="any"
          placeholder="-1.4000"
        />
      </label>

      <label htmlFor="listing-lng">
        Longitude (optional)
        <input
          id="listing-lng"
          name="lng"
          type="number"
          step="any"
          placeholder="36.6600"
        />
      </label>

      <label htmlFor="listing-photo">
        Photo (JPG, PNG, WebP · max 5 MB)
        <input
          id="listing-photo"
          name="photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
        />
      </label>

      {listingType === "PROJECT" && (
        <label htmlFor="listing-price-from">
          Development: price from (KES)
          <input
            id="listing-price-from"
            name="priceFromKes"
            type="number"
            min={0}
            step={1}
            placeholder="4500000"
          />
        </label>
      )}

      {listingType === "LAND" && (
        <>
          <label htmlFor="listing-size-acres">
            Land: size (acres)
            <input
              id="listing-size-acres"
              name="sizeAcres"
              type="number"
              step="any"
              min={0.01}
              placeholder="0.125"
              required
            />
          </label>
          <label htmlFor="listing-land-price">
            Land: price (KES)
            <input
              id="listing-land-price"
              name="priceKes"
              type="number"
              min={0}
              step={1}
              placeholder="2500000"
              required
            />
          </label>
        </>
      )}

      {listingType === "STAY" && (
        <label htmlFor="listing-nightly-rate">
          Stay: nightly rate (KES)
          <input
            id="listing-nightly-rate"
            name="nightlyRateKes"
            type="number"
            min={0}
            step={1}
            placeholder="8000"
            required
          />
        </label>
      )}

      {isAdmin && agents && (
        <label htmlFor="listing-agent">
          Assigned agent
          <select id="listing-agent" name="agentId" defaultValue="">
            <option value="">Unassigned</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.kind === "FREELANCE" ? "freelance" : "company"})
              </option>
            ))}
          </select>
        </label>
      )}

      <label htmlFor="listing-description" style={{ gridColumn: "1 / -1" }}>
        Description
        <textarea
          id="listing-description"
          name="description"
          placeholder="Include key features, access details, title or stay terms..."
          required
        />
      </label>

      {isAdmin && (
        <label htmlFor="listing-published" style={{ gridColumn: "1 / -1" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <input
              id="listing-published"
              type="checkbox"
              name="published"
              style={{ width: "auto" }}
            />
            Publish on site now
          </span>
        </label>
      )}

      <div style={{ alignSelf: "end" }}>
        <button type="submit" disabled={isPending}>
          {isPending ? "Saving..." : "Save listing"}
        </button>
      </div>
    </form>
  );
}
```

---

## 2. `src/components/EnquiryForm.tsx`

```tsx
"use client";

import { useActionState } from "react";
import { submitEnquiry } from "@/actions/enquiries";
import type { ActionState } from "@/actions/auth";

export function EnquiryForm({
  targetType,
  targetId,
  heading = "Enquire about this listing",
}: {
  targetType: "PROJECT" | "LAND" | "STAY" | "CAR";
  targetId: string;
  heading?: string;
}) {
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(
    submitEnquiry,
    {},
  );

  if (state.success) {
    return (
      <div className="card" role="status">
        <p className="success" style={{ margin: 0 }}>
          {state.success}
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="card" style={{ display: "grid", gap: 12 }} noValidate>
      <h2 style={{ margin: 0 }}>{heading}</h2>

      {state.error && (
        <p className="error" role="alert" style={{ margin: 0 }}>
          {state.error}
        </p>
      )}

      <input type="hidden" name="targetType" value={targetType} />
      <input type="hidden" name="targetId" value={targetId} />

      <label htmlFor={`enquiry-name-${targetId}`}>
        Your name
        <input
          id={`enquiry-name-${targetId}`}
          name="name"
          type="text"
          autoComplete="name"
          required
        />
      </label>

      <label htmlFor={`enquiry-phone-${targetId}`}>
        Phone (+254)
        <input
          id={`enquiry-phone-${targetId}`}
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="+254 700 288825"
          required
        />
      </label>

      <label htmlFor={`enquiry-email-${targetId}`}>
        Email (optional)
        <input
          id={`enquiry-email-${targetId}`}
          name="email"
          type="email"
          autoComplete="email"
        />
      </label>

      <label htmlFor={`enquiry-message-${targetId}`}>
        Message
        <textarea
          id={`enquiry-message-${targetId}`}
          name="message"
          placeholder="Share preferred visit dates, payment plan questions, or trip dates..."
          required
        />
      </label>

      <button type="submit" className="btn-green" disabled={isPending}>
        {isPending ? "Sending..." : "Send enquiry"}
      </button>
    </form>
  );
}
```

---

## 3. `src/components/LoginForm.tsx`

```tsx
"use client";

import { useActionState } from "react";
import Link from "next/link";
import { login, type ActionState } from "@/actions/auth";

async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await login(formData);
    return {};
  } catch (err) {
    // Next.js redirect() throws a special error that must re-throw to navigate.
    if (
      err &&
      typeof err === "object" &&
      "digest" in err &&
      String((err as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT")
    ) {
      throw err;
    }
    return { error: err instanceof Error ? err.message : "Unable to sign in right now." };
  }
}

export function LoginForm({ initialError }: { initialError?: string }) {
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(
    loginAction,
    {},
  );

  const errorMessage =
    state.error ??
    (initialError === "rate_limited"
      ? "Too many failed sign-in attempts. Please wait 15 minutes and try again."
      : initialError
        ? "Email or password is incorrect, or this account is disabled."
        : undefined);

  return (
    <form action={formAction} className="card" style={{ display: "grid", gap: 12 }} noValidate>
      {errorMessage && (
        <p className="error" role="alert" style={{ margin: 0 }}>
          {errorMessage}
        </p>
      )}

      <label htmlFor="login-email">
        Email
        <input
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          required
        />
      </label>

      <label htmlFor="login-password">
        Password
        <input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>

      <button type="submit" disabled={isPending}>
        {isPending ? "Signing in..." : "Sign in"}
      </button>

      <p style={{ margin: 0, fontSize: 13 }}>
        <Link href="/forgot-password">Forgot password?</Link>
      </p>
    </form>
  );
}
```

---

## 4. `src/components/ForgotPasswordForm.tsx`

```tsx
"use client";

import { useActionState } from "react";
import { requestPasswordReset, resetPassword, type ActionState } from "@/actions/auth";

export function ForgotPasswordForm() {
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(
    requestPasswordReset,
    {},
  );

  return (
    <form action={formAction} className="card" style={{ display: "grid", gap: 12 }} noValidate>
      {state.error && (
        <p className="error" role="alert" style={{ margin: 0 }}>
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="success" role="status" style={{ margin: 0 }}>
          {state.success}
        </p>
      )}

      <label htmlFor="forgot-email">
        Account email
        <input
          id="forgot-email"
          name="email"
          type="email"
          autoComplete="email"
          required
        />
      </label>

      <button type="submit" disabled={isPending}>
        {isPending ? "Sending link..." : "Send reset link"}
      </button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(
    resetPassword,
    {},
  );

  return (
    <form action={formAction} className="card" style={{ display: "grid", gap: 12 }} noValidate>
      {state.error && (
        <p className="error" role="alert" style={{ margin: 0 }}>
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="success" role="status" style={{ margin: 0 }}>
          {state.success}
        </p>
      )}

      <input type="hidden" name="token" value={token} />

      <label htmlFor="reset-new-password">
        New password (minimum 8 characters)
        <input
          id="reset-new-password"
          name="password"
          type="password"
          minLength={8}
          autoComplete="new-password"
          required
        />
      </label>

      <button type="submit" disabled={isPending}>
        {isPending ? "Updating..." : "Set new password"}
      </button>
    </form>
  );
}
```

---

## 5. `src/app/admin/audit/page.tsx`

```tsx
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/guards";

export const dynamic = "force-dynamic";

export default async function AuditLogPage() {
  await requireRole("ADMIN");

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <>
      <h1>Audit log</h1>
      <p className="muted">
        Latest 200 recorded actions across listings, units, bookings, vehicles, and agent accounts.
      </p>

      <section className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date &amp; time</th>
              <th>Actor</th>
              <th>Action</th>
              <th>Entity</th>
              <th>Summary</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id}>
                <td>{log.createdAt.toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })}</td>
                <td>{log.actorEmail}</td>
                <td>{log.action}</td>
                <td>{log.entityType}</td>
                <td>{log.summary}</td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">
                  No audit entries recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </>
  );
}
```