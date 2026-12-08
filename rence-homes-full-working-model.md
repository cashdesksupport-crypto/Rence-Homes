# Rence Homes Limited — Full Working Model & Build Specification  
### “Real Estate Redefined.”

Version 1.0 — Compiled from all prior decisions, brand direction, UX direction, business rules, and working-model requirements.

---

## 1. Executive summary

Rence Homes Limited needs one professional system to manage its land sales, commercial property management, consultancy, and—when activated—short-stay and car-hire services.

The immediate working model is **land-first**: a public website for buyers and a secure staff dashboard where the Admin, staff, and agents can add and manage real content. Agents can create listings, clients, enquiries, and reservations. The Admin approves public listings, manages the team, sees all activity, and controls pricing and company settings.

The system solves the core problem: **scattered business information**. Instead of relying on WhatsApp messages, notebooks, spreadsheets, and separate records, Rence Homes gets one place to manage clients, properties, enquiries, bookings, payments, locations, staff, and reports.

### Launch principle

The first public launch focuses on **land sales**, because that is the confirmed active business line. Houses, short stays, and car hire remain part of the system design but are hidden from the public site until real inventory, photos, prices, and operating rules are provided.

### Core outcome

One login, one dashboard, one source of truth:

- Admin sees everything.
- Agents see only their own work.
- Staff can manage assigned work.
- Every listing has photos and an exact location.
- Enquiries reach the right person.
- Payments and reservations are recorded.
- Reports update automatically.
- WhatsApp remains simple and direct, with no API dependency.

---

## 2. Business context

### 2.1 Company details

| Item | Value |
|---|---|
| Company name | Rence Homes Limited |
| Tagline | Real Estate Redefined. |
| Registered | 3 November 2022 |
| Address | Philadelphia House, 4th Floor, Nairobi |
| Phone | 0700 288825 / +254 700 288825 |
| Public email | rencehomeslimited@gmail.com |
| Social/listings email | rencehomesltd@gmail.com |
| WhatsApp | Official website number: 0700 288825 / +254 700 288825 |
| Currency | KES |
| Domain | None yet; current site is on Google Sites |
| Maps | Google Maps |

### 2.2 Active business lines

At launch, the public website should present:

1. Land sales.
2. Commercial property management.
3. Property consultancy.

### 2.3 Future business lines

The platform should be built to support, but not publicly launch until confirmed:

- Houses for sale or rent.
- Furnished and unfurnished short stays.
- Car hire.

These modules remain in the database and dashboard, but their public menu items should be hidden until real listings are supplied.

### 2.4 Known projects

| Project | Known details |
|---|---|
| Oltepesi, Tinga Town | 50/100 plots; water, power, and title deeds; price to be confirmed |
| Kitengela Phase 3 | KES 350,000; KES 300,000 cash; or KES 65,000 deposit plus six monthly instalments; freehold title and beacons |
| Kiserian | KES 150,000; 50/100; title, water, and power; 23 km off Magadi Road |

---

## 3. Problem statement

Rence Homes needs to manage several types of business information:

- Land projects and plots.
- Client enquiries.
- Viewings and follow-ups.
- Reservations and payment plans.
- Staff and agent activity.
- Photos and exact locations.
- Company contact details.
- Reports on performance and income.

Without a shared system, information is fragmented. Agents may not know who owns a client. Admin may not know when a price changes. A potential buyer may not receive a clear location link. Staff may duplicate work or lose follow-ups.

The working model solves this by making the dashboard the single place where business happens.

---

## 4. Working-model principle

This is not a static presentation. It is a **working model**:

- Admin logs in and creates agents.
- Agents log in and add real listings.
- Agents upload photos.
- Agents add Google Maps pins.
- Agents add or edit prices.
- Admin sees every change and receives notifications.
- Admin approves listings before they become public.
- Public visitors can browse listings and send enquiries.
- Enquiries appear in the correct agent’s dashboard.
- Agents convert enquiries into clients and reservations.
- Agents record deposits and payments.
- Reports update automatically.

The model should demonstrate the full journey from **new listing → public enquiry → client → reservation → payment → report**.

---

## 5. Users and roles

### 5.1 Admin

The Admin is the business owner or principal controller.

The Admin can:

- Log in using the official company phone number.
- Change their own password.
- Create agents and staff.
- Create initial passwords for staff.
- Reset passwords.
- Disable or enable accounts.
- See every listing, client, enquiry, booking, payment, and report.
- Approve, publish, edit, or return agent listings.
- Add, edit, or archive any listing.
- Upload photos.
- Add or edit map pins.
- Add or edit prices.
- See who created or changed a listing.
- See price-change history.
- Receive notifications.
- Manage company settings.
- Download backups.
- Reset the presentation model.

### 5.2 Staff / Manager

Staff or managers can:

- Add and manage listings.
- Upload photos.
- Add or edit map pins.
- Add or edit prices.
- Manage clients, enquiries, bookings, and payments.
- View reports.
- Receive notifications.

Whether a manager can see all clients should be configurable by Admin.

### 5.3 Agent

Agents can:

- Add their own listings.
- Upload photos.
- Add map pins.
- Add or edit prices.
- Save listings as Draft or Pending approval.
- Add their own clients.
- Add and manage their own enquiries.
- Create their own reservations.
- Record payments against their own reservations.
- View their own reports.
- Receive notifications.

Agents **cannot** see other agents’ clients, enquiries, bookings, or payments.

### 5.4 Accountant

The accountant can:

- View and manage payments.
- View invoices and receipts.
- View financial reports.
- Export payment data.

### 5.5 Viewer

The viewer can:

- View approved records only.
- Not create, edit, or delete records.

---

## 6. Access rules

### 6.1 Client privacy

This is a hard rule:

- Agents cannot see other agents’ clients.
- Agents can see only clients assigned directly to them.
- Agents can see only their own enquiries, bookings, and payments.
- Admin can see all clients and all activity.
- Staff visibility can be configured by Admin.
- Freelance agents see only records assigned directly to them.

This must be enforced in the database and server-side queries, not merely by hiding buttons in the interface.

### 6.2 Listing approval

Agents can create listings, but public publishing requires Admin approval.

Workflow:

1. Agent adds a listing.
2. Listing is saved as Draft or Pending approval.
3. Admin receives a notification.
4. Admin reviews photos, price, description, and location.
5. Admin publishes the listing or returns it to Draft.
6. Published listing appears on the public website.

### 6.3 Price changes

Admin, staff, and agents can add or edit prices.

However:

- Admin sees every price change.
- Admin receives a notification when an agent changes a price.
- The system records the old price, new price, user, and time.
- Admin can reverse or correct a price if needed.

### 6.4 Notifications

Admin receives notifications when:

- An agent adds a listing.
- An agent edits a listing.
- An agent changes a price.
- An agent uploads photos.
- An agent adds a client.
- An agent adds an enquiry.
- An agent creates a reservation.
- An agent records a payment.
- A listing is missing a photo or location pin.
- A listing is pending approval.

Agents receive notifications when:

- Admin publishes, edits, or returns their listing.
- A new enquiry is assigned to them.
- A booking is created or changed.
- A payment is recorded.
- Admin sends them a task or message.

Notifications appear in the dashboard bell icon. Email notifications are optional.

---

## 7. Brand system

### 7.1 Brand identity

- Company: Rence Homes Limited.
- Tagline: Real Estate Redefined.
- Primary mark: circular Rence Homes emblem.
- Wordmark: RENCE HOMES.
- Brand feeling: trusted, professional, premium, clear, Kenyan, modern.

### 7.2 Logo usage

| Surface | Treatment |
|---|---|
| Public header | Circular emblem 38–42px + wordmark |
| Public footer | 40px badge + company name + tagline |
| Dashboard sidebar | 32–36px emblem + wordmark |
| Login page | Centred emblem 64px + wordmark |
| Favicon | Circular emblem only |
| WhatsApp share image | Emblem top-left, property photo dominant, price and location bottom |

Rules:

- Keep clear space around the logo.
- Do not stretch, rotate, recolour, or add shadows.
- Use the light/white logo variant on dark backgrounds.
- Use the navy variant on light backgrounds.
- Minimum digital size: 24px.
- Minimum print size: 12mm.

### 7.3 Colour palette

| Token | Hex | Use |
|---|---|---|
| Brand navy | #054A81 | Primary navigation, headings, primary buttons |
| Navy accent | #1F4E8C | Hover states, secondary accents |
| Brand green | #148436 | Availability, WhatsApp actions, success |
| Deep green | #2E7642 | Hover/pressed states |
| Green accent | #2E8B3E | Tags and highlights |
| Amber | #E0A526 | Reserved, pending, attention |
| Slate | #8A8F98 | Sold, closed, archived |
| Mist surface | #F4F4F2 | Page background |
| White | #FFFFFF | Cards, tables, modals |
| Border | #E3E6EA | Card borders and dividers |
| Ink | #1E2530 | Primary text |
| Muted ink | #5B6470 | Secondary text |
| Danger red | #B3261E | Errors and overdue alerts |

### 7.4 Typography

- Headings: Montserrat, weights 600–800.
- Body and UI: Inter, weights 400–600.
- Fallback: system sans-serif.
- Prices use tabular numerals where available.

Type scale:

| Style | Size / line height | Weight | Use |
|---|---|---|---|
| Display | 40/44px desktop, 30/34px mobile | 700–800 | Hero headlines |
| H1 | 32/38px | 700 | Page titles |
| H2 | 24/30px | 700 | Section titles |
| H3 | 18/24px | 600 | Card titles |
| Body | 15/24px | 400 | Main copy |
| Small | 13/20px | 400–500 | Metadata |
| Label | 12/16px | 600 | Form labels |
| Price | 20/26px | 700 | Listing price |

### 7.5 Brand voice

| Context | Voice |
|---|---|
| Public marketing | Confident, warm, aspirational, clear |
| Listing copy | Specific, benefit-led, honest |
| Dashboard | Direct, calm, action-oriented |
| Errors | Human, specific, non-blaming |
| WhatsApp messages | Professional, concise, helpful |

Examples:

- Good: “3-bedroom furnished apartment in Kiserian, 15 minutes from Ngong Town.”
- Avoid: “Luxury lifestyle masterpiece with unparalleled opulence.”
- Good error: “Those dates are already reserved. Please choose another range.”
- Avoid: “Error 500.”

---

## 8. UX system

### 8.1 Design principles

1. Clarity over decoration.
2. Trust through detail.
3. One system, three businesses.
4. Mobile-first field work.
5. Accessible by default.
6. Real photos, not generic stock images.
7. Exact locations, not vague directions.

### 8.2 Breakpoints

| Name | Width | Layout |
|---|---|---|
| Mobile | 360–639px | Single column, sticky actions |
| Tablet | 640–1023px | Two-column listing grids |
| Desktop | 1024–1439px | 12-column grid, sidebar dashboard |
| Wide | 1440px+ | Max content width 1280px |

### 8.3 Public-site layout

- Header: logo left, primary nav centre/right, WhatsApp button right.
- Hero: headline, subheadline, primary CTA, trust markers.
- Listing grid: 1 column mobile, 2 tablet, 3 desktop.
- Listing detail: gallery, facts, price, map, agent, enquiry.
- Footer: contact, quick links, social, legal, tagline.

### 8.4 Dashboard layout

- Left sidebar on desktop.
- Bottom tab bar or hamburger on mobile.
- Top bar: search, notifications, profile, role badge.
- Content area: max width 1280px.
- Tables horizontally scrollable at 375px.
- Forms single-column on mobile, two-column on desktop.

### 8.5 Component library

- Buttons: primary, WhatsApp, secondary, ghost, danger.
- Cards: listing cards, client cards, booking cards.
- Forms: labels above fields, helper text, inline validation.
- Tables: search, filter, sort, pagination, row actions.
- Status pills: colour + icon + text.
- Modals: create/edit forms, confirmations.
- Toasts: quick confirmations.
- Empty states: friendly message + next action.
- Loading states: skeletons.
- Error states: clear retry actions.

### 8.6 UX states

Every list and detail view must define:

| State | Pattern |
|---|---|
| Empty | Friendly message + primary action |
| Loading | Skeleton |
| Error | Clear message + retry |
| Success | Toast + updated list |
| Offline | Banner |
| Permission denied | Clear message |
| Unsaved changes | Confirmation modal |

### 8.7 Accessibility

- Minimum touch target: 44x44px.
- Colour contrast: AA minimum.
- Focus visible on all interactive elements.
- Alt text for every meaningful image.
- Form errors announced to screen readers.
- Keyboard navigation for menus, tables, modals, and date pickers.
- Avoid colour-only status.
- Respect `prefers-reduced-motion`.

---

## 9. Public website

### 9.1 Launch pages

| Page | Purpose |
|---|---|
| Home | Company introduction, featured land, services |
| Land | Land listings |
| Projects | Oltepesi, Kitengela Phase 3, Kiserian |
| Portfolio | Project showcase |
| About | Company story, CEO, values |
| Contact | Contact details and enquiry |
| Staff login | Secure staff access |
| Listing detail | Individual land plot or project |

### 9.2 Future pages

These remain in the system but are hidden until activated:

- Houses.
- Short stays.
- Car hire.
- Blog.
- Testimonials.
- Privacy policy.
- Terms and conditions.

### 9.3 Home page

1. Hero: “Matching Value With Your Needs.”
2. Subheadline: “Discover Who We Are.”
3. Service tiles: Land, Commercial property management, Consultancy.
4. Featured land listings.
5. Trust strip: verified listings, exact locations, responsive team.
6. Portfolio preview.
7. Contact and WhatsApp CTA.

### 9.4 Land listing page

Each listing should include:

- Photo gallery.
- Title.
- Status.
- Location.
- Plot size.
- Price or “Price on request.”
- Payment terms.
- Description.
- Features.
- Google Maps pin.
- “Open exact location.”
- “Copy link.”
- “Share on WhatsApp.”
- Agent contact card.
- Enquiry form.
- Similar listings.

### 9.5 Enquiry flow

1. Visitor clicks **Enquire on WhatsApp** or fills the form.
2. Form saves to the database first.
3. System opens WhatsApp with a pre-filled message.
4. Staff sees the lead in the dashboard.
5. Admin or staff assigns an agent.
6. Agent follows up.

WhatsApp message format:

```text
Hello Rence Homes, I am interested in "Kitengela Phase 3".
Listing: https://rencehomes.co.ke/land/12
My preferred dates: 12–15 Mar 2027
Name: Jane
Phone: 07XX XXX XXX
```

---

## 10. Staff dashboard

### 10.1 Main navigation

- Overview.
- Listings.
- Approvals.
- Enquiries.
- Clients.
- Reservations.
- Payments.
- Team.
- Reports.
- Notifications.
- Settings.

### 10.2 Overview

Shows:

- Today’s check-ins and pickups.
- New enquiries.
- Pending approvals.
- Missing photos or location pins.
- Overdue payments.
- Income chart.
- Agent performance.
- Recent activity.

### 10.3 Listings

Admin, staff, and agents can add listings.

Each listing includes:

- Title.
- Project or plot name.
- Description.
- Price.
- Photos.
- Location pin.
- Google Maps link.
- Status.
- Agent.
- Created and updated timestamps.

Status options:

- Draft.
- Pending approval.
- Published.
- Reserved.
- Sold.
- Archived.

### 10.4 Approvals

Admin sees all listings pending approval.

Admin can:

- Publish.
- Return to Draft.
- Edit before publishing.
- Add a note.
- Notify the agent.

### 10.5 Enquiries

Each enquiry includes:

- Name.
- Phone.
- Email.
- Message.
- Listing.
- Desired dates.
- Status.
- Assigned agent.
- Created time.

Status options:

- New.
- Contacted.
- Viewing scheduled.
- Negotiating.
- Won.
- Lost.

### 10.6 Clients

Each client includes:

- Name.
- Phone.
- Email.
- ID number, if needed.
- Notes.
- Source.
- Assigned agent.
- Enquiries.
- Bookings.
- Payments.
- Documents.

### 10.7 Reservations

Each reservation includes:

- Reference.
- Client.
- Listing.
- Agent.
- Start and end dates.
- Agreed total.
- Deposit.
- Payment plan.
- Status.
- Notes.

Status options:

- Reserved.
- Active.
- Completed.
- Cancelled.

### 10.8 Payments

Each payment includes:

- Client.
- Reservation.
- Amount.
- Method.
- Purpose.
- Status.
- Reference.
- Receipt.
- Paid date.
- Recorded by.

Payment methods:

- M-Pesa.
- Bank transfer.
- Card.
- Cash.
- Cheque.
- Other.

### 10.9 Team

Admin can:

- Add agents and staff.
- Set role and type.
- Create initial password.
- Reset password.
- Assign listings.
- Assign clients.
- View activity.
- Disable or enable accounts.

### 10.10 Reports

Reports include:

- Total income.
- Income by business line.
- Occupancy rate.
- Vehicle utilisation.
- Pending payments.
- Overdue balances.
- Agent performance.
- Most viewed listings.
- Enquiry conversion.
- CSV and PDF export.

---

## 11. Data model

### 11.1 Core entities

| Entity | Purpose |
|---|---|
| User | Staff, agents, admin |
| Client | Buyers, tenants, guests, renters |
| Listing | Land, house, stay, vehicle |
| Photo | Listing images |
| Location | Exact coordinates and map link |
| Enquiry | Public lead |
| Booking | Reservation |
| Payment | Money received or due |
| Document | Contracts, IDs, receipts |
| Project | Development or portfolio project |
| Setting | Company configuration |
| AuditLog | Who changed what and when |
| Notification | In-app alerts |

### 11.2 Listing fields

- Title.
- Type.
- Description.
- Status.
- Price.
- Price from.
- Nightly rate.
- Daily rate.
- USD price.
- Show price publicly.
- Location.
- Latitude.
- Longitude.
- Access note.
- Photos.
- Features.
- Agent.
- Created by.
- Updated by.
- Created at.
- Updated at.

### 11.3 Vehicle fields

For future car hire:

- Make.
- Model.
- Year.
- Registration number.
- Seats.
- Transmission.
- Fuel.
- Status.
- Insurance policy number.
- Insurance expiry.
- Insurer.
- Last service date.
- Last service mileage.
- Next service due mileage.
- Next service due date.
- Current mileage.
- Driver name.
- Driver licence number.
- Driver licence expiry.
- Driver phone.

### 11.4 Booking rules

- A booking must link to one client and one listing.
- A booking must have a start and end date.
- The system must prevent overlapping dates.
- A payment can be linked to a booking.
- A booking can have multiple payments.
- A booking can be cancelled or completed.

---

## 12. WhatsApp

### 12.1 Rule

Use **direct WhatsApp links only**.

No WhatsApp Cloud API.
No automated sending.
No template messages.
No per-message cost.

### 12.2 Link format

```text
https://wa.me/254700288825?text=Hello%20Rence%20Homes
```

### 12.3 Message templates

Enquiry:

```text
Hello Rence Homes, I am interested in "{title}".
Listing: {url}
```

Viewing:

```text
Hello {name}, your viewing for "{title}" is confirmed for {date} at {time}.
Location: {mapUrl}
```

Pickup:

```text
Hello {name}, your {vehicle} pickup is on {date} at {time}.
Pickup point: {mapUrl}
Please bring your ID and driving licence.
```

Deposit reminder:

```text
Hello {name}, a friendly reminder about the deposit for "{title}" due on {date}.
```

### 12.4 Staff usage

Staff tap a button, WhatsApp opens with the message pre-filled, and they send it themselves.

---

## 13. Payments

### 13.1 Launch approach

For the first working model, payments are recorded manually.

Staff can record:

- M-Pesa.
- Bank transfer.
- Cash.
- Cheque.
- Other.

### 13.2 Future payments

When the client is ready:

- M-Pesa STK Push via Safaricom Daraja.
- Bank transfer with proof upload.
- Card payments via Flutterwave or Paystack.
- Land purchases remain offline for the full price.

### 13.3 Payment rules

- Every payment links to a client.
- A payment may link to a booking.
- Admin sees all payments.
- Agents see only payments on their own bookings.
- Admin can verify bank-transfer proof.
- Admin can issue receipts.

---

## 14. Maps and locations

### 14.1 Map provider

Use Google Maps.

### 14.2 Location features

- Map picker in listing form.
- Drag-and-drop pin.
- Search by address or coordinates.
- Save latitude and longitude.
- Public listing map.
- “Get directions.”
- “Copy location link.”
- “Share on WhatsApp.”
- Optional satellite view.

### 14.3 Location link

```text
https://www.google.com/maps?q=LAT,LNG
```

### 14.4 Directions link

```text
https://www.google.com/maps/dir/?api=1&destination=LAT,LNG
```

---

## 15. Security

- Require login for all staff dashboard access.
- Use role-based permissions.
- Encrypt data in transit and at rest.
- Keep audit logs.
- Automatically back up the database.
- Allow Admin to download backups.
- Use secure file uploads.
- Protect client phone numbers and payment details.
- Never rely on UI hiding alone; enforce access in server-side queries.
- Rotate keys when staff leave.

---

## 16. Non-functional requirements

- Mobile-first.
- Fast on slow Kenyan internet.
- Accessible.
- Secure.
- Scalable.
- Easy to use for non-technical staff.
- Clear empty, loading, error, and success states.
- Consistent brand across web, print, and social.

---

## 17. Build phases

### Phase 1 — Foundation

- Set up Next.js, Supabase, PostgreSQL, Prisma, authentication.
- Create users, clients, listings, bookings, payments, audit logs.
- Build Admin login.
- Build Teams page.
- Build role-based access.
- Build dashboard shell.
- Build notifications.

### Phase 2 — Listings and locations

- Build land listings.
- Add photo uploads.
- Add Google Maps pins.
- Add public land pages.
- Add listing detail pages.
- Add enquiry forms.
- Add WhatsApp buttons.
- Add Admin approval flow.

### Phase 3 — Clients and bookings

- Build client CRM.
- Build enquiry inbox.
- Add enquiry assignment.
- Add booking creation.
- Add date-conflict prevention.
- Add reservation status.
- Add client-to-booking conversion.

### Phase 4 — Payments and reporting

- Add manual payment recording.
- Add payment methods.
- Add receipts.
- Add income reports.
- Add agent performance.
- Add CSV export.
- Add PDF export.

### Phase 5 — Automation and polish

- Add notifications.
- Add reminders.
- Add audit logs.
- Add backups.
- Add accessibility pass.
- Add mobile QA.
- Add launch checklist.

### Phase 6 — Future modules

Only after client confirms inventory:

- Houses.
- Short stays.
- Car hire.
- iCal sync.
- M-Pesa STK Push.
- Card payments.
- Vehicle compliance.

---

## 18. Migration from prototype

The current prototype is a single HTML file that stores data in the browser only.

To migrate:

1. Use Settings → Download backup.
2. Import clients, listings, bookings, and payments into the production database.
3. Remove sample records.
4. Assign agents.
5. Retire the HTML file.

---

## 19. Testing

### 19.1 Unit tests

- Price formatting.
- Date overlap logic.
- WhatsApp link builder.
- Role scoping.
- Notification creation.

### 19.2 Integration tests

- Agent creates listing.
- Admin approves listing.
- Public visitor sends enquiry.
- Agent converts enquiry to client.
- Agent creates booking.
- Agent records payment.
- Report updates.

### 19.3 Manual tests

- Mobile browsers.
- Slow 3G.
- Location link opens map app.
- WhatsApp link opens with correct pre-filled message.
- Admin cannot be locked out.
- Agent cannot see another agent’s client.

---

## 20. Deployment

- Host the web app on Vercel.
- Use Supabase for database and storage.
- Use a custom domain when available.
- Enable SSL.
- Set up daily backups.
- Set up error monitoring.
- Set up analytics if desired.

---

## 21. Launch checklist

- [ ] Admin can log in.
- [ ] Admin can change password.
- [ ] Admin can create agents.
- [ ] Agents can log in.
- [ ] Agents can add listings.
- [ ] Agents can upload photos.
- [ ] Agents can add map pins.
- [ ] Agents can add prices.
- [ ] Admin receives notifications.
- [ ] Admin can approve listings.
- [ ] Public site shows approved listings.
- [ ] Public site hides unapproved listings.
- [ ] Public site has WhatsApp enquiry.
- [ ] Enquiry appears in dashboard.
- [ ] Agent can convert enquiry to client.
- [ ] Agent can create reservation.
- [ ] Agent can record payment.
- [ ] Reports update.
- [ ] Agents cannot see other agents’ clients.
- [ ] Backup works.
- [ ] Mobile works.
- [ ] Slow internet works.

---

## 22. Open items

- Final logo files in SVG and PNG.
- Real photos for Oltepesi, Kitengela Phase 3, and Kiserian.
- Google Maps pins for each project.
- Oltepesi price.
- Official WhatsApp number confirmation.
- Staff names, roles, and commission.
- M-Pesa Paybill or Till details.
- Bank details.
- Card-payment decision.
- Stay and car-hire rules.
- Cancellation policy.
- Check-in/check-out times.
- Privacy policy approval.
- Company registration number.
- KRA PIN.
- Data-protection contact.

---

## 23. Appendix: environment variables

```env
DATABASE_URL=...
DIRECT_URL=...
AUTH_SECRET=...
NEXT_PUBLIC_SITE_URL=...

SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
SUPABASE_BUCKET=rence-media

NEXT_PUBLIC_WHATSAPP_NUMBER=254700288825

NEXT_PUBLIC_GOOGLE_MAPS_KEY=...

MPESA_ENV=sandbox
MPESA_CONSUMER_KEY=...
MPESA_CONSUMER_SECRET=...
MPESA_SHORTCODE=...
MPESA_PASSKEY=...
MPESA_CALLBACK_URL=...

SMTP_HOST=...
SMTP_USER=...
SMTP_PASS=...
ADMIN_ALERT_EMAIL=...
CRON_SECRET=...
```

---

## 24. Appendix: demo script

1. Admin logs in with company phone number.
2. Admin changes password.
3. Admin opens Team and creates an agent.
4. Admin gives the agent a password.
5. Agent logs in.
6. Agent clicks Add listing.
7. Agent enters plot details.
8. Agent uploads photos.
9. Agent adds Google Maps pin.
10. Agent saves as Pending approval.
11. Admin receives notification.
12. Admin opens Approvals.
13. Admin publishes listing.
14. Listing appears on public Land page.
15. Visitor clicks Enquire on WhatsApp.
16. Enquiry appears in agent dashboard.
17. Agent converts enquiry to client.
18. Agent creates reservation.
19. Agent records deposit.
20. Admin sees activity and updated reports.

---

## 25. Appendix: acceptance statement

The working model is complete when:

- Admin can control the system.
- Agents can add real content.
- Staff can manage their work.
- Public visitors can browse and enquire.
- Every listing has photos and a location.
- Enquiries reach the right person.
- Payments and reservations are recorded.
- Reports update automatically.
- Agents cannot see each other’s clients.
- Admin has full visibility and control.

This is the compiled, build-ready working model for Rence Homes Limited.
