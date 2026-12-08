/*
# Atomic record_sale function + stock operation functions + business signup helper

1. Purpose (plain English)
This migration adds the database functions that keep data consistent:

- `record_sale(items jsonb)` — the heart of the app. Called ONCE per sale with the list of
  product ids and quantities. Inside ONE database transaction it:
    1. Locks the product rows (so two simultaneous sales cannot oversell the same stock).
    2. Verifies every product belongs to the caller's business and has enough stock —
      otherwise the whole sale fails with a clear error and NOTHING is written.
    3. Inserts the sales row, the sale_items lines (with the current selling price copied),
      reduces each product's stock_quantity, and writes a 'sale' stock movement per line.
  If any step fails, the entire operation rolls back: no sale without stock deduction,
  no stock deduction without a sale.

- `receive_stock(product_id, quantity)` — records a delivery: increases stock and logs a
  'stock_in' movement in one transaction.

- `correct_stock(product_id, counted_quantity, reason)` — records a stock count result:
  sets stock to the counted amount, logs a 'correction' movement with the mandatory reason
  and the difference.

- `initial_stock(product_id, quantity)` — used when a product is created with starting
  stock; logs the 'initial' movement so the history explains where the number came from.

- `create_business_for_owner(business_name, full_name)` — signup helper. Creates the
  business and the caller's owner profile in one go. This is the ONLY way a client can
  create an owner profile (the direct insert policy allows staff rows only), and it
  refuses if the caller already has a profile.

2. Why a function instead of client-side writes
The frontend cannot guarantee that several writes happen together. A database function
runs as one unit: every statement inside it succeeds or the whole thing is undone. It also
runs with the caller's identity for RLS on most tables, but as the function owner for the
writes that must bypass restrictive policies (sale_items), while still validating
everything itself.

3. Error behaviour (all raise friendly messages, nothing partial is ever saved)
- "Not signed in or no profile" — caller has no profile row.
- "Product not found in your business" — wrong/foreign product id.
- "Not enough stock for X" — oversell attempt.
- "Quantity must be greater than zero", "Reason is required" etc. for bad input.
- "You already belong to a business" — double signup.

4. Security
- record_sale / receive_stock / correct_stock / initial_stock are SECURITY DEFINER but
  pin `search_path` and re-derive the caller from auth.uid() internally; every product
  and business reference is validated against the caller's own business, so definer
  rights cannot be abused to touch other businesses' rows.
- create_business_for_owner is SECURITY DEFINER so it can insert the owner profile.
- EXECUTE granted to `authenticated` only; revoked from PUBLIC and anon.
*/

-- ---------------------------------------------------------------------------
-- record_sale: the atomic sale
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.record_sale(items jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_business_id uuid;
  v_sale_id uuid;
  v_product public.products;
  v_item jsonb;
  v_qty integer;
  v_line_total numeric(12,2);
  v_total numeric(12,2) := 0;
BEGIN
  -- Resolve the caller
  SELECT business_id INTO v_business_id FROM public.profiles WHERE id = auth.uid();
  IF v_business_id IS NULL THEN
    RAISE EXCEPTION 'Not signed in or no profile.';
  END IF;

  IF items IS NULL OR jsonb_array_length(items) = 0 THEN
    RAISE EXCEPTION 'A sale needs at least one product.';
  END IF;

  -- Create the sale header first so line items can reference it
  INSERT INTO public.sales (business_id, sold_by, total_amount)
  VALUES (v_business_id, auth.uid(), 0)
  RETURNING id INTO v_sale_id;

  -- One pass over the requested lines, locking each product row to prevent
  -- two simultaneous sales from both claiming the same last unit.
  FOR v_item IN SELECT * FROM jsonb_array_elements(items) LOOP
    v_qty := (v_item->>'quantity')::integer;

    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Quantity must be greater than zero.';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item->>'productId')::uuid
      AND business_id = v_business_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product not found in your business.';
    END IF;

    IF v_product.stock_quantity < v_qty THEN
      RAISE EXCEPTION 'Not enough stock for % (requested %, available %).',
        v_product.name, v_qty, v_product.stock_quantity;
    END IF;

    v_line_total := v_qty * v_product.selling_price;
    v_total := v_total + v_line_total;

    -- Sale line with the price copied at time of sale
    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price)
    VALUES (v_sale_id, v_product.id, v_qty, v_product.selling_price);

    -- Reduce stock
    UPDATE public.products
    SET stock_quantity = stock_quantity - v_qty,
        updated_at = now()
    WHERE id = v_product.id;

    -- Audit the movement
    INSERT INTO public.stock_movements
      (business_id, product_id, changed_by, change_type, quantity_change)
    VALUES
      (v_business_id, v_product.id, auth.uid(), 'sale', -v_qty);
  END LOOP;

  UPDATE public.sales
  SET total_amount = v_total
  WHERE id = v_sale_id;

  RETURN v_sale_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- receive_stock: delivery arrives
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.receive_stock(p_product_id uuid, p_quantity integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_business_id uuid;
BEGIN
  SELECT business_id INTO v_business_id FROM public.profiles WHERE id = auth.uid();
  IF v_business_id IS NULL THEN
    RAISE EXCEPTION 'Not signed in or no profile.';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity must be greater than zero.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.products
    WHERE id = p_product_id AND business_id = v_business_id
  ) THEN
    RAISE EXCEPTION 'Product not found in your business.';
  END IF;

  UPDATE public.products
  SET stock_quantity = stock_quantity + p_quantity,
      updated_at = now()
  WHERE id = p_product_id;

  INSERT INTO public.stock_movements
    (business_id, product_id, changed_by, change_type, quantity_change)
  VALUES
    (v_business_id, p_product_id, auth.uid(), 'stock_in', p_quantity);
END;
$$;

-- ---------------------------------------------------------------------------
-- correct_stock: physical count differs from system
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.correct_stock(
  p_product_id uuid,
  p_counted_quantity integer,
  p_reason text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_business_id uuid;
  v_current integer;
  v_diff integer;
BEGIN
  SELECT business_id INTO v_business_id FROM public.profiles WHERE id = auth.uid();
  IF v_business_id IS NULL THEN
    RAISE EXCEPTION 'Not signed in or no profile.';
  END IF;

  IF p_reason IS NULL OR length(trim(p_reason)) = 0 THEN
    RAISE EXCEPTION 'A reason is required for stock corrections.';
  END IF;

  IF p_counted_quantity IS NULL OR p_counted_quantity < 0 THEN
    RAISE EXCEPTION 'Counted quantity cannot be negative.';
  END IF;

  SELECT stock_quantity INTO v_current
  FROM public.products
  WHERE id = p_product_id AND business_id = v_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found in your business.';
  END IF;

  v_diff := p_counted_quantity - v_current;

  IF v_diff = 0 THEN
    RAISE EXCEPTION 'Counted quantity matches the recorded stock; nothing to correct.';
  END IF;

  UPDATE public.products
  SET stock_quantity = p_counted_quantity,
      updated_at = now()
  WHERE id = p_product_id;

  INSERT INTO public.stock_movements
    (business_id, product_id, changed_by, change_type, quantity_change, reason)
  VALUES
    (v_business_id, p_product_id, auth.uid(), 'correction', v_diff, trim(p_reason));
END;
$$;

-- ---------------------------------------------------------------------------
-- initial_stock: starting stock when a product is created
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.initial_stock(p_product_id uuid, p_quantity integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_business_id uuid;
BEGIN
  SELECT business_id INTO v_business_id FROM public.profiles WHERE id = auth.uid();
  IF v_business_id IS NULL THEN
    RAISE EXCEPTION 'Not signed in or no profile.';
  END IF;

  IF p_quantity IS NULL OR p_quantity < 0 THEN
    RAISE EXCEPTION 'Starting stock cannot be negative.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.products
    WHERE id = p_product_id AND business_id = v_business_id
  ) THEN
    RAISE EXCEPTION 'Product not found in your business.';
  END IF;

  IF p_quantity > 0 THEN
    INSERT INTO public.stock_movements
      (business_id, product_id, changed_by, change_type, quantity_change)
    VALUES
      (v_business_id, p_product_id, auth.uid(), 'initial', p_quantity);
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- create_business_for_owner: signup helper (the only owner-profile creation path)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.create_business_for_owner(
  p_business_name text,
  p_full_name text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_business_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to create a business.';
  END IF;

  IF p_business_name IS NULL OR length(trim(p_business_name)) = 0 THEN
    RAISE EXCEPTION 'Business name is required.';
  END IF;

  IF p_full_name IS NULL OR length(trim(p_full_name)) = 0 THEN
    RAISE EXCEPTION 'Your name is required.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid()) THEN
    RAISE EXCEPTION 'You already belong to a business.';
  END IF;

  INSERT INTO public.businesses (name)
  VALUES (trim(p_business_name))
  RETURNING id INTO v_business_id;

  INSERT INTO public.profiles (id, business_id, role, full_name)
  VALUES (auth.uid(), v_business_id, 'owner', trim(p_full_name));

  RETURN v_business_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- Staff profile creation (owner invites a staff member)
-- Only owners may call it; the staff user is created by the owner in the app.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.create_staff_profile(
  p_email text,
  p_full_name text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_business_id uuid;
  v_user_id uuid;
BEGIN
  SELECT business_id INTO v_business_id FROM public.profiles
  WHERE id = auth.uid() AND role = 'owner';

  IF v_business_id IS NULL THEN
    RAISE EXCEPTION 'Only an owner can add staff.';
  END IF;

  IF p_full_name IS NULL OR length(trim(p_full_name)) = 0 THEN
    RAISE EXCEPTION 'The staff member''s name is required.';
  END IF;

  IF p_email IS NULL OR position('@' in p_email) < 2 THEN
    RAISE EXCEPTION 'A valid email address is required.';
  END IF;

  -- Create or reuse the auth user. Password setup happens via the app's
  -- invite flow; here we ensure the auth user exists.
  SELECT id INTO v_user_id FROM auth.users WHERE email = trim(p_email);
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ask the staff member to register with this email first, then assign them to your business.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = v_user_id) THEN
    RAISE EXCEPTION 'That person already belongs to a business.';
  END IF;

  INSERT INTO public.profiles (id, business_id, role, full_name)
  VALUES (v_user_id, v_business_id, 'staff', trim(p_full_name));

  RETURN v_user_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- Grants: authenticated only; nothing callable by anon
-- ---------------------------------------------------------------------------

REVOKE EXECUTE ON FUNCTION public.record_sale(jsonb) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.receive_stock(uuid, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.correct_stock(uuid, integer, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.initial_stock(uuid, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.create_business_for_owner(text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.create_staff_profile(text, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.record_sale(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.receive_stock(uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.correct_stock(uuid, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initial_stock(uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_business_for_owner(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_staff_profile(text, text) TO authenticated;
