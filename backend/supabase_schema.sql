-- FoodBridge Supabase PostgreSQL Schema (Hackathon Prototype)
-- Paste this into Supabase Dashboard -> SQL Editor -> Run

create table if not exists organizations (
  id text primary key,
  name text not null,
  role text not null check (role in ('donor', 'recipient')),
  org_type text not null,
  address text not null,
  city text not null default 'Mysuru',
  latitude double precision not null,
  longitude double precision not null,
  contact_phone text not null,
  email text,
  avatar_url text,
  verified boolean not null default true,
  reliability_score double precision not null default 0.90,
  pickup_capable boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists donations (
  id text primary key,
  donor_id text not null references organizations(id) on delete cascade,
  donor_name text not null,
  donor_address text not null,
  donor_lat double precision not null,
  donor_lng double precision not null,
  contact_phone text not null,
  food_name text not null,
  category text not null,
  total_quantity integer not null,
  remaining_quantity integer not null,
  prep_time timestamptz not null,
  pickup_deadline timestamptz not null,
  storage_instructions text not null,
  image_url text,
  is_discounted_sale boolean not null default false,
  price_inr double precision not null default 0.0,
  safety_status text not null default 'approved',
  listing_status text not null default 'available',
  created_at timestamptz not null default now()
);

create table if not exists recipient_needs (
  id text primary key,
  recipient_id text not null references organizations(id) on delete cascade,
  recipient_name text not null,
  category_preference text,
  quantity_needed integer not null,
  beneficiaries_count integer not null,
  urgency_level double precision not null,
  needed_by timestamptz not null,
  pickup_capable boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists deliveries (
  id text primary key,
  donation_id text not null references donations(id) on delete cascade,
  food_name text not null,
  donor_id text not null,
  donor_name text not null,
  donor_phone text not null,
  donor_lat double precision not null,
  donor_lng double precision not null,
  recipient_id text not null,
  recipient_name text not null,
  recipient_phone text not null,
  recipient_lat double precision not null,
  recipient_lng double precision not null,
  quantity_claimed integer not null,
  beneficiaries_count integer not null,
  portions_confirmed integer,
  transport_mode text not null,
  pickup_otp text not null,
  est_distance_km double precision not null,
  est_travel_minutes integer not null,
  est_fuel_cost_inr double precision not null,
  status text not null default 'reserved',
  rating integer,
  gratitude_note text,
  created_at timestamptz not null default now(),
  picked_up_at timestamptz,
  completed_at timestamptz
);

create table if not exists incidents (
  id text primary key,
  delivery_id text,
  donation_id text,
  reported_by text not null,
  reason text not null,
  notes text not null,
  created_at timestamptz not null default now()
);
