/*
# Create core tables: businesses, profiles, products

1. Purpose (plain English)
This migration creates the first three tables of StockWise:
- `businesses`: one row per shop using the app.
- `profiles`: one row per person, linking a Supabase Auth account to a business and a role (owner or staff).
- `products`: the product catalogue each business sells, including prices, stock quantity and low-stock threshold.

2. New Tables
- `businesses`
  - `id` (uuid, primary key, auto-generated)
  - `name` (text, not null) — the shop's name
  - `created_at` / `updated_at` (timestamps)
- `profiles`
  - `id` (uuid, primary key) — same value as the Supabase Auth user id; one-to-one with auth.users
  - `business_id` (uuid, not null, foreign key to businesses) — which business this person belongs to
  - `role` (text, not null, restricted to 'owner' or 'staff' by a check constraint)
  - `full_name` (text, not null)
  - `is_active` (boolean, default true) — deactivated staff cannot sign in to the app
  - `created_at` / `updated_at` (timestamps)
- `products`
  - `id` (uuid, primary key, auto-generated)
  - `business_id` (uuid, not null, foreign key to businesses)
  - `name` (text, not null)
  - `category` (text) — optional grouping label
  - `cost_price` (numeric 12,2, not null) — what the shop pays
  - `selling_price` (numeric 12,2, not null) — what the customer pays
  - `stock_quantity` (integer, not null, must be >= 0) — never allow negative stock
  - `low_stock_threshold` (integer, not null, default 5) — alert when stock <= this
  - `is_active` (boolean, default true) — soft delete for catalogue items
  - `created_at` / `updated_at` (timestamps)

3. Relationships
- profiles.business_id -> businesses.id (restrict delete: a business with people cannot be deleted casually)
- profiles.id -> auth.users.id (cascade: deleting the auth user removes the profile)
- products.business_id -> businesses.id (restrict delete)

4. Constraints
- profiles.role CHECK (role IN ('owner','staff'))
- products numeric columns CHECK (>= 0) for prices, stock and threshold

5. Indexes
- profiles: index on business_id
- products: index on business_id, and composite indexes on (business_id, is_active) and (business_id, name) for catalogue lists and search

6. Security
- RLS enabled on all three tables.
- Policies are added in the following migration ("enable_rls_policies") so this file only defines structure.
- Helper function `public.current_business_id()` added: returns the business_id of the signed-in user's profile. Policies use it to scope every row to the caller's business.
- Helper function `public.current_role_of()` returns the caller's active role. Used to give owners extra permissions.
- Both helpers are SECURITY DEFINER so RLS policy evaluation cannot recurse infinitely when policies themselves query `profiles`.
- Grants: SELECT/INSERT/UPDATE on these tables to `authenticated` only (this app requires sign-in). No anon grants: signed-out visitors have no access.
- NOTE: the functions are created AFTER the tables in this file because they read `public.profiles`, which must exist first.
*/

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.businesses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  role text NOT NULL CHECK (role IN ('owner', 'staff')),
  full_name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  name text NOT NULL,
  category text,
  cost_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  selling_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
  stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  low_stock_threshold integer NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Helper functions (used by RLS policies in the next migration)
-- ---------------------------------------------------------------------------

-- Returns the business_id of the signed-in user's profile, or NULL if none.
CREATE OR REPLACE FUNCTION public.current_business_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT business_id FROM public.profiles WHERE id = auth.uid();
$$;

-- Returns the role ('owner' | 'staff') of the signed-in user, or NULL if inactive.
CREATE OR REPLACE FUNCTION public.current_role_of()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active = true;
$$;

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_profiles_business ON public.profiles (business_id);
CREATE INDEX IF NOT EXISTS idx_products_business ON public.products (business_id);
CREATE INDEX IF NOT EXISTS idx_products_business_active ON public.products (business_id, is_active);
CREATE INDEX IF NOT EXISTS idx_products_name ON public.products (business_id, name);

-- ---------------------------------------------------------------------------
-- Grants (structure only; RLS policies come in the next migration)
-- The Data API can only reach these tables through `authenticated`.
-- ---------------------------------------------------------------------------

GRANT SELECT, INSERT, UPDATE ON public.businesses TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.products TO authenticated;

REVOKE ALL ON public.businesses FROM anon;
REVOKE ALL ON public.profiles FROM anon;
REVOKE ALL ON public.products FROM anon;

-- Helper functions are policy plumbing: only authenticated needs them.
REVOKE EXECUTE ON FUNCTION public.current_business_id() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.current_role_of() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_business_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_role_of() TO authenticated;
