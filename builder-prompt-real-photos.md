# Builder Prompt: Replace Placeholder Photos with Real Rence Homes Photos

**For:** the developer or AI builder working on the Rence Homes website (Next.js, PostgreSQL, Prisma, NextAuth), as described in the platform plan, listings spec (v3), land and sales spec (v4), and brand guide (v5).
**Date:** 6 December 2026

---

## Prompt (copy and paste)

You are working on the Rence Homes Limited website. The site currently shows placeholder boxes where photos should be. Your task is to build the photo pipeline and load **real photos of Rence Homes properties** into the site.

### 1. Goal

Replace every placeholder photo on the public site and admin console with real photos of Rence Homes properties: land plots, houses for sale, development units, short-stay houses, and cars for hire. Photos must be of properties the company owns, sells, or has written permission to show.

### 2. Where the photos come from (in this order)

1. **Owner originals.** The owner will share a folder with original files, one sub-folder per reference code (for example `RHP-0014/`, `RHH-0003/`, `RHC-0001/`). Use these first. Original files are better than WhatsApp copies because WhatsApp compresses images.
2. **Owner's WhatsApp Business catalog.** The owner can save the original images from the catalog. Do not scrape or automate WhatsApp.
3. **Photos taken on site** using the shot list in Section 5. Ask the owner or the responsible agent to take them.

**Do not:**
- Scrape photos from other agencies', developers', or individuals' listings, Facebook pages, Jiji, property portals, or Airbnb pages.
- Use stock photos, or photos of houses that are not Rence Homes properties, and present them as Rence properties.
- Use the image search tool to find photos of properties for sale.
- Publish photos of people without consent, children, number plates, neighbours' homes, or private interiors not owned by the company.

If a photo's source is unclear, do not publish it. Log it and ask the owner.

### 3. Photo log (required for every photo)

Keep a log table in the database (or a CSV exported from it) with:

| Field | Rule |
|---|---|
| Reference code | Must match an existing listing (RHP, RHH, RHU, RHS, RHC) |
| File key | Object storage key for the original (private) and each derived size |
| Shot type | Front, rear, aerial, entrance, pegs, interior, floor plan, and so on (Section 5) |
| Order | Integer. Cover is order 1 unless set otherwise. |
| Is cover | Exactly one per listing |
| Alt text | Required. Describes the shot for screen readers. |
| Taken at | Date from the file or entered by the uploader |
| Source | Owner, catalog, site visit, or other (with a note) |
| Consent confirmed | Yes or no, with name and date. Required when people or private property are visible. |
| Uploaded by | User ID |
| Uploaded at | Timestamp (Africa/Nairobi display, UTC storage) |

### 4. Processing rules

- **Accept:** JPEG, PNG, HEIC (convert on upload), and WebP. Reject other types with a clear message.
- **Minimum size:** longest side 1600 px. Reject smaller files with a message that says so.
- **Derived sizes:** create three WebP versions (AVIF optional later): thumbnail (400 px), card (800 px), large (1600 px). Keep the original private.
- **Aspect ratio:** crop to 4:3 for land and cars, 3:2 for houses, units and stays. Show the full image on the listing page; crop only in cards. Let the owner choose the crop point if needed.
- **EXIF:** strip GPS and device data from all public copies. Keep the original private with EXIF intact for internal records.
- **Orientation:** apply EXIF rotation so photos display upright.
- **File names:** store as `{reference}/{order}-{shot-type}.webp`. Never publish the original file name.
- **Serving:** public sizes from object storage through a CDN. Originals served only through short-lived signed URLs to admin users.
- **Performance:** use `srcset` and `sizes`. Lazy-load everything except the cover image of the first listing on a page. Give the cover image priority loading. Keep each listing page under 1.5 MB of images on first load (target; measure).

### 5. Shot lists

**Land plot (minimum 3, recommended 6):**
1. Aerial or drone view (cover, if available)
2. Entrance and access road
3. Beacons or pegs (if pegged)
4. Surroundings (two angles)
5. Nearby landmark

**House for sale (minimum 5):**
1. Exterior, front (cover)
2. Exterior, rear or side
3. Living room
4. Kitchen
5. Main bedroom
6. Bathroom
7. Floor plan (as its own image, not cropped)

**Development unit (minimum 3):** exterior of the block, unit entrance, living room, kitchen, construction progress photos (dated, newest first, for off-plan units).

**Short-stay house (minimum 5):** exterior, living room, kitchen, bedroom, bathroom, garden or outdoor space if any.

**Car for hire (minimum 5):** front, rear, both sides, interior, dashboard, boot. Engine bay optional.

### 6. Upload and import

- **Admin and agents:** drag-and-drop bulk upload per listing. Show a thumbnail and an alt-text field for each photo. Allow reordering and choosing the cover.
- **Bulk import:** accept a ZIP of photos named by reference code, for example `RHC-0001_01-front.jpg`. Match to listings in the import preview. Report unmatched files and do not upload them. Import is all-or-nothing (see listings spec, Section 7).
- **Permissions:** admins can upload and delete. Agents can upload and reorder photos for their own listings only, and cannot delete originals.
- **Deletion:** deleting a photo removes the public sizes at once. The original is kept for 90 days, then removed, unless the owner asks for earlier deletion.

### 7. Publishing rules

- A listing cannot move to "ready for review" until it meets the minimum photo count for its type (Section 5).
- A listing cannot be published without a cover photo and alt text on every photo.
- A listing with no photos shows a "Photos coming soon" card in the same photo area, not an empty grey box. Use the brand colours from `brand/rence-brand.css`.
- The map pin on land and house listings is separate from photos. Do not place the map pin on a photo.

### 8. Replace the placeholders

- In `land-and-house-prototype-v5.html`, `car-listing-prototype-v5.html`, and the live site, replace each `.photo` gradient block with a real `<img>` from the photo pipeline. Keep the same grid layout.
- Keep the existing layout and the first-photo-as-cover structure.
- Use the alt text from the photo log. If it is missing, the page must not publish.

### 9. Acceptance tests

1. Uploading a 900 px photo is rejected with a clear message.
2. A JPEG with GPS data produces a public WebP with no GPS data.
3. A ZIP with an unmatched file reports it and uploads nothing for that file.
4. A land listing with two photos cannot be submitted for review.
5. An agent cannot delete a photo from a listing they do not own.
6. A listing with no photos shows "Photos coming soon", not an empty box.
7. Each page loads the cover image with priority; other images lazy-load (check in the browser network panel).
8. A photo marked "consent not confirmed" with people visible cannot be published.
9. The public site never shows an original file URL.
10. Reordering photos changes the order on the public listing immediately.

### 10. Output from this work

- List of files changed and the migrations added.
- Photo log for the sample listings (no real personal data in test data).
- A table of listings still missing photos, by reference code and shot type. Send this to the owner.
- Screenshots of one land page, one house page, one car page, and one "Photos coming soon" card.

---

## Owner checklist: photos to collect

Share a folder per reference code. Use original files where possible (not WhatsApp copies).

| Reference | Type | Photos needed | Status |
|---|---|---|---|
| RHP-____ | Land | Aerial, entrance, pegs, surroundings (2), landmark | To collect |
| RHH-____ | House for sale | Exterior, living room, kitchen, bedroom, bathroom, floor plan | To collect |
| RHU-____ | Unit | Block exterior, unit entrance, living room, kitchen, progress photos | To collect |
| RHS-____ | Stay | Exterior, living room, kitchen, bedroom, bathroom | To collect |
| RHC-____ | Car | Front, rear, both sides, interior, dashboard, boot | To collect |

**Tips for taking photos on site:**
- Shoot in daylight, mid-morning or mid-afternoon, to avoid harsh shadows.
- For land, stand at the entrance and shoot toward the plot, then from each corner if you can.
- Keep the phone level. Use landscape.
- Show the beacons or pegs clearly where they are placed.
- Do not include people, number plates, or neighbours' property unless you have their consent.
- Send originals, not WhatsApp copies.

---

## Notes for the owner

- The photos on the WhatsApp catalog are a good start, but originals are better quality for the website.
- Every photo needs to be of a property you own, sell, or have permission to show. Tell the builder if you are unsure about any photo.
- The builder will send you a list of missing photos by reference code. Please collect those first.
