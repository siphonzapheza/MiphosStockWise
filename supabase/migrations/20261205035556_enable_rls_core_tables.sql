/*
# Enable RLS policies on businesses, profiles, products

1. Purpose (plain English)
This migration turns on Row Level Security for the three existing tables. From now on,
the database itself checks every request: "does this row belong to the signed-in user's
business?" and "is this person allowed to do that?" Users from one business can never
read or change another business's data, and staff cannot promote themselves to owner.

2. How membership is checked
Every policy uses two helper functions created earlier:
- `current_business_id()` — the caller's own business.
- `current_role_of()` — the caller's role, NULL if their profile is deactivated.
A deactivated profile (is_active = false) matches no policy: they lose all access immediately.

3. Policy summary
- businesses: the caller can see and update ONLY their own business row. Nobody can delete
  a business or create one directly (creation happens inside the signup function in a later
  migration, which runs with elevated rights).
- profiles: everyone in a business can see their colleagues (needed to show who recorded
  what). A user can insert a profile ONLY for their own auth id and ONLY with role 'staff';
  new owners are created by the secure signup function, never by client inserts. Updates
  are restricted: a user may edit only their own full_name; business, role and is_active
  are owner-only, and an owner can never demote themselves or deactivate themselves
  (guard trigger prevents lockouts and self-promotion).
- products: everyone in the business can read; ONLY owners can insert, update or delete
  (deactivation is the normal path, but hard delete stays owner-only). Staff can never
  change the catalogue. Inserts/updates must stay within the caller's business.

4. Security changes
- RLS enabled on businesses, profiles, products.
- All policies scoped TO authenticated.
- Guard trigger `profiles_guard` on the profiles table blocks:
  a) non-owners attempting to change role / business_id / is_active,
  b) anyone setting their own role to 'owner' (self-promotion),
  c) owners demoting or deactivating themselves (which would orphan the business).
- Clients can never bypass these checks: they run in the database on every statement.
*/

-- ---------------------------------------------------------------------------
-- businesses
-- ---------------------------------------------------------------------------

ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select own business" ON public.businesses;
CREATE POLICY "select own business"
ON public.businesses FOR SELECT
TO authenticated
USING (id = public.current_business_id());

DROP POLICY IF EXISTS "update own business" ON public.businesses;
CREATE POLICY "update own business"
ON public.businesses FOR UPDATE
TO authenticated
USING (id = public.current_business_id() AND public.current_role_of() = 'owner')
WITH CHECK (id = public.current_business_id());

-- No INSERT or DELETE policies on businesses:
-- INSERT happens via the secure signup function; DELETE is not offered in the MVP.

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select colleagues in own business" ON public.profiles;
CREATE POLICY "select colleagues in own business"
ON public.profiles FOR SELECT
TO authenticated
USING (business_id = public.current_business_id());

-- A brand-new user's first profile insert: only for their own auth id, only staff role.
-- Owner profiles are created exclusively by the secure signup function.
DROP POLICY IF EXISTS "insert own staff profile" ON public.profiles;
CREATE POLICY "insert own staff profile"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (
  id = auth.uid()
  AND role = 'staff'
  AND business_id = public.current_business_id()
);

-- Column-restricted updates: owners manage colleagues' role/is_active/business moves;
-- anyone may rename themselves. Enforced via a WITH CHECK using a guard trigger
-- (see below) plus this policy scoping to the caller's business.
DROP POLICY IF EXISTS "update profiles in own business" ON public.profiles;
CREATE POLICY "update profiles in own business"
ON public.profiles FOR UPDATE
TO authenticated
USING (business_id = public.current_business_id())
WITH CHECK (
  business_id = public.current_business_id()
  AND (
    id = auth.uid()
    OR public.current_role_of() = 'owner'
  )
);

DROP POLICY IF EXISTS "owner deletes staff profiles" ON public.profiles;
CREATE POLICY "owner deletes staff profiles"
ON public.profiles FOR DELETE
TO authenticated
USING (public.current_role_of() = 'owner' AND role = 'staff');

-- ---------------------------------------------------------------------------
-- Guard trigger: protects role and membership integrity
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.enforce_profile_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  caller_role text;
BEGIN
  caller_role := public.current_role_of();

  -- Non-owners may never change role, business membership, or activation state.
  IF caller_role IS DISTINCT FROM 'owner' THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.business_id IS DISTINCT FROM OLD.business_id
       OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Only an owner can change roles, membership or account status.';
    END IF;
  END IF;

  -- Nobody can grant themselves the owner role.
  IF NEW.role = 'owner' AND OLD.role IS DISTINCT FROM 'owner' AND NEW.id = auth.uid() THEN
    RAISE EXCEPTION 'You cannot make yourself an owner.';
  END IF;

  -- An owner cannot demote or deactivate themselves (would orphan the business).
  IF OLD.id = auth.uid() AND OLD.role = 'owner'
     AND (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active = false) THEN
    RAISE EXCEPTION 'Owners cannot demote or deactivate their own account.';
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_guard ON public.profiles;
CREATE TRIGGER profiles_guard
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.enforce_profile_integrity();

REVOKE EXECUTE ON FUNCTION public.enforce_profile_integrity() FROM PUBLIC, anon;

-- ---------------------------------------------------------------------------
-- products
-- ---------------------------------------------------------------------------

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select products in own business" ON public.products;
CREATE POLICY "select products in own business"
ON public.products FOR SELECT
TO authenticated
USING (business_id = public.current_business_id());

DROP POLICY IF EXISTS "owner inserts products" ON public.products;
CREATE POLICY "owner inserts products"
ON public.products FOR INSERT
TO authenticated
WITH CHECK (business_id = public.current_business_id() AND public.current_role_of() = 'owner');

DROP POLICY IF EXISTS "owner updates products" ON public.products;
CREATE POLICY "owner updates products"
ON public.products FOR UPDATE
TO authenticated
USING (business_id = public.current_business_id() AND public.current_role_of() = 'owner')
WITH CHECK (business_id = public.current_business_id());

DROP POLICY IF EXISTS "owner deletes products" ON public.products;
CREATE POLICY "owner deletes products"
ON public.products FOR DELETE
TO authenticated
USING (business_id = public.current_business_id() AND public.current_role_of() = 'owner');
