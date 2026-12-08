# Rence Homes Limited — Expanded Working Model v2

## Current status

**Land is live in the prototype.** Houses, short stays and car hire are now built in the staff system but remain hidden from the public until real inventory is provided and the Admin enables each module.

This expanded model adds **houses, short stays and car hire** to the land-first staff system. Car hire and short stays were not part of the initial land-first build; they have now been added in this expanded working model.

## Overview

- The public site remains land-first by default.
- Houses, short stays and car hire are **not published on the public site** until the Admin enables the module and publishes real inventory.
- The staff dashboard now supports listings, enquiries, clients, viewings, reservations, payments and reports across all four business lines.
- Agents still see only their own clients, listings and bookings.
- Admin sees all records and can approve listings.
- The model is a single-file browser prototype for demonstration, not a live production deployment.

## Public site

The public site has these pages:

- Home
- Land
- Houses
- Short stays
- Car hire
- Portfolio
- About
- Contact
- Staff dashboard

Houses, short stays and car hire appear in the menu only when the Admin enables the module in Settings. Direct links to hidden listings are blocked as well.

Each listing page shows:

- Title
- Type
- Location or area
- Price or rate
- Description
- Features
- Location pin link
- Enquiry form
- WhatsApp button

For short stays and car hire, the enquiry form includes start and end dates. For stays, the form uses check-in and check-out. For cars, it uses pickup and return dates.

## Listing types

### Land

Land listings keep the original fields:

- Title
- Location or area
- Plot size
- Price
- Payment terms
- Description
- Features
- Photos
- Location pin
- Status

### Houses

House listings add:

- Sale or rent
- Furnished or unfurnished
- Bedrooms
- Bathrooms

Rent prices display as **per month**.

### Short stays

Short-stay listings add:

- Nightly rate
- Minimum nights
- Maximum guests
- Bedrooms
- Furnishing
- Blocked dates
- Calendar import
- Calendar export

Blocked dates can be typed in as date ranges, for example:

```text
2027-01-05 to 2027-01-09
```

The system can also read pasted Airbnb or Booking.com `.ics` text and turn events into blocked ranges.

Each short-stay listing has a **Calendar .ics** export button that creates a calendar file from current reservations and typed blocked dates.

### Car hire

Car listings add:

- Registration number
- Seats
- Transmission
- Fuel
- Current mileage
- Next service mileage
- Next service date
- Insurer
- Insurance policy number
- Insurance expiry
- Driver name
- Driver phone
- Driver licence number
- Driver licence expiry

Car rates display as **per day**.

The public car page shows only seats, transmission and fuel. Insurance and driver details remain private in the dashboard.

## Staff dashboard

The staff dashboard includes:

- Overview
- Listings
- Approvals
- Enquiries
- Clients
- Viewings
- Reservations
- Payments
- Alerts
- Reports
- Team
- Settings

### Listings

Admin and agents can add or edit listings.

Agents can create:

- Draft
- Pending approval

Admin can set:

- Draft
- Pending approval
- Published
- Reserved
- Sold
- Archived

Agents can only edit their own listings. Admin can edit all listings.

When an agent changes a price, Admin receives a notification showing the old and new price.

### Reservations

Reservations support:

- Client
- Listing
- Start and end dates for stays and cars
- Agreed total
- Payment plan
- Status

For stays and cars, the system checks:

- Valid start and end dates
- Overlapping bookings
- Blocked dates
- Minimum nights for stays
- Insurance expiry for cars

If no agreed total is entered, the system calculates the total as:

```text
rate × number of nights
```

For example, a 3-night stay at KES 6,500 per night becomes KES 19,500.

### Payments

Payments can be recorded against reservations.

The dashboard shows:

- Total agreed amount
- Amount paid
- Balance
- Payment plan
- Reservation status

### Fleet alerts

The Overview shows red or amber alerts for cars.

Red alerts:

- Insurance expired
- Insurance expiring within 14 days

Amber alerts:

- Service overdue
- Service due within 14 days
- Service due by mileage
- Driver licence expired or expiring within 30 days

## Permissions

| Role | Access |
|---|---|
| Admin | All listings, clients, bookings, payments, reports, settings and users |
| Agent | Own listings, own clients, own bookings and own payments |
| Public visitor | Only published listings in enabled modules |

## Demo data

Settings includes two buttons:

- **Load sample house, stay and car**
- **Remove sample records**

Sample records are marked as **Sample** so they are not mistaken for real inventory.

## Deployment checklist

### Required before go-live

- HTTPS
- Administrator account
- Persistent server database
- Operational backups
- Secure file storage for photos
- Role-based permissions on the server

### Recommended after go-live

- Email or SMS notifications
- Calendar feed polling for short stays
- Payment integration if online payments are required
- Audit logs for listing changes and payments

## Not included yet

- Automatic Airbnb or Booking.com calendar polling
- Online payment collection
- Full property-management workflow
- Full project-management workflow
- Multi-device shared database in the prototype

## Important limitation

This expanded model is still a browser-based prototype. It does not replace the server-based app. It demonstrates the expanded business logic and interface, but production deployment requires the server-side infrastructure listed above.
