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

      