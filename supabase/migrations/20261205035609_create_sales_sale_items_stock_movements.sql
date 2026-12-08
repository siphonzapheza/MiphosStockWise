/*
# Create sales, sale_items, stock_movements tables

1. Purpose (plain English)
This migration creates the transaction tables of StockWise:
- `sales`: one row per completed sale (like a receipt header): who sold, when, total.
- `sale_items`: one row per product line inside a sale, with the unit price copied at the
  moment of sale so later price changes never rewrite history.
- `stock_movements`: the permanent audit log of every stock change (initial stock, stock
  received, sales, corrections). Rows are append-only: the app never updates or deletes them.

2. New Tables
- `sales`
  - `id` (uuid, primary key)
  - `business_id` (uuid, not null, FK -> businesses)
  - `sold_by` (uuid, not null, FK -> profiles) — the staff member or owner who recorded it
  - `total_amount` (numeric 12,2, not null) — sum of the line items
  - `created_at` (timestamp)
- `sale_items`
  - `id` (uuid, primary key)
  - `sale_id` (uuid, not null, FK -> sales, ON DELETE CASCADE — lines die with their sale)
  - `product_id` (uuid, not null, FK -> products)
  - `quantity` (integer, not null, must be > 0)
  - `unit_price` (numeric 12,2, not null, >= 0) — price copied at time of sale
- `stock_movements`
  - `id` (uuid, primary key)
  - `business_id` (uuid, not null, FK -> businesses)
  - `product_id` (uuid, not null, FK -> products)
  - `changed_by` (uuid, not null, FK -> profiles) — who made the change
  - `change_type` (text, not null): 'initial' | 'stock_in' | 'sale' | 'correction'
  - `quantity_change` (integer, not null, <> 0) — negative for sales, positive for stock-in
  - `reason` (text) — REQUIRED (not null) when change_type = 'correction'
  - `created_at` (timestamp)

3. Relationships
- sales.business_id -> businesses.id; sales.sold_by -> profiles.id
- sale_items.sale_id -> sales.id (cascade); sale_items.product_id -> products.id
- stock_movements.business_id -> businesses.id; stock_movements.product_id -> products.id;
  stock_movements.changed_by -> profiles.id

4. Constraints
- sale_items.quantity CHECK (> 0); unit_price CHECK (>= 0)
- stock_movements.change_type CHECK (IN the four allowed values)
- stock_movements.quantity_change CHECK (<> 0)
- stock_movements.reason CHECK: corrections must state a reason
- Direct client INSERT into sale_items is blocked by RLS (no insert policy); sale lines are
  only ever created by the atomic `record_sale` function. stock_movements get their own
  RLS policies here for stock-in/correction flows in a later stage.

5. Indexes
- sales (business_id, created_at) — reports filter by date
- sale_items (sale_id), (product_id) — join paths
- stock_movements (product_id, created_at), (business_id, created_at) — history views

6. Security
- RLS enabled on all three tables; policies in the next migration grant:
  - sales / sale_items: SELECT for the whole business; INSERT only through record_sale
    (sale_items has NO direct insert policy at all).
  - stock_movements: SELECT for the business; INSERT within own business (validated further
    by the stock functions); NO UPDATE; NO DELETE — history is immutable for everyone.
- Grants to `authenticated` only; clients get no UPDATE on sales and no UPDATE/DELETE on
  stock_movements, so financial and stock history cannot be modified through the app.
*/

CREATE TABLE IF NOT EXISTS public.sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  sold_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  total_amount numeric(12,2) NOT NULL CHECK (total_amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sale_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(12,2) NOT NULL CHECK (unit_price >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  changed_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  change_type text NOT NULL CHECK (change_type IN ('initial', 'stock_in', 'sale', 'correction')),
  quantity_change integer NOT NULL CHECK (quantity_change <> 0),
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT correction_requires_reason CHECK (
    change_type <> 'correction' OR (reason IS NOT NULL AND length(trim(reason)) > 0)
  )
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_sales_business_created ON public.sales (business_id, created_at);
CREATE INDEX IF NOT EXISTS idx_sales_sold_by ON public.sales (sold_by);
CREATE INDEX IF NOT EXISTS idx_sale_items_sale ON public.sale_items (sale_id);
CREATE INDEX IF NOT EXISTS idx_sale_items_product ON public.sale_items (product_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_product ON public.stock_movements (product_id, created_at);
CREATE INDEX IF NOT EXISTS idx_stock_movements_business ON public.stock_movements (business_id, created_at);

-- ---------------------------------------------------------------------------
-- Grants (see RLS policies in the next migration)
-- ---------------------------------------------------------------------------

GRANT SELECT, INSERT ON public.sales TO authenticated;
GRANT SELECT ON public.sale_items TO authenticated;
GRANT SELECT, INSERT ON public.stock_movements TO authenticated;

REVOKE ALL ON public.sales FROM anon;
REVOKE ALL ON public.sale_items FROM anon;
REVOKE ALL ON public.stock_movements FROM anon;
