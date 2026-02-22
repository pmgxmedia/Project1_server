-- Supabase schema for TradeStack

-- Stores
create table if not exists stores (
  id uuid default gen_random_uuid() primary key,
  owner_id uuid,
  name text not null,
  slug text,
  description text,
  logo text,
  owner text,
  email text,
  settings jsonb,
  status text default 'Active',
  created_at timestamptz default now()
);

-- Products
create table if not exists products (
  id uuid default gen_random_uuid() primary key,
  store_id uuid references stores(id) on delete cascade,
  sku text,
  title text not null,
  description text,
  price numeric(12,2) not null default 0,
  currency text default 'ZAR',
  images jsonb,
  metadata jsonb,
  created_at timestamptz default now()
);

-- Inventory (stock levels)
create table if not exists inventory (
  id uuid default gen_random_uuid() primary key,
  product_id uuid references products(id) on delete cascade,
  sku text,
  quantity int default 0,
  reserved int default 0,
  updated_at timestamptz default now()
);

-- Customers
create table if not exists customers (
  id uuid default gen_random_uuid() primary key,
  store_id uuid references stores(id) on delete cascade,
  supabase_user_id uuid,
  name text,
  email text,
  metadata jsonb,
  created_at timestamptz default now()
);

-- Orders
create table if not exists orders (
  id uuid default gen_random_uuid() primary key,
  owner_id uuid not null,
  store_id uuid references stores(id) on delete cascade,
  customer_id uuid references customers(id),
  total numeric(12,2) default 0,
  currency text default 'ZAR',
  status text default 'pending',
  items jsonb,
  metadata jsonb,
  created_at timestamptz default now()
);

-- Invitations
create table if not exists invitations (
  id text primary key,
  token text not null,
  email text not null,
  name text,
  owner_id uuid not null,
  status text default 'Pending',
  invite_url text,
  expires_at timestamptz,
  accepted_at timestamptz,
  accepted_by uuid,
  accepted_store_id uuid references stores(id) on delete set null,
  created_at timestamptz default now()
);
