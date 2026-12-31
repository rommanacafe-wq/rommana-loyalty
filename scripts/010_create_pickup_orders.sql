-- Pickup orders placed in the app. Only the server writes to these tables.
create table public.pickup_orders (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  customer_name text not null,
  customer_phone text,
  -- What was ordered, as shown to the customer and staff: [{ name, details, quantity }]
  items jsonb not null,
  note text,
  subtotal_cents integer not null check (subtotal_cents > 0),
  tax_cents integer not null check (tax_cents >= 0),
  total_cents integer not null,
  pay_method text not null check (pay_method in ('app', 'cafe')),
  status text not null check (
    status in ('awaiting_payment', 'placed', 'ready', 'picked_up', 'missed', 'cancelled')
  ),
  pickup_at timestamptz not null,
  paid_at timestamptz,
  square_order_id text,
  payment_link_id text,
  payment_url text,
  created_at timestamptz not null default now()
);

create index pickup_orders_pickup_at on public.pickup_orders (pickup_at);
create index pickup_orders_user on public.pickup_orders (user_id, created_at desc);

-- One open pay-at-the-café order per customer, to limit no-shows.
create unique index pickup_orders_one_open_cafe on public.pickup_orders (user_id)
  where pay_method = 'cafe' and status in ('placed', 'ready');

alter table public.pickup_orders enable row level security;
revoke all on public.pickup_orders from anon, authenticated;
grant select on public.pickup_orders to authenticated;
create policy "Customers can see own pickup orders" on public.pickup_orders
  for select to authenticated using (user_id = auth.uid());

-- One row. staff_only: only staff see ordering. open: every customer. paused: no new orders.
create table public.pickup_settings (
  id boolean primary key default true check (id),
  mode text not null default 'staff_only' check (mode in ('staff_only', 'open', 'paused'))
);
insert into public.pickup_settings default values;
alter table public.pickup_settings enable row level security;
revoke all on public.pickup_settings from anon, authenticated;
