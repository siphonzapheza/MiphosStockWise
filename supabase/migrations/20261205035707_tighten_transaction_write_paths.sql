/*
# Tighten write paths: functions only for sales and stock movements

1. Purpose (plain English)
Two refinements after reviewing the security posture:

a) Previously a signed-in user could insert a "sales" row or a "stock movements" row
   directly. Even though ownership checks applied, a direct insert skips the logic that
   keeps records consistent (e.g. a movement row without the matching stock change, or an
   empty sale with a made-up total). The only remaining ways to record a sale, a delivery
   or a correction are now the database functions, which validate everything and write
   all related rows as one unit.

b) The authenticated role had table-level DELETE and UPDATE grants that no policy uses.
   They are revoked so the surface matches exactly what the app does. (Row Level Security
   already blocked these writes — the missing policies were the real lock — but removing
   the grants removes even the attempt.)

2. Security changes
- Dropped policies:
  - "member inserts sales in own business" (sales): sales are created only by record_sale().
  - "member inserts stock movements in own business" (stock_movements): movements are
    created only by record_sale(), receive_stock(), correct_stock() and initial_stock().
- Revoked grants:
  - UPDATE on sales, stock_movements, sale_items from authenticated.
  - DELETE on sales, sale_items, stock_movements, businesses from authenticated.
  - DELETE remains granted on products and profiles, where owner-only DELETE policies exist
    (owner removing a product or a staff profile).
- Nothing changes for reads: everyone in a business can still see its sales, lines and
  history.
*/

DROP POLICY IF EXISTS "member inserts sales in own business" ON public.sales;
DROP POLICY IF EXISTS "member inserts stock movements in own business" ON public.stock_movements;

REVOKE UPDATE ON public.sales FROM authenticated;
REVOKE UPDATE ON public.stock_movements FROM authenticated;
REVOKE UPDATE ON public.sale_items FROM authenticated;

REVOKE DELETE ON public.sales FROM authenticated;
REVOKE DELETE ON public.sale_items FROM authenticated;
REVOKE DELETE ON public.stock_movements FROM authenticated;
REVOKE DELETE ON public.businesses FROM authenticated;
