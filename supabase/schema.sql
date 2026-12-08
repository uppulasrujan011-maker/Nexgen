-- ============================================================================
-- NEXGEN BOX CRICKET — Booking & Admin Confirmation Schema (Postgres / Supabase)
-- ============================================================================
-- Run this SQL in your Supabase Dashboard -> SQL Editor.
-- Safe to run on both fresh databases and existing installations.
--
-- Security & Concurrency Guarantees:
-- 1. Public `anon` can ONLY submit PENDING bookings via `create_booking_request`
--    RPC and read active (`pending`/`confirmed`) slot hours (NO customer PII!).
-- 2. Public `anon` CANNOT read customer names/phones or modify/confirm bookings.
-- 3. Admin role is verified in `public.admin_users` + RLS policies (`is_admin()`).
-- 4. Both PENDING and CONFIRMED bookings lock all occupied hours in
--    `booked_slot_hours` atomically inside a Postgres transaction so two
--    concurrent customers can never book overlapping slots.
-- 5. Confirming updates slot status to CONFIRMED; rejecting/cancelling deletes
--    the slot rows and immediately releases the time range.
-- 6. Server-side Postgres trigger enforces phone-based rate limiting & anti-spam.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. Private internal schema (not exposed on Supabase Data API)
-- ----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
REVOKE ALL ON SCHEMA private FROM anon, authenticated;

-- ----------------------------------------------------------------------------
-- 1. Admin Allowlist Table (Managed via Supabase Dashboard / SQL Editor)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_users (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'admin',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'admin_users_role_check' AND conrelid = 'public.admin_users'::regclass
  ) THEN
    ALTER TABLE public.admin_users ADD CONSTRAINT admin_users_role_check CHECK (role IN ('admin'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS admin_users_email_lower_uniq
  ON public.admin_users (lower(email));

REVOKE ALL ON public.admin_users FROM anon;
GRANT SELECT ON public.admin_users TO authenticated;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can check own admin status" ON public.admin_users;
CREATE POLICY "Authenticated users can check own admin status"
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING (lower(email) = lower(coalesce((auth.jwt() ->> 'email'), '')));

-- Helper checked inside RLS policies and RPCs
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
    OR EXISTS (
      SELECT 1
      FROM public.admin_users a
      WHERE a.is_active = true
        AND lower(a.email) = lower(coalesce((auth.jwt() ->> 'email'), ''))
    );
$$;

-- ----------------------------------------------------------------------------
-- 2. Bookings Table (Create + Idempotent Column Upgrades)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bookings (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reference_id text NOT NULL,
  turf_id text NOT NULL,
  turf_name text NOT NULL DEFAULT '',
  booking_date date NOT NULL,
  start_hour integer NOT NULL,
  start_time text NOT NULL DEFAULT '',
  end_time text NOT NULL DEFAULT '',
  selected_duration_minutes integer NOT NULL,
  effective_playing_minutes integer NOT NULL,
  playing_duration_label text NOT NULL DEFAULT '',
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  customer_phone_digits text NOT NULL DEFAULT '',
  player_count text,
  special_requests text,
  pricing_tier text NOT NULL,
  hourly_rate numeric(10, 2),
  applied_offer text,
  estimated_total numeric(10, 2),
  status text NOT NULL DEFAULT 'pending',
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  confirmed_by uuid
);

ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS turf_name text NOT NULL DEFAULT '';
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS start_time text NOT NULL DEFAULT '';
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS end_time text NOT NULL DEFAULT '';
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS playing_duration_label text NOT NULL DEFAULT '';
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS customer_phone_digits text NOT NULL DEFAULT '';
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS hourly_rate numeric(10, 2);
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS admin_notes text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS confirmed_at timestamptz;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS confirmed_by uuid;

-- Backfill normalized phone digits and labels on any pre-existing rows
UPDATE public.bookings
SET
  customer_phone_digits = regexp_replace(customer_phone, '\D', '', 'g'),
  turf_name = CASE
    WHEN turf_name <> '' THEN turf_name
    WHEN turf_id = 'turf-1' THEN 'Big Turf (Turf 1)'
    ELSE 'Small Turf (Turf 2)'
  END,
  playing_duration_label = CASE
    WHEN playing_duration_label <> '' THEN playing_duration_label
    WHEN effective_playing_minutes = 60 THEN '1 Hour'
    WHEN effective_playing_minutes = 90 THEN '1.5 Hours'
    WHEN effective_playing_minutes = 120 THEN '2 Hours'
    WHEN effective_playing_minutes = 180 THEN '3 Hours'
    WHEN effective_playing_minutes = 240 THEN '4 Hours'
    ELSE (effective_playing_minutes / 60)::text || ' Hours'
  END
WHERE customer_phone_digits = '' OR turf_name = '' OR playing_duration_label = '';

-- Refresh constraints to support 1-4 hour durations and all statuses
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_selected_duration_check;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_effective_playing_check;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_reference_id_unique' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_reference_id_unique UNIQUE (reference_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_turf_id_check' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_turf_id_check CHECK (turf_id IN ('turf-1', 'turf-2'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_start_hour_check' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_start_hour_check CHECK (start_hour >= 6 AND start_hour <= 23);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_selected_duration_check' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_selected_duration_check CHECK (selected_duration_minutes IN (60, 90, 120, 180, 240));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_effective_playing_check' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_effective_playing_check CHECK (effective_playing_minutes IN (60, 90, 120, 180, 240));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_customer_name_check' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_customer_name_check CHECK (char_length(trim(customer_name)) >= 2);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_customer_phone_check' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_customer_phone_check CHECK (char_length(trim(customer_phone)) >= 8);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_pricing_tier_check' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_pricing_tier_check CHECK (pricing_tier IN ('weekday', 'weekend'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_status_check' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_status_check CHECK (status IN ('pending', 'confirmed', 'rejected', 'cancelled'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS bookings_turf_date_idx ON public.bookings (turf_id, booking_date);
CREATE INDEX IF NOT EXISTS bookings_status_created_idx ON public.bookings (status, created_at DESC);
CREATE INDEX IF NOT EXISTS bookings_phone_rate_limit_idx ON public.bookings (customer_phone_digits, created_at DESC);

-- ----------------------------------------------------------------------------
-- 3. Confirmed Slot Hours Table (Zero PII, Confirmed-Only Locking)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.booked_slot_hours (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id bigint NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  turf_id text NOT NULL,
  booking_date date NOT NULL,
  slot_hour integer NOT NULL,
  status text NOT NULL DEFAULT 'confirmed',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Drop legacy indexes/triggers before rebuilding active (pending + confirmed) slot locks
DROP TRIGGER IF EXISTS trg_sync_booking_slot_hours ON public.bookings;
DROP FUNCTION IF EXISTS public.sync_booking_slot_hours();
DROP INDEX IF EXISTS public.booked_slot_hours_active_uniq;
DROP INDEX IF EXISTS public.booked_slot_hours_lookup_idx;
DROP INDEX IF EXISTS public.booked_slot_hours_confirmed_uniq;
DROP INDEX IF EXISTS public.booked_slot_hours_confirmed_lookup_idx;

ALTER TABLE public.booked_slot_hours DROP CONSTRAINT IF EXISTS booked_slot_hours_status_check;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'booked_slot_hours_turf_check' AND conrelid = 'public.booked_slot_hours'::regclass
  ) THEN
    ALTER TABLE public.booked_slot_hours ADD CONSTRAINT booked_slot_hours_turf_check CHECK (turf_id IN ('turf-1', 'turf-2'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'booked_slot_hours_hour_check' AND conrelid = 'public.booked_slot_hours'::regclass
  ) THEN
    ALTER TABLE public.booked_slot_hours ADD CONSTRAINT booked_slot_hours_hour_check CHECK (slot_hour >= 6 AND slot_hour <= 23);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'booked_slot_hours_status_check' AND conrelid = 'public.booked_slot_hours'::regclass
  ) THEN
    ALTER TABLE public.booked_slot_hours ADD CONSTRAINT booked_slot_hours_status_check CHECK (status IN ('pending', 'confirmed'));
  END IF;
END $$;

-- Atomic overlap prevention: BOTH pending and confirmed slots lock (turf_id, booking_date, slot_hour)
CREATE UNIQUE INDEX IF NOT EXISTS booked_slot_hours_active_uniq
  ON public.booked_slot_hours (turf_id, booking_date, slot_hour)
  WHERE status IN ('pending', 'confirmed');

CREATE INDEX IF NOT EXISTS booked_slot_hours_active_lookup_idx
  ON public.booked_slot_hours (turf_id, booking_date)
  WHERE status IN ('pending', 'confirmed');

-- Backfill slot locks for any existing active pending/confirmed bookings without rows
INSERT INTO public.booked_slot_hours (booking_id, turf_id, booking_date, slot_hour, status)
SELECT
  b.id,
  b.turf_id,
  b.booking_date,
  b.start_hour + gs.offset_hr,
  b.status
FROM public.bookings b
CROSS JOIN LATERAL generate_series(
  0,
  GREATEST(1, CEIL(b.effective_playing_minutes / 60.0)::integer) - 1
) AS gs(offset_hr)
WHERE b.status IN ('pending', 'confirmed')
  AND b.start_hour + gs.offset_hr <= 23
ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. Spam Check, Rate Limiting & Updated Timestamp Triggers
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.enforce_booking_submission_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  digits text;
  recent_count integer;
  duplicate_count integer;
BEGIN
  -- Public inserts must always begin as pending without confirmation metadata
  NEW.status := 'pending';
  NEW.confirmed_at := NULL;
  NEW.confirmed_by := NULL;
  NEW.updated_at := now();

  digits := regexp_replace(coalesce(NEW.customer_phone, ''), '\D', '', 'g');
  IF char_length(digits) < 10 OR char_length(digits) > 15 THEN
    RAISE EXCEPTION 'Please enter a valid 10-digit mobile number.' USING ERRCODE = 'P0001';
  END IF;
  NEW.customer_phone_digits := digits;

  -- Limit: max 3 submissions per phone number within 15 minutes
  SELECT count(*) INTO recent_count
  FROM public.bookings b
  WHERE b.customer_phone_digits = digits
    AND b.created_at > now() - interval '15 minutes';

  IF recent_count >= 3 THEN
    RAISE EXCEPTION 'Too many booking requests from this mobile number. Please wait 15 minutes or call Nexgen directly.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Block identical pending duplicate within 10 minutes
  SELECT count(*) INTO duplicate_count
  FROM public.bookings b
  WHERE b.customer_phone_digits = digits
    AND b.turf_id = NEW.turf_id
    AND b.booking_date = NEW.booking_date
    AND b.start_hour = NEW.start_hour
    AND b.status = 'pending'
    AND b.created_at > now() - interval '10 minutes';

  IF duplicate_count > 0 THEN
    RAISE EXCEPTION 'A pending request for this exact turf, date, and starting time was already submitted recently.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_booking_submission_guard ON public.bookings;
CREATE TRIGGER trg_booking_submission_guard
  BEFORE INSERT ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_booking_submission_guard();

CREATE OR REPLACE FUNCTION public.touch_booking_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_touch_booking_updated_at ON public.bookings;
CREATE TRIGGER trg_touch_booking_updated_at
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_booking_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Atomic Public Request & Admin RPC Functions
-- ----------------------------------------------------------------------------
-- Atomic customer booking creation: saves PENDING request AND locks all occupied
-- slot hours inside a single transaction so simultaneous overlapping requests
-- cannot both succeed.
CREATE OR REPLACE FUNCTION public.create_booking_request(
  p_reference_id text,
  p_turf_id text,
  p_turf_name text,
  p_booking_date date,
  p_start_hour integer,
  p_start_time text,
  p_end_time text,
  p_selected_duration_minutes integer,
  p_effective_playing_minutes integer,
  p_playing_duration_label text,
  p_customer_name text,
  p_customer_phone text,
  p_player_count text DEFAULT NULL,
  p_special_requests text DEFAULT NULL,
  p_pricing_tier text DEFAULT 'weekday',
  p_hourly_rate numeric DEFAULT 800,
  p_applied_offer text DEFAULT NULL,
  p_estimated_total numeric DEFAULT 800
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings;
  v_hours_needed integer;
  v_offset integer;
BEGIN
  IF p_selected_duration_minutes NOT IN (60, 120, 180, 240)
     OR p_effective_playing_minutes NOT IN (60, 120, 180, 240) THEN
    RAISE EXCEPTION 'Please select a valid duration (1, 2, 3, or 4 hours).' USING ERRCODE = 'P0001';
  END IF;

  v_hours_needed := GREATEST(1, CEIL(p_effective_playing_minutes / 60.0)::integer);
  IF p_start_hour < 6 OR p_start_hour + v_hours_needed - 1 > 23 THEN
    RAISE EXCEPTION 'Selected duration extends past arena closing time (12:00 AM).' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.bookings (
    reference_id,
    turf_id,
    turf_name,
    booking_date,
    start_hour,
    start_time,
    end_time,
    selected_duration_minutes,
    effective_playing_minutes,
    playing_duration_label,
    customer_name,
    customer_phone,
    player_count,
    special_requests,
    pricing_tier,
    hourly_rate,
    applied_offer,
    estimated_total,
    status
  ) VALUES (
    p_reference_id,
    p_turf_id,
    p_turf_name,
    p_booking_date,
    p_start_hour,
    p_start_time,
    p_end_time,
    p_selected_duration_minutes,
    p_effective_playing_minutes,
    p_playing_duration_label,
    p_customer_name,
    p_customer_phone,
    p_player_count,
    p_special_requests,
    p_pricing_tier,
    p_hourly_rate,
    p_applied_offer,
    p_estimated_total,
    'pending'
  )
  RETURNING * INTO v_booking;

  BEGIN
    FOR v_offset IN 0..(v_hours_needed - 1) LOOP
      INSERT INTO public.booked_slot_hours (
        booking_id,
        turf_id,
        booking_date,
        slot_hour,
        status
      ) VALUES (
        v_booking.id,
        p_turf_id,
        p_booking_date,
        p_start_hour + v_offset,
        'pending'
      );
    END LOOP;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Slot conflict: One or more hours in this time range are already pending review or confirmed.'
        USING ERRCODE = '23505';
  END;

  RETURN v_booking;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_confirm_booking(p_booking_id bigint)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings;
  v_hours_needed integer;
  v_offset integer;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: admin access required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking record not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_booking.status <> 'pending' THEN
    RAISE EXCEPTION 'Only PENDING bookings can be confirmed (current status: %).', upper(v_booking.status)
      USING ERRCODE = 'P0001';
  END IF;

  v_hours_needed := GREATEST(1, CEIL(v_booking.effective_playing_minutes / 60.0)::integer);

  IF v_booking.start_hour + v_hours_needed - 1 > 23 THEN
    RAISE EXCEPTION 'Invalid slot window extends past arena closing time (12:00 AM).' USING ERRCODE = 'P0001';
  END IF;

  -- Clean any stale slot rows for this booking ID before inserting confirmed hours
  DELETE FROM public.booked_slot_hours WHERE booking_id = p_booking_id;

  BEGIN
    FOR v_offset IN 0..(v_hours_needed - 1) LOOP
      INSERT INTO public.booked_slot_hours (booking_id, turf_id, booking_date, slot_hour, status)
      VALUES (p_booking_id, v_booking.turf_id, v_booking.booking_date, v_booking.start_hour + v_offset, 'confirmed');
    END LOOP;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Slot conflict: Another CONFIRMED booking already occupies one or more hours of this time window.'
        USING ERRCODE = '23505';
  END;

  UPDATE public.bookings
  SET
    status = 'confirmed',
    confirmed_at = now(),
    confirmed_by = (SELECT auth.uid()),
    updated_at = now()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reject_booking(p_booking_id bigint, p_reason text DEFAULT NULL)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: admin access required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking record not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_booking.status <> 'pending' THEN
    RAISE EXCEPTION 'Only PENDING bookings can be rejected (current status: %).', upper(v_booking.status)
      USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.booked_slot_hours WHERE booking_id = p_booking_id;

  UPDATE public.bookings
  SET
    status = 'rejected',
    admin_notes = coalesce(nullif(trim(p_reason), ''), admin_notes),
    updated_at = now()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_cancel_booking(p_booking_id bigint, p_reason text DEFAULT NULL)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: admin access required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking record not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_booking.status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'Booking is already %.', upper(v_booking.status) USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.booked_slot_hours WHERE booking_id = p_booking_id;

  UPDATE public.bookings
  SET
    status = 'cancelled',
    admin_notes = coalesce(nullif(trim(p_reason), ''), admin_notes),
    updated_at = now()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reschedule_booking(
  p_booking_id bigint,
  p_turf_id text,
  p_turf_name text,
  p_booking_date date,
  p_start_hour integer,
  p_start_time text,
  p_end_time text,
  p_selected_duration_minutes integer,
  p_effective_playing_minutes integer,
  p_playing_duration_label text,
  p_pricing_tier text,
  p_hourly_rate numeric,
  p_applied_offer text,
  p_estimated_total numeric
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings;
  v_hours_needed integer;
  v_offset integer;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: admin access required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking record not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_booking.status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'Only PENDING or CONFIRMED bookings can be rescheduled.' USING ERRCODE = 'P0001';
  END IF;

  v_hours_needed := GREATEST(1, CEIL(p_effective_playing_minutes / 60.0)::integer);
  IF p_start_hour + v_hours_needed - 1 > 23 THEN
    RAISE EXCEPTION 'Rescheduled slot extends past closing time (12:00 AM).' USING ERRCODE = 'P0001';
  END IF;

  -- Lock new hours atomically for both pending and confirmed bookings
  DELETE FROM public.booked_slot_hours WHERE booking_id = p_booking_id;
  BEGIN
    FOR v_offset IN 0..(v_hours_needed - 1) LOOP
      INSERT INTO public.booked_slot_hours (booking_id, turf_id, booking_date, slot_hour, status)
      VALUES (p_booking_id, p_turf_id, p_booking_date, p_start_hour + v_offset, v_booking.status);
    END LOOP;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Conflict: The new time window overlaps with an existing pending or confirmed booking.'
        USING ERRCODE = '23505';
  END;

  UPDATE public.bookings
  SET
    turf_id = p_turf_id,
    turf_name = p_turf_name,
    booking_date = p_booking_date,
    start_hour = p_start_hour,
    start_time = p_start_time,
    end_time = p_end_time,
    selected_duration_minutes = p_selected_duration_minutes,
    effective_playing_minutes = p_effective_playing_minutes,
    playing_duration_label = p_playing_duration_label,
    pricing_tier = p_pricing_tier,
    hourly_rate = p_hourly_rate,
    applied_offer = p_applied_offer,
    estimated_total = p_estimated_total,
    updated_at = now()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Grants & Strict Row-Level Security Policies
-- ----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Public (`anon`): ONLY submit pending requests via atomic `create_booking_request` RPC
-- and read active (`pending`/`confirmed`) slot hours (zero customer PII!)
REVOKE ALL ON public.bookings FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.bookings TO authenticated;

REVOKE ALL ON public.booked_slot_hours FROM anon;
GRANT SELECT (turf_id, booking_date, slot_hour, status) ON public.booked_slot_hours TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.booked_slot_hours TO authenticated;

REVOKE ALL ON FUNCTION public.create_booking_request(text, text, text, date, integer, text, text, integer, integer, text, text, text, text, text, text, numeric, text, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_booking_request(text, text, text, date, integer, text, text, integer, integer, text, text, text, text, text, text, numeric, text, numeric) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.admin_confirm_booking(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_confirm_booking(bigint) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_reject_booking(bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reject_booking(bigint, text) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_cancel_booking(bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_cancel_booking(bigint, text) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_reschedule_booking(bigint, text, text, date, integer, text, text, integer, integer, text, text, numeric, text, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reschedule_booking(bigint, text, text, date, integer, text, text, integer, integer, text, text, numeric, text, numeric) TO authenticated;

ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booked_slot_hours ENABLE ROW LEVEL SECURITY;

-- Bookings RLS
DROP POLICY IF EXISTS "Public can submit booking requests" ON public.bookings;
DROP POLICY IF EXISTS "Public can submit pending booking requests" ON public.bookings;
CREATE POLICY "Public can submit pending booking requests"
  ON public.bookings
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (status = 'pending' AND confirmed_at IS NULL AND confirmed_by IS NULL);

DROP POLICY IF EXISTS "Authenticated staff can view bookings" ON public.bookings;
DROP POLICY IF EXISTS "Only admins can view bookings" ON public.bookings;
CREATE POLICY "Only admins can view bookings"
  ON public.bookings
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Authenticated staff can update bookings" ON public.bookings;
DROP POLICY IF EXISTS "Only admins can update bookings" ON public.bookings;
CREATE POLICY "Only admins can update bookings"
  ON public.bookings
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Active Slot Hours RLS (exposes status `pending` / `confirmed` only; zero customer PII)
DROP POLICY IF EXISTS "Public can read active booked slot hours" ON public.booked_slot_hours;
DROP POLICY IF EXISTS "Public can read confirmed slot hours only" ON public.booked_slot_hours;
DROP POLICY IF EXISTS "Public can read active slot hours" ON public.booked_slot_hours;
CREATE POLICY "Public can read active slot hours"
  ON public.booked_slot_hours
  FOR SELECT
  TO anon, authenticated
  USING (status IN ('pending', 'confirmed'));

DROP POLICY IF EXISTS "Public can reserve slot hours via trigger" ON public.booked_slot_hours;
DROP POLICY IF EXISTS "Authenticated staff can manage slot hours" ON public.booked_slot_hours;
DROP POLICY IF EXISTS "Only admins can manage slot hours" ON public.booked_slot_hours;
CREATE POLICY "Only admins can manage slot hours"
  ON public.booked_slot_hours
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================================
-- FIRST ADMIN SETUP (Run after creating your user in Authentication -> Users)
-- Replace the email below with your exact admin login email:
-- INSERT INTO public.admin_users (email) VALUES ('Nexgenboxcricket@gmail.com') ON CONFLICT DO NOTHING;
-- ============================================================================
