import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const nowIso = () => new Date().toISOString();

function createSeedData() {
  return {
    settings: [
      {
        id: 1,
        company_name: 'Rence Homes Limited',
        tagline: 'Real Estate Redefined.',
        phone: '0700 288825',
        whatsapp: '254700288825',
        email: 'rencehomeslimited@gmail.com',
        listings_email: 'rencehomesltd@gmail.com',
        address: 'Philadelphia House, 4th Floor, Nairobi',
        registered: '3 November 2022',
        module_houses: true,
        module_stays: true,
        module_cars: true,
        facebook: 'https://facebook.com/rencehomes',
        instagram: 'https://instagram.com/rencehomes',
        updated_at: '2026-12-01T08:00:00.000Z',
      },
    ],
    staff: [
      {
        id: 1,
        auth_user_id: 'auth-admin-1',
        name: 'Charles (Dev & Maintenance)',
        email: 'charlescanva555@gmail.com',
        secondary_email: 'cashdesksupport@gmail.com',
        phone: '0111228077',
        role: 'dev',
        status: 'active',
        can_view_all_clients: true,
        is_sample: false,
        created_at: '2026-01-10T08:00:00.000Z',
      },
      {
        id: 8,
        auth_user_id: 'auth-company-admin-8',
        name: 'Rence Homes Limited (Admin)',
        email: 'rencehomeslimited@gmail.com',
        secondary_email: 'rencehomesltd@gmail.com',
        phone: '0700 288825',
        role: 'admin',
        status: 'active',
        can_view_all_clients: true,
        is_sample: false,
        created_at: '2026-01-11T08:00:00.000Z',
      },
      {
        id: 2,
        auth_user_id: 'auth-agent-2',
        name: 'Jane Njeri',
        email: 'jane.njeri@rencehomes.co.ke',
        phone: '0712 345 678',
        role: 'agent',
        status: 'active',
        can_view_all_clients: false,
        is_sample: false,
        created_at: '2026-01-15T08:00:00.000Z',
      },
      {
        id: 3,
        auth_user_id: 'auth-agent-3',
        name: 'Peter Mwangi',
        email: 'peter.mwangi@rencehomes.co.ke',
        phone: '0722 987 654',
        role: 'agent',
        status: 'active',
        can_view_all_clients: false,
        is_sample: false,
        created_at: '2026-02-01T08:00:00.000Z',
      },
      {
        id: 4,
        auth_user_id: 'auth-acct-4',
        name: 'Grace Wanjiku',
        email: 'accounts@rencehomes.co.ke',
        phone: '0733 456 789',
        role: 'accountant',
        status: 'active',
        can_view_all_clients: true,
        is_sample: false,
        created_at: '2026-02-10T08:00:00.000Z',
      },
      {
        id: 5,
        auth_user_id: 'auth-mgr-5',
        name: 'David Kamau',
        email: 'manager@rencehomes.co.ke',
        phone: '0720 111 222',
        role: 'manager',
        status: 'active',
        can_view_all_clients: true,
        is_sample: false,
        created_at: '2026-02-12T08:00:00.000Z',
      },
      {
        id: 6,
        auth_user_id: 'auth-caretaker-6',
        name: 'Samuel Kariuki',
        email: 'caretaker@rencehomes.co.ke',
        phone: '0721 333 444',
        role: 'caretaker',
        status: 'active',
        can_view_all_clients: false,
        is_sample: false,
        created_at: '2026-02-14T08:00:00.000Z',
      },
      {
        id: 7,
        auth_user_id: 'auth-viewer-7',
        name: 'Faith Wambui',
        email: 'viewer@rencehomes.co.ke',
        phone: '0722 555 666',
        role: 'viewer',
        status: 'active',
        can_view_all_clients: true,
        is_sample: false,
        created_at: '2026-02-16T08:00:00.000Z',
      },
    ],
    projects: [
      {
        id: 1,
        kind: 'land_project',
        name: 'Oltepesi Prime Plots',
        area: 'Oltepesi, Kajiado County',
        summary: 'Serviced 50 x 100 residential plots along the Magadi Road growth corridor with ready individual title deeds.',
        description: 'Well-drained red-soil 50 x 100 plots in Oltepesi with graded access roads, perimeter fencing, beacon certificates and ready freehold title deeds.',
        plot_size: '50 x 100 ft (1/8 Acre)',
        price: 'KES 450,000',
        payment_terms: 'KES 100,000 deposit, balance in 6 monthly instalments',
        features: ['Ready freehold title deeds', 'Graded access roads', 'Beacons & survey plan', 'Water & power nearby'],
        image: '/images/oltepesi.jpg',
        map_link: 'https://www.google.com/maps?q=-1.5642,36.6815',
        status: 'selling_now',
        sort: 1,
      },
      {
        id: 2,
        kind: 'land_project',
        name: 'Kitengela Phase 3 Gardens',
        area: 'Kitengela, Kajiado County',
        summary: 'Controlled residential estate plots 10 minutes from Kitengela town with perimeter wall and borehole water.',
        description: 'Gated 50 x 100 residential plots in Kitengela Phase 3 ideal for immediate settlement or capital appreciation, complete with ready titles.',
        plot_size: '50 x 100 ft (1/8 Acre)',
        price: 'KES 850,000',
        payment_terms: '30% deposit, balance over 6 to 12 months',
        features: ['Individual title deeds', 'Gated perimeter', 'Borehole water on site', 'Electricity on site'],
        image: '/images/kitengela.jpg',
        map_link: 'https://www.google.com/maps?q=-1.4754,36.9612',
        status: 'selling_now',
        sort: 2,
      },
      {
        id: 3,
        kind: 'land_project',
        name: 'Kiserian Ridge View',
        area: 'Kiserian, Kajiado County',
        summary: 'Scenic 50 x 100 plots overlooking Ngong Hills with all-weather road access and clean titles.',
        description: 'Prime residential plots in Kiserian near schools and shopping centres, offering peaceful living with fast access to Nairobi via Magadi Road.',
        plot_size: '50 x 100 ft (1/8 Acre)',
        price: 'KES 720,000',
        payment_terms: 'KES 200,000 deposit, balance in 6 months',
        features: ['Clean title deeds', 'Ngong Hills views', 'All-weather murram road', 'Ready for immediate build'],
        image: '/images/kiserian.jpg',
        map_link: 'https://www.google.com/maps?q=-1.4302,36.6853',
        status: 'selling_now',
        sort: 3,
      },
      {
        id: 4,
        kind: 'portfolio',
        name: 'Commercial Property Management — Upper Hill & CBD',
        area: 'Nairobi',
        summary: 'Full-service building management including tenant vetting, rent collection, service charge accounting and maintenance.',
        description: 'We manage multi-tenant commercial and mixed-use buildings across Nairobi with transparent monthly owner statements and proactive preventative maintenance.',
        plot_size: null,
        price: null,
        payment_terms: null,
        features: ['Tenant onboarding & leases', 'Monthly rent collection', 'Preventative maintenance', 'Owner financial statements'],
        image: '/images/commercial.jpg',
        map_link: null,
        status: 'active',
        sort: 4,
      },
      {
        id: 5,
        kind: 'portfolio',
        name: 'Property Consultancy & Due Diligence',
        area: 'Nairobi & Kajiado',
        summary: 'Independent title searches, boundary verification, feasibility studies and guided site inspections.',
        description: 'Before buyers commit capital, our consultancy desk verifies registry records, county rates clearance, beacon alignment and fair market pricing.',
        plot_size: null,
        price: null,
        payment_terms: null,
        features: ['Official land registry search', 'Survey & beacon verification', 'Market valuation guidance', 'Escorted site visits'],
        image: '/images/consultancy.jpg',
        map_link: null,
        status: 'active',
        sort: 5,
      },
      {
        id: 6,
        kind: 'portfolio',
        name: 'Kitengela Phase 1 & 2 — Completed',
        area: 'Kitengela, Kajiado County',
        summary: '42 residential plots sold out and 100% titled to homeowners and investors.',
        description: 'Our earlier Kitengela phases are fully sold out with all title transfers completed and active residential construction underway.',
        plot_size: '50 x 100 ft',
        price: 'Sold out',
        payment_terms: null,
        features: ['42 plots delivered', '100% titles transferred', 'Active neighbourhood'],
        image: '/images/nairobi-skyline.jpg',
        map_link: null,
        status: 'completed',
        sort: 6,
      },
    ],
    listings: [
      {
        id: 1,
        ref: 'RH-LAND-0001',
        type: 'land',
        title: 'Oltepesi Prime 50x100 Plot — Block A',
        location: 'Oltepesi, Kajiado County',
        description: 'Level 50 x 100 ft freehold plot 800m off Magadi Road. Surveyed with concrete beacons, graded 9m access road and ready individual title deed for transfer.',
        price: 450000,
        show_price: true,
        plot_size: '50 x 100 ft',
        payment_terms: 'KES 100,000 deposit, balance in 6 monthly instalments (cash discount available)',
        deal: null,
        furnished: null,
        bedrooms: null,
        bathrooms: null,
        nightly_rate: null,
        min_nights: null,
        max_guests: null,
        furnishing: null,
        blocked_dates: null,
        daily_rate: null,
        make: null,
        model: null,
        year: null,
        reg_no: null,
        seats: null,
        transmission: null,
        fuel: null,
        current_mileage: null,
        next_service_mileage: null,
        next_service_date: null,
        insurer: null,
        policy_no: null,
        insurance_expiry: null,
        driver_name: null,
        driver_phone: null,
        driver_licence: null,
        driver_licence_expiry: null,
        features: ['Freehold title deed', 'Concrete beacons', 'Graded access road', 'Red soil'],
        photos: ['/images/oltepesi.jpg'],
        lat: -1.5642,
        lng: 36.6815,
        map_link: 'https://www.google.com/maps?q=-1.5642,36.6815',
        access_note: 'Meet agent at Oltepesi shopping centre 10 minutes before viewing.',
        status: 'published',
        agent_id: 2,
        created_by: 1,
        is_sample: false,
        created_at: '2026-10-01T08:00:00.000Z',
        updated_at: '2026-11-28T10:00:00.000Z',
      },
      {
        id: 2,
        ref: 'RH-LAND-0002',
        type: 'land',
        title: 'Kitengela Phase 3 Corner Plot — Plot 14',
        location: 'Kitengela, Kajiado County',
        description: 'Corner residential eighth-acre plot inside Kitengela Phase 3 Gardens. Perimeter fence, borehole water connection on site and ready title deed.',
        price: 850000,
        show_price: true,
        plot_size: '50 x 100 ft',
        payment_terms: '30% deposit, balance in 6–12 monthly instalments',
        features: ['Corner plot', 'Borehole water', 'Electricity nearby', 'Ready title deed'],
        photos: ['/images/kitengela.jpg'],
        lat: -1.4754,
        lng: 36.9612,
        map_link: 'https://www.google.com/maps?q=-1.4754,36.9612',
        access_note: 'Site gate manned daily 8am–5pm.',
        status: 'published',
        agent_id: 2,
        created_by: 2,
        is_sample: false,
        created_at: '2026-10-05T08:00:00.000Z',
        updated_at: '2026-11-29T10:00:00.000Z',
      },
      {
        id: 3,
        ref: 'RH-LAND-0003',
        type: 'land',
        title: 'Kiserian Ridge View 50x100 Plot — Plot 07',
        location: 'Kiserian, Kajiado County',
        description: 'Elevated residential plot with panoramic views of Ngong Hills. Ideal for a family home with schools and amenities within 1.5 km.',
        price: 720000,
        show_price: true,
        plot_size: '50 x 100 ft',
        payment_terms: 'KES 200,000 deposit, balance over 6 months',
        features: ['Ngong Hills views', 'All-weather road', 'Clean title deed', 'Residential neighbourhood'],
        photos: ['/images/kiserian.jpg'],
        lat: -1.4302,
        lng: 36.6853,
        map_link: 'https://www.google.com/maps?q=-1.4302,36.6853',
        access_note: null,
        status: 'published',
        agent_id: 3,
        created_by: 3,
        is_sample: false,
        created_at: '2026-10-12T08:00:00.000Z',
        updated_at: '2026-11-30T10:00:00.000Z',
      },
      {
        id: 4,
        ref: 'RH-LAND-0004',
        type: 'land',
        title: 'Oltepesi Quarter-Acre Commercial Frontage',
        location: 'Oltepesi, Kajiado County',
        description: 'Double 50 x 100 plot fronting the main access corridor, suitable for mixed-use shops or apartments.',
        price: 920000,
        show_price: true,
        plot_size: '100 x 100 ft (1/4 Acre)',
        payment_terms: '40% deposit, balance in 6 months',
        features: ['Commercial frontage', 'Double plot', 'Ready title', 'Power pole on boundary'],
        photos: ['/images/oltepesi.jpg'],
        lat: -1.5621,
        lng: 36.6834,
        map_link: 'https://www.google.com/maps?q=-1.5621,36.6834',
        status: 'pending',
        agent_id: 3,
        created_by: 3,
        is_sample: false,
        created_at: '2026-12-02T08:00:00.000Z',
        updated_at: '2026-12-05T10:00:00.000Z',
      },
      {
        id: 7,
        ref: 'RH-HSE-0007',
        type: 'house',
        title: '4-Bed Maisonette with DSQ, Kitengela',
        location: 'Kitengela, Kajiado County',
        description: 'Modern four-bedroom maisonette sitting on a fenced quarter-acre with master en-suite, solar water heating, borehole water and paved parking for three cars.',
        price: 8500000,
        show_price: true,
        deal: 'sale',
        furnished: false,
        bedrooms: 4,
        bathrooms: 3,
        features: ['Master en-suite', 'Fenced compound', 'Borehole water', 'Solar water heater'],
        photos: ['/images/house-sample.jpg'],
        lat: -1.4705,
        lng: 36.9595,
        map_link: 'https://www.google.com/maps?q=-1.4705,36.9595',
        status: 'published',
        agent_id: 2,
        created_by: 1,
        is_sample: false,
        created_at: '2026-11-10T08:00:00.000Z',
        updated_at: '2026-12-01T10:00:00.000Z',
      },
      {
        id: 8,
        ref: 'RH-STAY-0008',
        type: 'stay',
        title: 'Furnished 2-Bed Executive Apartment, Westlands',
        location: 'Westlands, Nairobi',
        description: 'Bright two-bedroom furnished apartment with high-speed fibre Wi-Fi, dedicated work desk, backup generator and 24-hour manned gate.',
        nightly_rate: 6500,
        min_nights: 2,
        max_guests: 4,
        bedrooms: 2,
        furnishing: 'Fully furnished',
        blocked_dates: [{ start: '2027-01-05', end: '2027-01-09' }],
        features: ['Fibre Wi-Fi', 'Dedicated workspace', '24-hour security', 'Secure parking'],
        photos: ['/images/stay-sample.jpg'],
        lat: -1.2677,
        lng: 36.8108,
        map_link: 'https://www.google.com/maps?q=-1.2677,36.8108',
        status: 'published',
        agent_id: 2,
        created_by: 1,
        is_sample: false,
        created_at: '2026-11-12T08:00:00.000Z',
        updated_at: '2026-12-01T10:00:00.000Z',
      },
      {
        id: 9,
        ref: 'RH-CAR-0009',
        type: 'car',
        title: 'Toyota Land Cruiser Prado TX (7 seats)',
        location: 'Nairobi',
        description: 'Seven-seat automatic 4x4 SUV ideal for site visits, corporate travel and upcountry trips. Comprehensive insurance included.',
        daily_rate: 12000,
        make: 'Toyota',
        model: 'Land Cruiser Prado TX',
        year: 2019,
        reg_no: 'KDA 482B',
        seats: 7,
        transmission: 'Automatic',
        fuel: 'Diesel',
        current_mileage: 98500,
        next_service_mileage: 100000,
        next_service_date: '2026-12-18',
        insurer: 'Madison Insurance',
        policy_no: 'MC/2026/10482',
        insurance_expiry: '2027-06-30',
        driver_name: 'Samuel Kiprop',
        driver_phone: '0722 111 222',
        driver_licence: 'DL-994120',
        driver_licence_expiry: '2027-10-01',
        features: ['7 seats', 'Automatic 4x4', 'Comprehensive insurance', 'Driver available'],
        photos: ['/images/car-sample.jpg'],
        lat: -1.2921,
        lng: 36.8219,
        map_link: 'https://www.google.com/maps?q=-1.2921,36.8219',
        status: 'published',
        agent_id: 3,
        created_by: 1,
        is_sample: false,
        created_at: '2026-11-15T08:00:00.000Z',
        updated_at: '2026-12-01T10:00:00.000Z',
      },
      {
        id: 10,
        ref: 'RH-HSE-0010',
        type: 'house',
        title: '3-Bed Apartment for Rent, Kilimani',
        location: 'Kilimani, Nairobi',
        description: 'Spacious three-bedroom apartment with balcony, fitted kitchen, lift access, backup generator and two dedicated parking bays.',
        price: 85000,
        show_price: true,
        deal: 'rent',
        furnished: false,
        bedrooms: 3,
        bathrooms: 2,
        features: ['Backup generator', 'High-speed lifts', '24-hour security', 'Two parking bays'],
        photos: ['/images/commercial.jpg'],
        lat: -1.2912,
        lng: 36.7865,
        map_link: 'https://www.google.com/maps?q=-1.2912,36.7865',
        status: 'published',
        agent_id: 2,
        created_by: 1,
        is_sample: false,
        created_at: '2026-11-18T08:00:00.000Z',
        updated_at: '2026-12-02T10:00:00.000Z',
      },
      {
        id: 11,
        ref: 'RH-STAY-0011',
        type: 'stay',
        title: '1-Bed Furnished Garden Suite, Kileleshwa',
        location: 'Kileleshwa, Nairobi',
        description: 'Quiet ground-floor furnished suite with courtyard terrace, smart TV, high-speed Wi-Fi and housekeeping twice a week.',
        nightly_rate: 4800,
        min_nights: 1,
        max_guests: 2,
        bedrooms: 1,
        furnishing: 'Fully furnished',
        blocked_dates: [],
        features: ['Wi-Fi', 'Housekeeping', 'Courtyard terrace', 'Secure parking'],
        photos: ['/images/stay-sample.jpg'],
        lat: -1.2815,
        lng: 36.7824,
        map_link: 'https://www.google.com/maps?q=-1.2815,36.7824',
        status: 'published',
        agent_id: 2,
        created_by: 1,
        is_sample: false,
        created_at: '2026-11-20T08:00:00.000Z',
        updated_at: '2026-12-02T10:00:00.000Z',
      },
      {
        id: 12,
        ref: 'RH-CAR-0012',
        type: 'car',
        title: 'Toyota RAV4 Hybrid SUV (5 seats)',
        location: 'Nairobi',
        description: 'Comfortable five-seat automatic SUV suited for Nairobi corporate errands, airport transfers and weekend getaways.',
        daily_rate: 7500,
        make: 'Toyota',
        model: 'RAV4 Hybrid',
        year: 2021,
        reg_no: 'KDF 914M',
        seats: 5,
        transmission: 'Automatic',
        fuel: 'Hybrid Petrol',
        current_mileage: 54200,
        next_service_mileage: 60000,
        next_service_date: '2027-02-10',
        insurer: 'Jubilee Insurance',
        policy_no: 'JB/2026/44190',
        insurance_expiry: '2027-08-15',
        driver_name: 'David Kipkemoi',
        driver_phone: '0719 555 444',
        driver_licence: 'DL-772310',
        driver_licence_expiry: '2027-11-20',
        features: ['5 seats', 'Automatic', 'Fuel-efficient hybrid', 'Chauffeur included'],
        photos: ['/images/car-sample.jpg'],
        lat: -1.2921,
        lng: 36.8219,
        map_link: 'https://www.google.com/maps?q=-1.2921,36.8219',
        status: 'published',
        agent_id: 3,
        created_by: 1,
        is_sample: false,
        created_at: '2026-11-22T08:00:00.000Z',
        updated_at: '2026-12-02T10:00:00.000Z',
      },
    ],
    clients: [
      {
        id: 1,
        name: 'David Kamau',
        phone: '0721 445 890',
        email: 'dkamau@example.co.ke',
        id_number: '28491032',
        notes: 'Interested in Kitengela Phase 3 residential plot on 6-month plan.',
        source: 'website',
        agent_id: 2,
        is_sample: false,
        created_at: '2026-11-01T09:00:00.000Z',
      },
      {
        id: 2,
        name: 'Mary Wambui',
        phone: '0714 882 310',
        email: 'mwambui@example.co.ke',
        id_number: '31049211',
        notes: 'Booked Westlands short stay for corporate guests.',
        source: 'referral',
        agent_id: 2,
        is_sample: false,
        created_at: '2026-11-10T11:30:00.000Z',
      },
      {
        id: 3,
        name: 'Brian Ochieng',
        phone: '0735 220 911',
        email: 'bochieng@example.co.ke',
        id_number: '29551044',
        notes: 'Looking at Kiserian Ridge View plots for immediate build.',
        source: 'walk-in',
        agent_id: 3,
        is_sample: false,
        created_at: '2026-11-18T14:15:00.000Z',
      },
    ],
    enquiries: [
      {
        id: 1,
        name: 'Lucy Muthoni',
        phone: '0724 910 223',
        email: 'lucy.m@example.co.ke',
        message: 'Would like to view Oltepesi Prime Plot this Saturday morning.',
        listing_id: 1,
        preferred_start: null,
        preferred_end: null,
        agent_id: 2,
        status: 'new',
        converted_client_id: null,
        notes: 'Follow up with meeting pin.',
        source: 'website',
        created_at: '2026-12-05T10:00:00.000Z',
      },
      {
        id: 2,
        name: 'Samuel Kiprop',
        phone: '0711 334 556',
        email: 'skiprop@example.co.ke',
        message: 'Please send payment plan breakdown for Kiserian Plot 07.',
        listing_id: 3,
        preferred_start: null,
        preferred_end: null,
        agent_id: 3,
        status: 'contacted',
        converted_client_id: null,
        notes: 'Sent brochure via WhatsApp.',
        source: 'website',
        created_at: '2026-12-04T15:20:00.000Z',
      },
    ],
    viewings: [
      {
        id: 1,
        client_id: 1,
        listing_id: 2,
        date: '2026-12-10',
        time: '10:30',
        status: 'confirmed',
        notes: 'Meet at Kitengela Total petrol station.',
        agent_id: 2,
        created_at: '2026-12-03T09:00:00.000Z',
      },
      {
        id: 2,
        client_id: 3,
        listing_id: 3,
        date: '2026-12-12',
        time: '14:00',
        status: 'scheduled',
        notes: 'Inspect beacon markers and road access.',
        agent_id: 3,
        created_at: '2026-12-04T12:00:00.000Z',
      },
    ],
    reservations: [
      {
        id: 1,
        ref: 'RES-2026-0001',
        client_id: 1,
        listing_id: 2,
        agent_id: 2,
        start_date: '2026-11-15',
        end_date: null,
        total: 850000,
        payment_plan: '6 monthly instalments',
        status: 'active',
        notes: 'Sale agreement signed; deposit received.',
        created_at: '2026-11-15T10:00:00.000Z',
      },
      {
        id: 2,
        ref: 'RES-2026-0002',
        client_id: 2,
        listing_id: 8,
        agent_id: 2,
        start_date: '2026-12-16',
        end_date: '2026-12-21',
        total: 32500,
        payment_plan: 'Full payment on check-in',
        status: 'reserved',
        notes: '5 nights executive stay.',
        created_at: '2026-12-01T11:00:00.000Z',
      },
    ],
    payments: [
      {
        id: 1,
        reservation_id: 1,
        client_id: 1,
        amount: 300000,
        method: 'Bank transfer',
        purpose: 'Deposit',
        status: 'received',
        reference: 'KCB-9811042',
        paid_date: '2026-11-15',
        recorded_by: 4,
        notes: 'Initial 35% deposit cleared.',
        created_at: '2026-11-15T11:00:00.000Z',
      },
      {
        id: 2,
        reservation_id: 2,
        client_id: 2,
        amount: 15000,
        method: 'M-Pesa',
        purpose: 'Booking deposit',
        status: 'received',
        reference: 'SK91MPESA4',
        paid_date: '2026-12-02',
        recorded_by: 4,
        notes: 'Confirmed via M-Pesa paybill.',
        created_at: '2026-12-02T14:00:00.000Z',
      },
    ],
    notifications: [
      {
        id: 1,
        staff_id: 1,
        type: 'approval',
        message: 'Peter Mwangi submitted "Oltepesi Quarter-Acre Commercial Frontage" for approval.',
        read: false,
        link: '/portal/approvals',
        created_at: '2026-12-05T10:05:00.000Z',
      },
      {
        id: 2,
        staff_id: 2,
        type: 'enquiry',
        message: 'New enquiry from Lucy Muthoni about "Oltepesi Prime 50x100 Plot — Block A".',
        read: false,
        link: '/portal/enquiries',
        created_at: '2026-12-05T10:01:00.000Z',
      },
    ],
    audit_logs: [
      {
        id: 1,
        actor_id: 3,
        actor_name: 'Peter Mwangi',
        action: 'listing.submitted',
        entity: 'listings',
        entity_id: '4',
        details: { title: 'Oltepesi Quarter-Acre Commercial Frontage', type: 'land', status: 'pending' },
        created_at: '2026-12-05T10:05:00.000Z',
      },
      {
        id: 2,
        actor_id: 4,
        actor_name: 'Grace Wanjiku',
        action: 'payment.recorded',
        entity: 'payments',
        entity_id: '2',
        details: { amount: 15000, method: 'M-Pesa', reservation_id: 2 },
        created_at: '2026-12-02T14:00:00.000Z',
      },
    ],
  };
}

const DB_FILE = path.resolve(process.cwd(), '.data', 'rence-db.json');

// No passwords are stored in source. The first Dev & Maintenance account can be bootstrapped
// from the BOOTSTRAP_DEV_PASSWORD environment variable; every other account is activated via
// an emailed code (Create account / Email code) or a password set by an Administrator in Team.
const SEED_PASSWORDS = new Map(
  process.env.BOOTSTRAP_DEV_PASSWORD ? [['auth-admin-1', process.env.BOOTSTRAP_DEV_PASSWORD]] : [],
);
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const HASH_PREFIX = 'scrypt$';

function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plain), salt, 64).toString('hex');
  return `${HASH_PREFIX}${salt}$${derived}`;
}

function verifyPassword(plain, stored) {
  if (!stored || typeof stored !== 'string') return false;
  if (!stored.startsWith(HASH_PREFIX)) {
    return stored === String(plain);
  }
  const [, salt, hex] = stored.split('$');
  if (!salt || !hex) return false;
  try {
    const derived = crypto.scryptSync(String(plain), salt, 64);
    const expected = Buffer.from(hex, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function hashCode(code) {
  return crypto.createHash('sha256').update(String(code)).digest('hex');
}

function persistState(dbState) {
  try {
    fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
    const now = Date.now();
    const activeCodes = Array.from((dbState.authCodes || new Map()).entries()).filter(
      ([, rec]) => rec && rec.expiresAt > now,
    );
    const snapshot = {
      tables: dbState.tables,
      nextIds: dbState.nextIds,
      passwords: Array.from(dbState.passwords.entries()),
      authCodes: activeCodes,
      revokedBefore: Array.from((dbState.revokedBefore || new Map()).entries()),
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(snapshot, null, 2), 'utf8');
  } catch (err) {
    console.error('[db-client] failed to persist state:', err?.message);
  }
}

function initState() {
  const seed = createSeedData();
  let tables = seed;
  let nextIds = {};
  const passwords = new Map();

  const tablesInitCodes = new Map();
  const revokedBefore = new Map();
  if (fs.existsSync(DB_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      if (parsed?.tables && typeof parsed.tables === 'object') {
        tables = { ...seed, ...parsed.tables };
      }
      if (parsed?.nextIds && typeof parsed.nextIds === 'object') {
        nextIds = parsed.nextIds;
      }
      if (Array.isArray(parsed?.passwords)) {
        for (const [uid, val] of parsed.passwords) {
          if (typeof val === 'string' && val) {
            passwords.set(uid, val.startsWith(HASH_PREFIX) ? val : hashPassword(val));
          }
        }
      }
      if (Array.isArray(parsed?.revokedBefore)) {
        for (const [uid, ts] of parsed.revokedBefore) if (uid && Number.isFinite(ts)) revokedBefore.set(uid, ts);
      }
      if (Array.isArray(parsed?.authCodes)) {
        const now = Date.now();
        for (const [k, rec] of parsed.authCodes) {
          if (k && rec && rec.expiresAt > now) {
            tablesInitCodes.set(k, rec);
          }
        }
      }
    } catch (err) {
      console.error('[db-client] could not read saved database, starting fresh:', err?.message);
    }
  }

  for (const [uid, rawPw] of SEED_PASSWORDS.entries()) {
    if (!passwords.has(uid)) {
      passwords.set(uid, hashPassword(rawPw));
    }
  }

  // Ensure Primary Owner / Dev & Maintenance (0111228077 / charlescanva555@gmail.com) and default roles are present
  const primary = tables.staff.find((s) => s.auth_user_id === 'auth-admin-1' || s.id === 1);
  if (primary) {
    primary.role = 'dev';
    primary.phone = '0111228077';
    primary.email = 'charlescanva555@gmail.com';
    primary.secondary_email = 'cashdesksupport@gmail.com';
    primary.can_view_all_clients = true;
    primary.status = 'active';
    if (!primary.name || primary.name === 'Primary Admin' || primary.name === 'Rence Admin') {
      primary.name = 'Charles (Dev & Maintenance)';
    }
  }
  const companyAdmin = tables.staff.find((s) => s.auth_user_id === 'auth-company-admin-8' || s.id === 8);
  if (companyAdmin) {
    companyAdmin.role = companyAdmin.role || 'admin';
    companyAdmin.status = companyAdmin.status || 'active';
    if (!companyAdmin.email) companyAdmin.email = 'rencehomeslimited@gmail.com';
    if (!companyAdmin.secondary_email) companyAdmin.secondary_email = 'rencehomesltd@gmail.com';
    if (!companyAdmin.phone) companyAdmin.phone = '0700 288825';
    companyAdmin.can_view_all_clients = true;
  }
  for (const seedStaff of seed.staff) {
    const exists = tables.staff.some(
      (s) => s.auth_user_id === seedStaff.auth_user_id || s.email?.toLowerCase() === seedStaff.email.toLowerCase(),
    );
    if (!exists) {
      const maxId = tables.staff.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0);
      tables.staff.push({ ...seedStaff, id: Math.max(seedStaff.id, maxId + 1) });
      if (seedStaff.auth_user_id && SEED_PASSWORDS.has(seedStaff.auth_user_id)) {
        passwords.set(seedStaff.auth_user_id, hashPassword(SEED_PASSWORDS.get(seedStaff.auth_user_id)));
      }
    }
  }
  for (const [k, rows] of Object.entries(tables)) {
    const maxId = rows.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0);
    nextIds[k] = Math.max(Number(nextIds[k]) || 0, maxId + 1);
  }

  const dbState = { tables, nextIds, passwords, tokens: new Map(), authCodes: tablesInitCodes, revokedBefore };
  persistState(dbState);
  return dbState;
}

const g = globalThis;
if (!g.__RENCE_MOCK_DB__) {
  g.__RENCE_MOCK_DB__ = initState();
}
if (!g.__RENCE_SIGNING_KEY__) {
  const configured = process.env.JWT_SECRET || process.env.SESSION_SECRET;
  if (!configured && (process.env.NODE_ENV === 'production' || process.env.VERCEL)) {
    throw new Error('JWT_SECRET must be set in production so sessions survive restarts and serverless instances.');
  }
  g.__RENCE_SIGNING_KEY__ = configured || crypto.randomBytes(32).toString('hex');
}

const state = g.__RENCE_MOCK_DB__;
const SIGNING_KEY = g.__RENCE_SIGNING_KEY__;

function clone(v) {
  return v === undefined ? undefined : JSON.parse(JSON.stringify(v));
}

function signPayload(payloadB64) {
  return crypto.createHmac('sha256', SIGNING_KEY).update(payloadB64).digest('base64url');
}

function makeToken(user) {
  const payload = Buffer.from(
    JSON.stringify({ sub: user.id, email: user.email, iat: Date.now(), jti: crypto.randomBytes(8).toString('hex') }),
  ).toString('base64url');
  return `rh.${payload}.${signPayload(payload)}`;
}

function parseToken(token) {
  if (!token) return null;
  const parts = String(token).split('.');
  if (parts.length !== 3 || parts[0] !== 'rh') return null;
  const [, payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;
  try {
    const expected = signPayload(payloadB64);
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!payload?.sub || !payload?.email || !Number.isFinite(payload.iat)) return null;
    if (Date.now() - payload.iat > TOKEN_TTL_MS) return null;
    const revoked = state.revokedBefore?.get(payload.sub);
    if (revoked && payload.iat < revoked) return null;
    return { id: payload.sub, email: payload.email };
  } catch {
    return null;
  }
  return null;
}

function matchLike(val, pattern) {
  if (val == null) return false;
  const escaped = String(pattern)
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/[%*]/g, '.*');
  return new RegExp(`^${escaped}$`, 'i').test(String(val));
}

function parseOrExpr(expr) {
  return String(expr)
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const firstDot = part.indexOf('.');
      const secondDot = part.indexOf('.', firstDot + 1);
      if (firstDot === -1 || secondDot === -1) return null;
      return {
        col: part.slice(0, firstDot),
        op: part.slice(firstDot + 1, secondDot),
        val: part.slice(secondDot + 1),
      };
    })
    .filter(Boolean);
}

function projectRow(row, cols) {
  if (!cols || cols === '*') return clone(row);
  const keys = String(cols)
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);
  if (!keys.length || keys.includes('*')) return clone(row);
  const out = {};
  for (const k of keys) {
    if (k in row) out[k] = clone(row[k]);
  }
  return out;
}

/** Compares two column values like Postgres would: numbers numerically, timestamps by instant. Null sorts as NaN (no match). */
function compareValues(a, b) {
  if (a === null || a === undefined) return NaN;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  const sa = String(a);
  const sb = String(b);
  if (/^\d{4}-\d{2}-\d{2}T/.test(sa) || /^\d{4}-\d{2}-\d{2}T/.test(sb)) {
    const ta = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(sa) ? `${sa}T00:00:00Z` : sa);
    const tb = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(sb) ? `${sb}T00:00:00Z` : sb);
    if (!Number.isNaN(ta) && !Number.isNaN(tb)) return ta - tb;
  }
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

class QueryBuilder {
  constructor(tableName) {
    this.tableName = tableName;
    this.op = 'select';
    this.selectCols = '*';
    this.selectOpts = {};
    this.insertPayload = null;
    this.updatePayload = null;
    this.filters = [];
    this.orders = [];
    this.limitNum = null;
    this.expectSingle = false;
    this.expectMaybeSingle = false;
  }

  select(cols = '*', opts = {}) {
    if (this.op === 'select') this.op = 'select';
    this.selectCols = cols;
    this.selectOpts = opts || {};
    return this;
  }

  insert(payload) {
    this.op = 'insert';
    this.insertPayload = payload;
    return this;
  }

  update(payload) {
    this.op = 'update';
    this.updatePayload = payload;
    return this;
  }

  delete() {
    this.op = 'delete';
    return this;
  }

  eq(col, val) {
    this.filters.push((r) => r[col] === val);
    return this;
  }

  neq(col, val) {
    this.filters.push((r) => r[col] !== val);
    return this;
  }

  gte(col, val) {
    this.filters.push((r) => compareValues(r[col], val) >= 0);
    return this;
  }

  gt(col, val) {
    this.filters.push((r) => compareValues(r[col], val) > 0);
    return this;
  }

  lte(col, val) {
    this.filters.push((r) => compareValues(r[col], val) <= 0);
    return this;
  }

  lt(col, val) {
    this.filters.push((r) => compareValues(r[col], val) < 0);
    return this;
  }

  is(col, val) {
    this.filters.push((r) => (val === null ? r[col] === null || r[col] === undefined : r[col] === val));
    return this;
  }

  in(col, vals) {
    const set = new Set(Array.isArray(vals) ? vals : []);
    this.filters.push((r) => set.has(r[col]));
    return this;
  }

  like(col, pattern) {
    this.filters.push((r) => matchLike(r[col], pattern));
    return this;
  }

  ilike(col, pattern) {
    this.filters.push((r) => matchLike(r[col], pattern));
    return this;
  }

  or(expr) {
    const clauses = parseOrExpr(expr);
    this.filters.push((r) =>
      clauses.some((c) => {
        if (c.op === 'ilike' || c.op === 'like') return matchLike(r[c.col], c.val);
        if (c.op === 'eq') return String(r[c.col] ?? '') === c.val;
        return false;
      }),
    );
    return this;
  }

  order(col, opts = {}) {
    this.orders.push({ col, ascending: opts.ascending !== false, nullsFirst: Boolean(opts.nullsFirst) });
    return this;
  }

  limit(n) {
    this.limitNum = n;
    return this;
  }

  single() {
    this.expectSingle = true;
    return this;
  }

  maybeSingle() {
    this.expectMaybeSingle = true;
    return this;
  }

  _execute() {
    const rows = state.tables[this.tableName];
    if (!rows) {
      return { data: null, count: 0, error: { message: `Table "${this.tableName}" does not exist.` } };
    }

    const match = (r) => this.filters.every((fn) => fn(r));

    if (this.op === 'insert') {
      const items = Array.isArray(this.insertPayload) ? this.insertPayload : [this.insertPayload];
      const created = items.map((item) => {
        const id = item.id ?? state.nextIds[this.tableName]++;
        const row = {
          ...clone(item),
          id,
          created_at: item.created_at ?? nowIso(),
          ...(this.tableName === 'listings' || this.tableName === 'settings'
            ? { updated_at: item.updated_at ?? nowIso() }
            : {}),
        };
        rows.push(row);
        return projectRow(row, this.selectCols);
      });
      if (created.length) persistState(state);
      if (this.expectSingle || this.expectMaybeSingle) {
        return { data: created[0] ?? null, count: created.length, error: null };
      }
      return { data: created, count: created.length, error: null };
    }

    if (this.op === 'update') {
      const updated = [];
      for (let i = 0; i < rows.length; i++) {
        if (match(rows[i])) {
          rows[i] = { ...rows[i], ...clone(this.updatePayload) };
          updated.push(projectRow(rows[i], this.selectCols));
        }
      }
      if (updated.length) persistState(state);
      if (this.expectSingle) {
        if (!updated.length) return { data: null, error: { message: 'No matching row found.' } };
        return { data: updated[0], error: null };
      }
      if (this.expectMaybeSingle) {
        return { data: updated[0] ?? null, error: null };
      }
      return { data: updated, error: null };
    }

    if (this.op === 'delete') {
      const deleted = [];
      for (let i = rows.length - 1; i >= 0; i--) {
        if (match(rows[i])) {
          deleted.unshift(projectRow(rows[i], this.selectCols));
          rows.splice(i, 1);
        }
      }
      if (deleted.length) persistState(state);
      return { data: deleted, error: null };
    }

    // select
    let matched = rows.filter(match);
    const totalCount = matched.length;
    if (this.selectOpts?.head) {
      return { data: null, count: totalCount, error: null };
    }

    if (this.orders.length) {
      matched = [...matched].sort((a, b) => {
        for (const o of this.orders) {
          const av = a[o.col];
          const bv = b[o.col];
          if (av == null && bv == null) continue;
          if (av == null) return o.nullsFirst ? -1 : 1;
          if (bv == null) return o.nullsFirst ? 1 : -1;
          if (av < bv) return o.ascending ? -1 : 1;
          if (av > bv) return o.ascending ? 1 : -1;
        }
        return 0;
      });
    }

    if (this.limitNum != null) {
      matched = matched.slice(0, this.limitNum);
    }

    const projected = matched.map((r) => projectRow(r, this.selectCols));
    if (this.expectSingle) {
      if (projected.length === 0) return { data: null, count: 0, error: { message: 'Row not found.' } };
      return { data: projected[0], count: totalCount, error: null };
    }
    if (this.expectMaybeSingle) {
      return { data: projected[0] ?? null, count: totalCount, error: null };
    }
    return { data: projected, count: totalCount, error: null };
  }

  then(resolve, reject) {
    try {
      return Promise.resolve(this._execute()).then(resolve, reject);
    } catch (err) {
      return Promise.reject(err).then(resolve, reject);
    }
  }
}

const uploadsDir = path.resolve(process.cwd(), 'uploads');

function normalizePhone(val) {
  const digits = String(val || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 13 && digits.startsWith('2540')) return `254${digits.slice(4)}`;
  if (digits.length === 10 && digits.startsWith('0')) return `254${digits.slice(1)}`;
  if (digits.length === 9 && (digits.startsWith('7') || digits.startsWith('1'))) return `254${digits}`;
  return digits;
}

function findStaffCandidates(rawIdentifier) {
  const raw = String(rawIdentifier || '').trim();
  const normEmail = raw.toLowerCase();
  const normPhone = normalizePhone(raw);
  const isEmailAttempt = raw.includes('@');

  const direct = state.tables.staff.filter((s) => {
    const email = String(s.email || '').trim().toLowerCase();
    const secondary = String(s.secondary_email || '').trim().toLowerCase();
    if (isEmailAttempt) {
      return (email && email === normEmail) || (secondary && secondary === normEmail);
    }
    if (normPhone.length >= 9 && s.phone && normalizePhone(s.phone) === normPhone) return true;
    return false;
  });
  // Password sign-in only matches the staff member's own email or phone. Shared company
  // inboxes are not mapped to every Admin/Dev account any more.
  return direct;
}

function revokeAllForUser(uid) {
  if (!uid) return;
  state.revokedBefore.set(uid, Date.now());
  for (const [tok, usr] of state.tokens.entries()) {
    if (usr?.id === uid) state.tokens.delete(tok);
  }
  persistState(state);
}

const mockSupabase = {
  from(tableName) {
    return new QueryBuilder(tableName);
  },
  auth: {
    async getUser(token) {
      const user = parseToken(token);
      if (!user) return { data: { user: null }, error: { message: 'Invalid or expired token.' } };
      return { data: { user }, error: null };
    },
    async signInWithPassword({ email, password }) {
      const pw = typeof password === 'string' ? password : '';
      const candidates = findStaffCandidates(email);

      const matchedNoPassword = candidates.find(
        (s) => s.status !== 'disabled' && (!s.auth_user_id || !state.passwords.get(s.auth_user_id)),
      );

      const staff =
        candidates.find((s) => s.auth_user_id && verifyPassword(pw, state.passwords.get(s.auth_user_id)) && s.status !== 'disabled') ||
        candidates.find((s) => s.auth_user_id && verifyPassword(pw, state.passwords.get(s.auth_user_id))) ||
        null;

      if (!staff) {
        // Equalize timing for unknown/missing password hashes
        verifyPassword(pw, hashPassword('dummy-timing-guard'));
        if (matchedNoPassword) {
          return {
            data: { user: null, session: null },
            error: {
              code: 'NEEDS_PASSWORD_SETUP',
              message: 'Your account has no password yet. Tap Create account, or use Email code.',
            },
          };
        }
        return { data: { user: null, session: null }, error: { message: 'Incorrect email/phone or password.' } };
      }
      if (staff.status === 'disabled') {
        return { data: { user: null, session: null }, error: { message: 'This account has been disabled. Contact Dev & Maintenance or an Administrator.' } };
      }
      if (staff.status === 'invited') {
        staff.status = 'active';
        persistState(state);
      }
      const storedPw = state.passwords.get(staff.auth_user_id);
      if (storedPw && !storedPw.startsWith(HASH_PREFIX)) {
        state.passwords.set(staff.auth_user_id, hashPassword(pw));
        persistState(state);
      }
      const user = { id: staff.auth_user_id, email: staff.email };
      const access_token = makeToken(user);
      state.tokens.set(access_token, user);
      return {
        data: { user, session: { access_token, refresh_token: access_token, user } },
        error: null,
      };
    },
    hasPassword(authUserId) {
      return Boolean(authUserId && state.passwords.get(authUserId));
    },
    async signUp({ email, password }) {
      const norm = String(email || '').trim().toLowerCase();
      const pw = typeof password === 'string' ? password : '';
      const staff = state.tables.staff.find(
        (s) =>
          String(s.email || '').trim().toLowerCase() === norm ||
          String(s.secondary_email || '').trim().toLowerCase() === norm,
      );
      if (!staff) {
        return {
          data: { user: null, session: null },
          error: { message: 'This email is not registered on the team. Ask Dev & Maintenance or an Administrator to add you in Team first.' },
        };
      }
      if (staff.status === 'disabled') {
        return {
          data: { user: null, session: null },
          error: { message: 'This account has been disabled. Contact Dev & Maintenance or an Administrator.' },
        };
      }
      if (staff.auth_user_id && state.passwords.get(staff.auth_user_id)) {
        return {
          data: { user: null, session: null },
          error: { message: 'This account is already registered. Sign in with your password, or use Forgot password / Email code.' },
        };
      }
      if (pw.length < 8) {
        return { data: { user: null, session: null }, error: { message: 'Choose a password of at least 8 characters.' } };
      }
      if (Buffer.byteLength(pw, 'utf8') > 72) {
        return { data: { user: null, session: null }, error: { message: 'Password is too long (maximum 72 bytes).' } };
      }
      const uid = staff.auth_user_id || `auth-${crypto.randomUUID()}`;
      staff.auth_user_id = uid;
      staff.status = 'active';
      state.passwords.set(uid, hashPassword(pw));
      persistState(state);
      const user = { id: uid, email: staff.email };
      const access_token = makeToken(user);
      state.tokens.set(access_token, user);
      return {
        data: { user, session: { access_token, refresh_token: access_token, user } },
        error: null,
      };
    },
    async issueSessionForStaff(staff) {
      if (!staff) throw new Error('Staff account not found.');
      let changed = false;
      if (!staff.auth_user_id) {
        staff.auth_user_id = `auth-${crypto.randomUUID()}`;
        changed = true;
      }
      if (staff.status === 'invited') {
        staff.status = 'active';
        changed = true;
      }
      if (changed) persistState(state);
      const user = { id: staff.auth_user_id, email: staff.email };
      const access_token = makeToken(user);
      state.tokens.set(access_token, user);
      return { user, session: { access_token, refresh_token: access_token, user } };
    },
    verifyStaffPassword(authUserId, plainPassword) {
      if (!authUserId) return false;
      return verifyPassword(plainPassword, state.passwords.get(authUserId));
    },
    async updateOwnPassword(authUserId, newPassword) {
      if (!authUserId) return { error: { message: 'Missing auth user id.' } };
      state.passwords.set(authUserId, hashPassword(newPassword));
      revokeAllForUser(authUserId);
      return { error: null };
    },
    createEmailCode(email, purpose) {
      const norm = String(email || '').trim().toLowerCase();
      const code = String(crypto.randomInt(100000, 1000000));
      const key = `${purpose}:${norm}`;
      state.authCodes.set(key, {
        codeHash: hashCode(code),
        email: norm,
        purpose,
        expiresAt: Date.now() + 10 * 60 * 1000,
        attempts: 0,
      });
      persistState(state);
      return code;
    },
    verifyEmailCode(email, code, purpose) {
      const norm = String(email || '').trim().toLowerCase();
      const key = `${purpose}:${norm}`;
      const record = state.authCodes.get(key);
      if (!record) return { ok: false, error: 'No active verification code found. Request a new code.' };
      if (Date.now() > record.expiresAt) {
        state.authCodes.delete(key);
        persistState(state);
        return { ok: false, error: 'That verification code has expired. Request a new code.' };
      }
      if (record.attempts >= 5) {
        state.authCodes.delete(key);
        persistState(state);
        return { ok: false, error: 'Too many incorrect code attempts. Request a new code.' };
      }
      record.attempts += 1;
      const incomingBuf = Buffer.from(hashCode(String(code || '').replace(/\s/g, '')));
      const storedBuf = Buffer.from(String(record.codeHash || ''));
      const matched = incomingBuf.length === storedBuf.length && crypto.timingSafeEqual(incomingBuf, storedBuf);
      if (!matched) {
        persistState(state);
        return { ok: false, error: 'Incorrect verification code.' };
      }
      state.authCodes.delete(key);
      persistState(state);
      return { ok: true };
    },
    cleanupExpiredCodes() {
      const now = Date.now();
      let removed = 0;
      for (const [k, rec] of state.authCodes.entries()) {
        if (now > rec.expiresAt) {
          state.authCodes.delete(k);
          removed += 1;
        }
      }
      return removed;
    },
    revokeUserTokens(uid) {
      revokeAllForUser(uid);
    },
    getDiagnostics() {
      let dbFileBytes = 0;
      let dbFileUpdatedAt = null;
      let dbWritable = false;
      try {
        const stat = fs.statSync(DB_FILE);
        dbFileBytes = stat.size;
        dbFileUpdatedAt = stat.mtime.toISOString();
        fs.accessSync(DB_FILE, fs.constants.W_OK);
        dbWritable = true;
      } catch {
        dbWritable = false;
      }
      const tableCounts = Object.fromEntries(
        Object.entries(state.tables).map(([name, rows]) => [name, Array.isArray(rows) ? rows.length : 0]),
      );
      const hashedCount = Array.from(state.passwords.values()).filter(
        (v) => typeof v === 'string' && v.startsWith(HASH_PREFIX),
      ).length;
      const now = Date.now();
      const pendingCodes = Array.from(state.authCodes.values()).filter((c) => c.expiresAt > now).length;
      return {
        storageMode: 'Persistent JSON Store (.data/rence-db.json)',
        dbFileBytes,
        dbFileUpdatedAt,
        dbWritable,
        tableCounts,
        activeSessions: state.tokens.size,
        pendingCodes,
        passwordCount: state.passwords.size,
        hashedPasswordCount: hashedCount,
      };
    },
    admin: {
      async createUser({ email, password }) {
        const norm = String(email || '').trim().toLowerCase();
        const uid = `auth-${crypto.randomUUID()}`;
        state.passwords.set(uid, hashPassword(password));
        persistState(state);
        return { data: { user: { id: uid, email: norm } }, error: null };
      },
      async updateUserById(uid, attrs = {}) {
        if (!uid) return { data: null, error: { message: 'Missing user id.' } };
        if (attrs.password) {
          state.passwords.set(uid, hashPassword(attrs.password));
          revokeAllForUser(uid);
        }
        if (attrs.email) {
          const norm = String(attrs.email).trim().toLowerCase();
          for (const [tok, usr] of state.tokens.entries()) {
            if (usr?.id === uid) state.tokens.set(tok, { ...usr, email: norm });
          }
        }
        persistState(state);
        return { data: { user: { id: uid } }, error: null };
      },
      async deleteUser(uid) {
        state.passwords.delete(uid);
        revokeAllForUser(uid);
        return { data: {}, error: null };
      },
    },
  },
  storage: {
    from() {
      return {
        async upload(filePath, buffer) {
          const dest = path.resolve(uploadsDir, filePath);
          if (!dest.startsWith(uploadsDir + path.sep)) return { data: null, error: { message: 'Invalid upload path.' } };
          fs.mkdirSync(path.dirname(dest), { recursive: true });
          fs.writeFileSync(dest, buffer);
          return { data: { path: filePath }, error: null };
        },
        getPublicUrl(filePath) {
          return { data: { publicUrl: `/uploads/${filePath}` } };
        },
      };
    },
  },
};

export default mockSupabase;
