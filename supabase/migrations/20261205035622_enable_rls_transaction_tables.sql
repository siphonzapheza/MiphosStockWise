/*
# Enable RLS policies on sales, sale_items, stock_movements

1. Purpose (plain English)
Turns on Row Level Security for the transaction tables and locks them down appropriately:
- Everyone in a business can SEE their business's sales, sale lines and stock history.
- New sales rows can be inserted by any active member of the business (staff record sales),
  but ONLY with the business_id of their own profile, and only with themselves as seller.
- Sale line items have NO direct insert policy at all — they are created only by the
  atomic `record_sale` database function, which validates stock before writing.
- Stock movements can be inserted within one's own business (stock-in / correction flows
  use dedicated functions in the next migration) but can NEVER be updated or deleted by
  anyone: history is immutable.

2. Security changes
- RLS enabled on sales, sale_items, stock_movements.
- All policies scoped TO authenticated and to the caller's business via
  current_business_id().
- sale_items intentionally has only a SELECT policy. Without an INSERT/UPDATE/DELETE
  policy, direct client writes fail with an RLS violation — by design.
- stock_movements has SELECT + INSERT policies only. No UPDATE. No DELETE. Even owners
  cannot rewrite history; corrections are new rows.
- sales has no UPDATE and no DELETE policy: a recorded sale is final.
*/

-- ---------------------------------------------------------------------------
-- sales
-- ---------------------------------------------------------------------------

ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select sales in own business" ON public.sales;
CREATE POLICY "select sales in own business"
ON public.sales FOR SELECT
TO authenticated
USING (business_id = public.current_business_id());

DROP POLICY IF EXISTS "member inserts sales in own business" ON public.sales;
CREATE POLICY "member inserts sales in own business"
ON public.sales FOR INSERT
TO authenticated
WITH CHECK (
  business_id = public.current_business_id()
  AND sold_by = auth.uid()
);

-- No UPDATE or DELETE policies: a recorded sale is final and cannot be altered or removed
-- by any client, including owners.

-- ---------------------------------------------------------------------------
-- sale_items (read-only for clients; written only by record_sale function)
-- ---------------------------------------------------------------------------

ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select sale items in own business" ON public.sale_items;
CREATE POLICY "select sale items in own business"
ON public.sale_items FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.sales s
    WHERE s.id = sale_items.sale_id
      AND s.business_id = public.current_business_id()
  )
);

-- Deliberately NO insert/update/delete policies: the atomic record_sale function
-- (SECURITY DEFINER) is the only path that writes sale line items.

-- ---------------------------------------------------------------------------
-- stock_movements (append-only)
-- ---------------------------------------------------------------------------

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select stock movements in own business" ON public.stock_movements;
CREATE POLICY "select stock movements in own business"
ON public.stock_movements FOR SELECT
TO authenticated
USING (business_id = public.current_business_id());

DROP POLICY IF EXISTS "member inserts stock movements in own business" ON public.stock_movements;
CREATE POLICY "member inserts stock movements in own business"
ON public.stock_movements FOR INSERT
TO authenticated
WITH CHECK (
  business_id = public.current_business_id()
  AND changed_by = auth.uid()
  AND change_type IN ('initial', 'stock_in', 'correction')
);

-- No UPDATE or DELETE policies: stock history is immutable for every role.
