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
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS start_minute integer;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS start_time text NOT NULL DEFAULT '';
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS end_time text NOT NULL DEFAULT '';
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS playing_duration_label text NOT NULL DEFAULT '';
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS customer_phone_digits text NOT NULL DEFAULT '';
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS hourly_rate numeric(10, 2);
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS admin_notes text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS management_token_hash text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS cancellation_reason text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS cancellation_requested_at timestamptz;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS extension_status text NOT NULL DEFAULT 'none';
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS extension_minutes integer;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS extension_start_minute integer;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS extension_end_time text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS extension_charge numeric(10, 2);
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS extension_requested_at timestamptz;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS extension_resolved_at timestamptz;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS booking_source text NOT NULL DEFAULT 'online';
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS payment_gateway text NOT NULL DEFAULT 'razorpay';
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'unpaid';
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS payment_reference text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS payment_order_id text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS advance_percent integer NOT NULL DEFAULT 10;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS advance_amount numeric(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS remaining_amount numeric(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS payment_verified_at timestamptz;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS reservation_expires_at timestamptz;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS confirmed_at timestamptz;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS confirmed_by uuid;

-- Backfill start_minute, normalized phone digits and labels on any pre-existing rows
UPDATE public.bookings
SET
  start_minute = COALESCE(start_minute, start_hour * 60),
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
WHERE start_minute IS NULL OR customer_phone_digits = '' OR turf_name = '' OR playing_duration_label = '';

ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_selected_duration_check;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_effective_playing_check;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_customer_name_check;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_customer_phone_check;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_booking_source_check;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_payment_status_check;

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
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_selected_duration_check CHECK (selected_duration_minutes >= 60 AND selected_duration_minutes <= 600 AND selected_duration_minutes % 30 = 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_effective_playing_check' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_effective_playing_check CHECK (effective_playing_minutes >= 60 AND effective_playing_minutes <= 600 AND effective_playing_minutes % 30 = 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_customer_name_check' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_customer_name_check CHECK (booking_source <> 'online' OR char_length(trim(customer_name)) >= 2);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_customer_phone_check' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_customer_phone_check CHECK (booking_source <> 'online' OR char_length(trim(customer_phone)) >= 8);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_pricing_tier_check' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_pricing_tier_check CHECK (pricing_tier IN ('weekday', 'weekend'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_booking_source_check' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_booking_source_check CHECK (booking_source IN ('online', 'offline', 'admin_block'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_payment_status_check' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_payment_status_check CHECK (payment_status IN ('unpaid', 'pending', 'paid', 'failed', 'cancelled', 'not_required'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_status_check' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_status_check CHECK (status IN ('reserved', 'pending', 'confirmed', 'cancellation_requested', 'rejected', 'cancelled', 'expired'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_extension_status_check' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_extension_status_check CHECK (extension_status IN ('none', 'pending', 'approved', 'rejected'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS bookings_token_hash_uniq
  ON public.bookings (management_token_hash)
  WHERE management_token_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS bookings_turf_date_idx ON public.bookings (turf_id, booking_date);
CREATE INDEX IF NOT EXISTS bookings_status_created_idx ON public.bookings (status, created_at DESC);
CREATE INDEX IF NOT EXISTS bookings_phone_rate_limit_idx ON public.bookings (customer_phone_digits, created_at DESC);

-- ----------------------------------------------------------------------------
-- 3. Active Slot Locks Table (30-Minute Granularity, Zero PII)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.booked_slot_hours (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id bigint NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  turf_id text NOT NULL,
  booking_date date NOT NULL,
  slot_hour integer NOT NULL,
  slot_minute integer,
  status text NOT NULL DEFAULT 'confirmed',
  is_extension boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.booked_slot_hours ADD COLUMN IF NOT EXISTS slot_minute integer;
ALTER TABLE public.booked_slot_hours ADD COLUMN IF NOT EXISTS is_extension boolean NOT NULL DEFAULT false;
ALTER TABLE public.booked_slot_hours ADD COLUMN IF NOT EXISTS expires_at timestamptz;
ALTER TABLE public.booked_slot_hours ADD COLUMN IF NOT EXISTS block_kind text NOT NULL DEFAULT 'booking';
UPDATE public.booked_slot_hours SET slot_minute = slot_hour * 60 WHERE slot_minute IS NULL;

-- Drop legacy indexes/triggers before rebuilding 30-min active (reserved + pending + confirmed) locks
DROP TRIGGER IF EXISTS trg_sync_booking_slot_hours ON public.bookings;
DROP FUNCTION IF EXISTS public.sync_booking_slot_hours();
DROP INDEX IF EXISTS public.booked_slot_hours_active_uniq;
DROP INDEX IF EXISTS public.booked_slot_hours_lookup_idx;
DROP INDEX IF EXISTS public.booked_slot_hours_confirmed_uniq;
DROP INDEX IF EXISTS public.booked_slot_hours_confirmed_lookup_idx;

ALTER TABLE public.booked_slot_hours DROP CONSTRAINT IF EXISTS booked_slot_hours_status_check;
ALTER TABLE public.booked_slot_hours DROP CONSTRAINT IF EXISTS booked_slot_hours_hour_check;
ALTER TABLE public.booked_slot_hours DROP CONSTRAINT IF EXISTS booked_slot_hours_block_kind_check;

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
    ALTER TABLE public.booked_slot_hours ADD CONSTRAINT booked_slot_hours_hour_check CHECK (slot_hour >= 0 AND slot_hour <= 23);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'booked_slot_hours_minute_check' AND conrelid = 'public.booked_slot_hours'::regclass
  ) THEN
    ALTER TABLE public.booked_slot_hours ADD CONSTRAINT booked_slot_hours_minute_check CHECK (slot_minute >= 0 AND slot_minute <= 1410 AND slot_minute % 30 = 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'booked_slot_hours_status_check' AND conrelid = 'public.booked_slot_hours'::regclass
  ) THEN
    ALTER TABLE public.booked_slot_hours ADD CONSTRAINT booked_slot_hours_status_check CHECK (status IN ('reserved', 'pending', 'confirmed'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'booked_slot_hours_block_kind_check' AND conrelid = 'public.booked_slot_hours'::regclass
  ) THEN
    ALTER TABLE public.booked_slot_hours ADD CONSTRAINT booked_slot_hours_block_kind_check CHECK (block_kind IN ('booking', 'reservation', 'offline', 'admin_block', 'extension'));
  END IF;
END $$;

-- Atomic 30-minute overlap prevention: active reserved, pending, and confirmed slots lock (turf_id, booking_date, slot_minute)
CREATE UNIQUE INDEX IF NOT EXISTS booked_slot_hours_active_uniq
  ON public.booked_slot_hours (turf_id, booking_date, slot_minute)
  WHERE status IN ('reserved', 'pending', 'confirmed');

CREATE INDEX IF NOT EXISTS booked_slot_hours_active_lookup_idx
  ON public.booked_slot_hours (turf_id, booking_date)
  WHERE status IN ('reserved', 'pending', 'confirmed');

-- Backfill full 30-minute block locks for all existing active pending/confirmed bookings
INSERT INTO public.booked_slot_hours (booking_id, turf_id, booking_date, slot_hour, slot_minute, status)
SELECT
  b.id,
  b.turf_id,
  b.booking_date,
  ((COALESCE(b.start_minute, b.start_hour * 60) + gs.offset_half * 30) / 60)::integer,
  COALESCE(b.start_minute, b.start_hour * 60) + gs.offset_half * 30,
  b.status
FROM public.bookings b
CROSS JOIN LATERAL generate_series(
  0,
  GREATEST(1, CEIL(b.effective_playing_minutes / 30.0)::integer) - 1
) AS gs(offset_half)
WHERE b.status IN ('pending', 'confirmed')
  AND COALESCE(b.start_minute, b.start_hour * 60) + gs.offset_half * 30 <= 1410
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
  NEW.start_minute := coalesce(NEW.start_minute, NEW.start_hour * 60);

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
    AND coalesce(b.start_minute, b.start_hour * 60) = NEW.start_minute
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
-- Drop legacy 18-arg / 14-arg overloads before creating updated 30-min-aware RPCs
DROP FUNCTION IF EXISTS public.create_booking_request(text, text, text, date, integer, text, text, integer, integer, text, text, text, text, text, text, numeric, text, numeric);
DROP FUNCTION IF EXISTS public.admin_reschedule_booking(bigint, text, text, date, integer, text, text, integer, integer, text, text, numeric, text, numeric);

-- ----------------------------------------------------------------------------
-- 4B. Booking Audit Logs Table & Formatting Helpers
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.booking_audit_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id bigint NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  action text NOT NULL,
  actor_type text NOT NULL CHECK (actor_type IN ('customer', 'admin', 'system')),
  actor_label text NOT NULL DEFAULT 'System',
  summary text NOT NULL,
  previous_values jsonb,
  new_values jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS booking_audit_logs_booking_created_idx
  ON public.booking_audit_logs (booking_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.format_minute_12h(p_minute integer)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_norm integer := ((p_minute % 1440) + 1440) % 1440;
  v_hour24 integer := v_norm / 60;
  v_min integer := v_norm % 60;
  v_suffix text := CASE WHEN v_hour24 >= 12 THEN 'PM' ELSE 'AM' END;
  v_hour12 integer := CASE WHEN v_hour24 % 12 = 0 THEN 12 ELSE v_hour24 % 12 END;
BEGIN
  RETURN v_hour12::text || ':' || lpad(v_min::text, 2, '0') || ' ' || v_suffix;
END;
$$;

CREATE OR REPLACE FUNCTION public.format_duration_label(p_minutes integer)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_hours numeric := p_minutes / 60.0;
BEGIN
  IF p_minutes = 60 THEN RETURN '1 Hour'; END IF;
  IF p_minutes % 60 = 0 THEN RETURN (p_minutes / 60)::text || ' Hours'; END IF;
  RETURN trim(to_char(v_hours, 'FM999990.9')) || ' Hours';
END;
$$;

-- Atomic customer booking creation: saves PENDING request AND locks all 30-minute
-- slot blocks inside a single transaction so simultaneous overlapping requests
-- cannot both succeed.
DROP FUNCTION IF EXISTS public.create_booking_request(text, text, text, date, integer, text, text, integer, integer, text, text, text, text, text, text, numeric, text, numeric, integer);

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
  p_estimated_total numeric DEFAULT 800,
  p_start_minute integer DEFAULT NULL,
  p_token_hash text DEFAULT NULL
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings;
  v_start_minute integer;
  v_half_hours integer;
  v_offset integer;
  v_slot_min integer;
  v_open_hr integer := 6;
  v_close_hr integer := 24;
  v_site_status text := 'open';
  v_booking_enabled boolean := true;
  v_turf_maintenance boolean := false;
BEGIN
  SELECT site_status, booking_enabled, opening_hour_24, closing_hour_24
  INTO v_site_status, v_booking_enabled, v_open_hr, v_close_hr
  FROM public.site_settings
  WHERE id = 1;

  IF v_site_status = 'closed' THEN
    RAISE EXCEPTION 'The venue website is currently closed for new bookings.' USING ERRCODE = 'P0001';
  END IF;

  IF NOT coalesce(v_booking_enabled, true) THEN
    RAISE EXCEPTION 'Online booking is temporarily disabled by Nexgen Admin.' USING ERRCODE = 'P0001';
  END IF;

  SELECT is_maintenance
  INTO v_turf_maintenance
  FROM public.turf_configs
  WHERE id = p_turf_id;

  IF coalesce(v_turf_maintenance, false) THEN
    RAISE EXCEPTION 'The selected turf is currently under maintenance and temporarily unavailable.' USING ERRCODE = 'P0001';
  END IF;

  IF p_selected_duration_minutes NOT IN (60, 120, 180, 240)
     OR p_effective_playing_minutes NOT IN (60, 120, 180, 240) THEN
    RAISE EXCEPTION 'Please select a valid duration (1, 2, 3, or 4 hours).' USING ERRCODE = 'P0001';
  END IF;

  v_start_minute := coalesce(p_start_minute, p_start_hour * 60);
  IF v_start_minute < coalesce(v_open_hr, 6) * 60
     OR v_start_minute % 30 <> 0
     OR v_start_minute + p_effective_playing_minutes > coalesce(v_close_hr, 24) * 60
     OR v_start_minute + p_effective_playing_minutes > 1440 THEN
    RAISE EXCEPTION 'Selected duration extends outside operating hours.' USING ERRCODE = 'P0001';
  END IF;

  v_half_hours := GREATEST(1, CEIL(p_effective_playing_minutes / 30.0)::integer);

  INSERT INTO public.bookings (
    reference_id,
    turf_id,
    turf_name,
    booking_date,
    start_hour,
    start_minute,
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
    status,
    management_token_hash
  ) VALUES (
    p_reference_id,
    p_turf_id,
    p_turf_name,
    p_booking_date,
    (v_start_minute / 60)::integer,
    v_start_minute,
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
    'pending',
    nullif(trim(coalesce(p_token_hash, '')), '')
  )
  RETURNING * INTO v_booking;

  BEGIN
    FOR v_offset IN 0..(v_half_hours - 1) LOOP
      v_slot_min := v_start_minute + v_offset * 30;
      INSERT INTO public.booked_slot_hours (
        booking_id,
        turf_id,
        booking_date,
        slot_hour,
        slot_minute,
        status,
        is_extension
      ) VALUES (
        v_booking.id,
        p_turf_id,
        p_booking_date,
        (v_slot_min / 60)::integer,
        v_slot_min,
        'pending',
        false
      );
    END LOOP;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Slot conflict: One or more time blocks in this range are already pending review or booked.'
        USING ERRCODE = '23505';
  END;

  INSERT INTO public.booking_audit_logs (
    booking_id,
    action,
    actor_type,
    actor_label,
    summary,
    previous_values,
    new_values
  ) VALUES (
    v_booking.id,
    'created',
    'customer',
    coalesce(nullif(trim(p_customer_name), ''), 'Customer'),
    'Submitted booking request (' || p_reference_id || ') for ' || p_turf_name || ' on ' || p_booking_date::text || ' (' || p_start_time || ' - ' || p_end_time || ').',
    NULL,
    jsonb_build_object(
      'status', 'pending',
      'start_time', p_start_time,
      'end_time', p_end_time,
      'playing_duration_label', p_playing_duration_label,
      'estimated_total', p_estimated_total
    )
  );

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
  v_start_minute integer;
  v_half_hours integer;
  v_offset integer;
  v_slot_min integer;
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

  v_start_minute := coalesce(v_booking.start_minute, v_booking.start_hour * 60);
  v_half_hours := GREATEST(1, CEIL(v_booking.effective_playing_minutes / 30.0)::integer);

  IF v_start_minute + v_booking.effective_playing_minutes > 1440 THEN
    RAISE EXCEPTION 'Invalid slot window extends past arena closing time (12:00 AM).' USING ERRCODE = 'P0001';
  END IF;

  -- Clean stale slot rows for this booking ID before inserting confirmed 30-min blocks
  DELETE FROM public.booked_slot_hours WHERE booking_id = p_booking_id;

  BEGIN
    FOR v_offset IN 0..(v_half_hours - 1) LOOP
      v_slot_min := v_start_minute + v_offset * 30;
      INSERT INTO public.booked_slot_hours (booking_id, turf_id, booking_date, slot_hour, slot_minute, status)
      VALUES (p_booking_id, v_booking.turf_id, v_booking.booking_date, (v_slot_min / 60)::integer, v_slot_min, 'confirmed');
    END LOOP;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Slot conflict: Another CONFIRMED booking already occupies one or more slots of this time window.'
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

  INSERT INTO public.booking_audit_logs (
    booking_id,
    action,
    actor_type,
    actor_label,
    summary,
    previous_values,
    new_values
  ) VALUES (
    v_booking.id,
    'admin_confirmed',
    'admin',
    'Admin',
    'Admin confirmed booking and locked slots (' || v_booking.start_time || ' - ' || v_booking.end_time || ').',
    jsonb_build_object('status', 'pending'),
    jsonb_build_object('status', 'confirmed')
  );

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

  INSERT INTO public.booking_audit_logs (
    booking_id,
    action,
    actor_type,
    actor_label,
    summary,
    previous_values,
    new_values
  ) VALUES (
    v_booking.id,
    'admin_rejected',
    'admin',
    'Admin',
    'Admin rejected pending request and released slots.' || CASE WHEN nullif(trim(p_reason), '') IS NOT NULL THEN ' Reason: ' || trim(p_reason) ELSE '' END,
    jsonb_build_object('status', 'pending'),
    jsonb_build_object('status', 'rejected')
  );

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
  v_prev_status text;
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

  v_prev_status := v_booking.status;

  IF v_booking.status NOT IN ('pending', 'confirmed', 'cancellation_requested') THEN
    RAISE EXCEPTION 'Booking is already %.', upper(v_booking.status) USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.booked_slot_hours WHERE booking_id = p_booking_id;

  UPDATE public.bookings
  SET
    status = 'cancelled',
    extension_status = CASE WHEN extension_status = 'pending' THEN 'rejected' ELSE extension_status END,
    extension_resolved_at = CASE WHEN extension_status = 'pending' THEN now() ELSE extension_resolved_at END,
    admin_notes = coalesce(nullif(trim(p_reason), ''), admin_notes),
    updated_at = now()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  INSERT INTO public.booking_audit_logs (
    booking_id,
    action,
    actor_type,
    actor_label,
    summary,
    previous_values,
    new_values
  ) VALUES (
    v_booking.id,
    'admin_cancelled',
    'admin',
    'Admin',
    'Admin cancelled booking and released all reserved slots.' || CASE WHEN nullif(trim(p_reason), '') IS NOT NULL THEN ' Reason: ' || trim(p_reason) ELSE '' END,
    jsonb_build_object('status', v_prev_status),
    jsonb_build_object('status', 'cancelled')
  );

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
  p_estimated_total numeric,
  p_start_minute integer DEFAULT NULL
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings;
  v_prev_booking public.bookings;
  v_start_minute integer;
  v_half_hours integer;
  v_offset integer;
  v_slot_min integer;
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

  v_prev_booking := v_booking;

  IF v_booking.status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'Only PENDING or CONFIRMED bookings can be rescheduled.' USING ERRCODE = 'P0001';
  END IF;

  v_start_minute := coalesce(p_start_minute, p_start_hour * 60);
  v_half_hours := GREATEST(1, CEIL(p_effective_playing_minutes / 30.0)::integer);
  IF v_start_minute + p_effective_playing_minutes > 1440 THEN
    RAISE EXCEPTION 'Rescheduled slot extends past closing time (12:00 AM).' USING ERRCODE = 'P0001';
  END IF;

  -- Lock new 30-min blocks atomically for both pending and confirmed bookings
  DELETE FROM public.booked_slot_hours WHERE booking_id = p_booking_id;
  BEGIN
    FOR v_offset IN 0..(v_half_hours - 1) LOOP
      v_slot_min := v_start_minute + v_offset * 30;
      INSERT INTO public.booked_slot_hours (
        booking_id, turf_id, booking_date, slot_hour, slot_minute, status, is_extension, expires_at, block_kind
      ) VALUES (
        p_booking_id,
        p_turf_id,
        p_booking_date,
        (v_slot_min / 60)::integer,
        v_slot_min,
        v_booking.status,
        false,
        v_booking.reservation_expires_at,
        CASE
          WHEN v_booking.booking_source = 'offline' THEN 'offline'
          WHEN v_booking.booking_source = 'admin_block' THEN 'admin_block'
          ELSE 'booking'
        END
      );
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
    start_hour = (v_start_minute / 60)::integer,
    start_minute = v_start_minute,
    start_time = p_start_time,
    end_time = p_end_time,
    selected_duration_minutes = p_selected_duration_minutes,
    effective_playing_minutes = p_effective_playing_minutes,
    playing_duration_label = p_playing_duration_label,
    pricing_tier = p_pricing_tier,
    hourly_rate = p_hourly_rate,
    applied_offer = p_applied_offer,
    estimated_total = p_estimated_total,
    extension_status = CASE WHEN extension_status = 'pending' THEN 'rejected' ELSE extension_status END,
    extension_resolved_at = CASE WHEN extension_status = 'pending' THEN now() ELSE extension_resolved_at END,
    updated_at = now()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  INSERT INTO public.booking_audit_logs (
    booking_id,
    action,
    actor_type,
    actor_label,
    summary,
    previous_values,
    new_values
  ) VALUES (
    v_booking.id,
    'admin_rescheduled',
    'admin',
    'Admin',
    'Admin rescheduled booking from ' || v_prev_booking.turf_name || ' (' || v_prev_booking.booking_date::text || ' ' || v_prev_booking.start_time || '-' || v_prev_booking.end_time || ') to ' || p_turf_name || ' (' || p_booking_date::text || ' ' || p_start_time || '-' || p_end_time || ').',
    jsonb_build_object(
      'turf_id', v_prev_booking.turf_id,
      'booking_date', v_prev_booking.booking_date,
      'start_time', v_prev_booking.start_time,
      'end_time', v_prev_booking.end_time,
      'estimated_total', v_prev_booking.estimated_total
    ),
    jsonb_build_object(
      'turf_id', p_turf_id,
      'booking_date', p_booking_date,
      'start_time', p_start_time,
      'end_time', p_end_time,
      'estimated_total', p_estimated_total
    )
  );

  RETURN v_booking;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5B. Admin Cancellation & Extension Approval RPCs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_approve_cancellation(p_booking_id bigint, p_reason text DEFAULT NULL)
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

  IF v_booking.status <> 'cancellation_requested' THEN
    RAISE EXCEPTION 'Only CANCELLATION REQUESTED bookings can be approved for cancellation (current status: %).', upper(v_booking.status)
      USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.booked_slot_hours WHERE booking_id = p_booking_id;

  UPDATE public.bookings
  SET
    status = 'cancelled',
    extension_status = CASE WHEN extension_status = 'pending' THEN 'rejected' ELSE extension_status END,
    extension_resolved_at = CASE WHEN extension_status = 'pending' THEN now() ELSE extension_resolved_at END,
    admin_notes = coalesce(nullif(trim(p_reason), ''), admin_notes),
    updated_at = now()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  INSERT INTO public.booking_audit_logs (
    booking_id,
    action,
    actor_type,
    actor_label,
    summary,
    previous_values,
    new_values
  ) VALUES (
    v_booking.id,
    'admin_approved_cancellation',
    'admin',
    'Admin',
    'Admin approved cancellation request and released reserved slots.' || CASE WHEN nullif(trim(p_reason), '') IS NOT NULL THEN ' Note: ' || trim(p_reason) ELSE '' END,
    jsonb_build_object('status', 'cancellation_requested'),
    jsonb_build_object('status', 'cancelled')
  );

  RETURN v_booking;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reject_cancellation(p_booking_id bigint, p_reason text DEFAULT NULL)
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

  IF v_booking.status <> 'cancellation_requested' THEN
    RAISE EXCEPTION 'Only CANCELLATION REQUESTED bookings can be restored to confirmed.' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.bookings
  SET
    status = 'confirmed',
    admin_notes = coalesce(nullif(trim(p_reason), ''), admin_notes),
    updated_at = now()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  INSERT INTO public.booking_audit_logs (
    booking_id,
    action,
    actor_type,
    actor_label,
    summary,
    previous_values,
    new_values
  ) VALUES (
    v_booking.id,
    'admin_rejected_cancellation',
    'admin',
    'Admin',
    'Admin rejected cancellation request and restored CONFIRMED booking (slots kept blocked).' || CASE WHEN nullif(trim(p_reason), '') IS NOT NULL THEN ' Reason: ' || trim(p_reason) ELSE '' END,
    jsonb_build_object('status', 'cancellation_requested'),
    jsonb_build_object('status', 'confirmed')
  );

  RETURN v_booking;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_approve_extension(p_booking_id bigint)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings;
  v_prev public.bookings;
  v_new_selected_mins integer;
  v_new_playing_mins integer;
  v_new_duration_label text;
  v_new_total numeric;
  v_ext_start integer;
  v_half_hours integer;
  v_offset integer;
  v_slot_min integer;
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

  IF v_booking.status <> 'confirmed' OR v_booking.extension_status <> 'pending' OR v_booking.extension_minutes IS NULL THEN
    RAISE EXCEPTION 'No pending extension request exists for this booking.' USING ERRCODE = 'P0001';
  END IF;

  v_prev := v_booking;
  v_ext_start := coalesce(v_booking.extension_start_minute, coalesce(v_booking.start_minute, v_booking.start_hour * 60) + v_booking.effective_playing_minutes);
  v_half_hours := GREATEST(1, CEIL(v_booking.extension_minutes / 30.0)::integer);

  -- Promote pending extension locks if present, or lock atomically if missing
  UPDATE public.booked_slot_hours
  SET status = 'confirmed', is_extension = false
  WHERE booking_id = p_booking_id
    AND is_extension = true;

  BEGIN
    FOR v_offset IN 0..(v_half_hours - 1) LOOP
      v_slot_min := v_ext_start + v_offset * 30;
      IF NOT EXISTS (
        SELECT 1 FROM public.booked_slot_hours
        WHERE booking_id = p_booking_id
          AND turf_id = v_booking.turf_id
          AND booking_date = v_booking.booking_date
          AND slot_minute = v_slot_min
          AND status = 'confirmed'
      ) THEN
        INSERT INTO public.booked_slot_hours (
          booking_id, turf_id, booking_date, slot_hour, slot_minute, status, is_extension
        ) VALUES (
          p_booking_id, v_booking.turf_id, v_booking.booking_date, (v_slot_min / 60)::integer, v_slot_min, 'confirmed', false
        );
      END IF;
    END LOOP;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Extension slot conflict: Another booking occupies the extension window.' USING ERRCODE = '23505';
  END;

  v_new_selected_mins := v_booking.selected_duration_minutes + v_booking.extension_minutes;
  v_new_playing_mins := v_booking.effective_playing_minutes + v_booking.extension_minutes;
  v_new_duration_label := public.format_duration_label(v_new_playing_mins);
  v_new_total := coalesce(v_booking.estimated_total, 0) + coalesce(v_booking.extension_charge, 0);

  UPDATE public.bookings
  SET
    end_time = coalesce(v_booking.extension_end_time, public.format_minute_12h(v_ext_start + v_booking.extension_minutes)),
    selected_duration_minutes = v_new_selected_mins,
    effective_playing_minutes = v_new_playing_mins,
    playing_duration_label = v_new_duration_label,
    estimated_total = v_new_total,
    extension_status = 'approved',
    extension_resolved_at = now(),
    updated_at = now()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  INSERT INTO public.booking_audit_logs (
    booking_id,
    action,
    actor_type,
    actor_label,
    summary,
    previous_values,
    new_values
  ) VALUES (
    v_booking.id,
    'admin_approved_extension',
    'admin',
    'Admin',
    'Admin approved +' || public.format_duration_label(v_prev.extension_minutes) || ' extension. New time: ' || v_prev.start_time || ' - ' || v_booking.end_time || ' (Total ₹' || v_new_total::text || ').',
    jsonb_build_object(
      'end_time', v_prev.end_time,
      'effective_playing_minutes', v_prev.effective_playing_minutes,
      'playing_duration_label', v_prev.playing_duration_label,
      'estimated_total', v_prev.estimated_total
    ),
    jsonb_build_object(
      'end_time', v_booking.end_time,
      'effective_playing_minutes', v_booking.effective_playing_minutes,
      'playing_duration_label', v_booking.playing_duration_label,
      'estimated_total', v_booking.estimated_total,
      'extension_minutes', v_prev.extension_minutes,
      'extension_charge', v_prev.extension_charge
    )
  );

  RETURN v_booking;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reject_extension(p_booking_id bigint, p_reason text DEFAULT NULL)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings;
  v_prev public.bookings;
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

  IF v_booking.extension_status <> 'pending' THEN
    RAISE EXCEPTION 'No pending extension request exists for this booking.' USING ERRCODE = 'P0001';
  END IF;

  v_prev := v_booking;

  DELETE FROM public.booked_slot_hours
  WHERE booking_id = p_booking_id
    AND is_extension = true;

  UPDATE public.bookings
  SET
    extension_status = 'rejected',
    extension_resolved_at = now(),
    admin_notes = coalesce(nullif(trim(p_reason), ''), admin_notes),
    updated_at = now()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  INSERT INTO public.booking_audit_logs (
    booking_id,
    action,
    actor_type,
    actor_label,
    summary,
    previous_values,
    new_values
  ) VALUES (
    v_booking.id,
    'admin_rejected_extension',
    'admin',
    'Admin',
    'Admin rejected +' || coalesce(public.format_duration_label(v_prev.extension_minutes), 'extension') || ' request and released temporary extension slots. Original booking unchanged.' || CASE WHEN nullif(trim(p_reason), '') IS NOT NULL THEN ' Reason: ' || trim(p_reason) ELSE '' END,
    jsonb_build_object(
      'extension_status', 'pending',
      'extension_end_time', v_prev.extension_end_time,
      'extension_charge', v_prev.extension_charge
    ),
    jsonb_build_object(
      'extension_status', 'rejected',
      'end_time', v_booking.end_time,
      'estimated_total', v_booking.estimated_total
    )
  );

  RETURN v_booking;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5C. Customer Self-Service Token RPCs (SHA-256 Token Verified, Zero PII Leak)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_booking_by_token(p_token_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings;
  v_logs jsonb;
BEGIN
  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE management_token_hash = p_token_hash
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', l.id,
        'booking_id', l.booking_id,
        'action', l.action,
        'actor_type', l.actor_type,
        'actor_label', l.actor_label,
        'summary', l.summary,
        'previous_values', l.previous_values,
        'new_values', l.new_values,
        'created_at', l.created_at
      )
      ORDER BY l.created_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_logs
  FROM public.booking_audit_logs l
  WHERE l.booking_id = v_booking.id;

  RETURN jsonb_build_object(
    'booking',
    jsonb_build_object(
      'id', v_booking.id,
      'reference_id', v_booking.reference_id,
      'turf_id', v_booking.turf_id,
      'turf_name', v_booking.turf_name,
      'booking_date', v_booking.booking_date,
      'start_hour', v_booking.start_hour,
      'start_minute', coalesce(v_booking.start_minute, v_booking.start_hour * 60),
      'start_time', v_booking.start_time,
      'end_time', v_booking.end_time,
      'selected_duration_minutes', v_booking.selected_duration_minutes,
      'effective_playing_minutes', v_booking.effective_playing_minutes,
      'playing_duration_label', v_booking.playing_duration_label,
      'customer_name', v_booking.customer_name,
      'customer_phone', v_booking.customer_phone,
      'player_count', v_booking.player_count,
      'special_requests', v_booking.special_requests,
      'pricing_tier', v_booking.pricing_tier,
      'hourly_rate', v_booking.hourly_rate,
      'applied_offer', v_booking.applied_offer,
      'estimated_total', v_booking.estimated_total,
      'status', v_booking.status,
      'cancellation_reason', v_booking.cancellation_reason,
      'cancellation_requested_at', v_booking.cancellation_requested_at,
      'extension_status', v_booking.extension_status,
      'extension_minutes', v_booking.extension_minutes,
      'extension_start_minute', v_booking.extension_start_minute,
      'extension_end_time', v_booking.extension_end_time,
      'extension_charge', v_booking.extension_charge,
      'extension_requested_at', v_booking.extension_requested_at,
      'extension_resolved_at', v_booking.extension_resolved_at,
      'admin_notes', v_booking.admin_notes,
      'created_at', v_booking.created_at,
      'updated_at', v_booking.updated_at,
      'confirmed_at', v_booking.confirmed_at
    ),
    'auditLogs',
    v_logs
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.customer_cancel_pending_by_token(
  p_token_hash text,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings;
BEGIN
  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid or expired booking management token.' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE management_token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found for this management token.' USING ERRCODE = 'P0002';
  END IF;

  IF v_booking.status <> 'pending' THEN
    RAISE EXCEPTION 'Immediate cancellation is only available for PENDING requests. Confirmed bookings require a cancellation request.' USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.booked_slot_hours WHERE booking_id = v_booking.id;

  UPDATE public.bookings
  SET
    status = 'cancelled',
    cancellation_reason = nullif(trim(p_reason), ''),
    cancellation_requested_at = now(),
    updated_at = now()
  WHERE id = v_booking.id;

  INSERT INTO public.booking_audit_logs (
    booking_id,
    action,
    actor_type,
    actor_label,
    summary,
    previous_values,
    new_values
  ) VALUES (
    v_booking.id,
    'customer_cancelled_pending',
    'customer',
    v_booking.customer_name,
    'Customer cancelled pending booking request and released temporarily held slots.' || CASE WHEN nullif(trim(p_reason), '') IS NOT NULL THEN ' Reason: ' || trim(p_reason) ELSE '' END,
    jsonb_build_object('status', 'pending'),
    jsonb_build_object('status', 'cancelled')
  );

  RETURN public.get_booking_by_token(p_token_hash);
END;
$$;

CREATE OR REPLACE FUNCTION public.customer_request_cancellation_by_token(
  p_token_hash text,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings;
BEGIN
  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid or expired booking management token.' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE management_token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found for this management token.' USING ERRCODE = 'P0002';
  END IF;

  IF v_booking.status <> 'confirmed' THEN
    RAISE EXCEPTION 'Cancellation requests can only be submitted for CONFIRMED bookings.' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.bookings
  SET
    status = 'cancellation_requested',
    cancellation_reason = nullif(trim(p_reason), ''),
    cancellation_requested_at = now(),
    updated_at = now()
  WHERE id = v_booking.id;

  INSERT INTO public.booking_audit_logs (
    booking_id,
    action,
    actor_type,
    actor_label,
    summary,
    previous_values,
    new_values
  ) VALUES (
    v_booking.id,
    'customer_requested_cancellation',
    'customer',
    v_booking.customer_name,
    'Customer requested cancellation for confirmed booking. Confirmed slots remain blocked pending admin approval.' || CASE WHEN nullif(trim(p_reason), '') IS NOT NULL THEN ' Reason: ' || trim(p_reason) ELSE '' END,
    jsonb_build_object('status', 'confirmed'),
    jsonb_build_object('status', 'cancellation_requested')
  );

  RETURN public.get_booking_by_token(p_token_hash);
END;
$$;

CREATE OR REPLACE FUNCTION public.customer_request_extension_by_token(
  p_token_hash text,
  p_extension_minutes integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings;
  v_open_hr integer := 6;
  v_close_hr integer := 24;
  v_site_status text := 'open';
  v_booking_enabled boolean := true;
  v_weekday_rate integer;
  v_weekend_rate integer;
  v_turf_maintenance boolean := false;
  v_is_weekend boolean;
  v_rate integer;
  v_ext_start integer;
  v_ext_end integer;
  v_ext_end_label text;
  v_ext_charge numeric;
  v_half_hours integer;
  v_offset integer;
  v_slot_min integer;
BEGIN
  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid or expired booking management token.' USING ERRCODE = 'P0002';
  END IF;

  IF p_extension_minutes NOT IN (60, 120) THEN
    RAISE EXCEPTION 'Extension duration must be 1 Hour (60 mins) or 2 Hours (120 mins).' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE management_token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found for this management token.' USING ERRCODE = 'P0002';
  END IF;

  IF v_booking.status <> 'confirmed' THEN
    RAISE EXCEPTION 'Only CONFIRMED bookings can request an extension.' USING ERRCODE = 'P0001';
  END IF;

  IF v_booking.extension_status = 'pending' THEN
    RAISE EXCEPTION 'An extension request is already awaiting admin approval for this booking.' USING ERRCODE = 'P0001';
  END IF;

  SELECT site_status, booking_enabled, opening_hour_24, closing_hour_24
  INTO v_site_status, v_booking_enabled, v_open_hr, v_close_hr
  FROM public.site_settings
  WHERE id = 1;

  IF v_site_status = 'closed' OR NOT coalesce(v_booking_enabled, true) THEN
    RAISE EXCEPTION 'Booking changes are temporarily unavailable right now.' USING ERRCODE = 'P0001';
  END IF;

  SELECT weekday_rate, weekend_rate, is_maintenance
  INTO v_weekday_rate, v_weekend_rate, v_turf_maintenance
  FROM public.turf_configs
  WHERE id = v_booking.turf_id;

  IF NOT FOUND THEN
    v_weekday_rate := CASE WHEN v_booking.turf_id = 'turf-1' THEN 800 ELSE 600 END;
    v_weekend_rate := CASE WHEN v_booking.turf_id = 'turf-1' THEN 1000 ELSE 700 END;
    v_turf_maintenance := false;
  END IF;

  IF coalesce(v_turf_maintenance, false) THEN
    RAISE EXCEPTION 'This turf is currently marked under maintenance and cannot be extended.' USING ERRCODE = 'P0001';
  END IF;

  v_ext_start := coalesce(v_booking.start_minute, v_booking.start_hour * 60) + v_booking.effective_playing_minutes;
  v_ext_end := v_ext_start + p_extension_minutes;

  IF v_ext_start % 30 <> 0
     OR v_ext_start < coalesce(v_open_hr, 6) * 60
     OR v_ext_end > coalesce(v_close_hr, 24) * 60
     OR v_ext_end > 1440 THEN
    RAISE EXCEPTION 'Requested extension extends outside arena operating hours.' USING ERRCODE = 'P0001';
  END IF;

  v_is_weekend := EXTRACT(ISODOW FROM v_booking.booking_date) IN (6, 7);
  v_rate := CASE WHEN v_is_weekend THEN v_weekend_rate ELSE v_weekday_rate END;
  v_ext_charge := ROUND((v_rate * (p_extension_minutes / 60.0))::numeric, 2);
  v_ext_end_label := public.format_minute_12h(v_ext_end);
  v_half_hours := GREATEST(1, CEIL(p_extension_minutes / 30.0)::integer);

  -- Atomically reserve extension slots without modifying the original confirmed booking
  BEGIN
    FOR v_offset IN 0..(v_half_hours - 1) LOOP
      v_slot_min := v_ext_start + v_offset * 30;
      INSERT INTO public.booked_slot_hours (
        booking_id,
        turf_id,
        booking_date,
        slot_hour,
        slot_minute,
        status,
        is_extension
      ) VALUES (
        v_booking.id,
        v_booking.turf_id,
        v_booking.booking_date,
        (v_slot_min / 60)::integer,
        v_slot_min,
        'pending',
        true
      );
    END LOOP;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Requested extension time is unavailable because one or more consecutive slots are already pending or booked.'
        USING ERRCODE = '23505';
  END;

  UPDATE public.bookings
  SET
    extension_status = 'pending',
    extension_minutes = p_extension_minutes,
    extension_start_minute = v_ext_start,
    extension_end_time = v_ext_end_label,
    extension_charge = v_ext_charge,
    extension_requested_at = now(),
    extension_resolved_at = NULL,
    updated_at = now()
  WHERE id = v_booking.id;

  INSERT INTO public.booking_audit_logs (
    booking_id,
    action,
    actor_type,
    actor_label,
    summary,
    previous_values,
    new_values
  ) VALUES (
    v_booking.id,
    'customer_requested_extension',
    'customer',
    v_booking.customer_name,
    'Customer requested +' || public.format_duration_label(p_extension_minutes) || ' extension (' || v_booking.end_time || ' - ' || v_ext_end_label || ', +₹' || v_ext_charge::text || '). Temporary extension slots held pending admin approval.',
    jsonb_build_object(
      'end_time', v_booking.end_time,
      'estimated_total', v_booking.estimated_total
    ),
    jsonb_build_object(
      'extension_status', 'pending',
      'extension_minutes', p_extension_minutes,
      'extension_end_time', v_ext_end_label,
      'extension_charge', v_ext_charge
    )
  );

  RETURN public.get_booking_by_token(p_token_hash);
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
GRANT SELECT (turf_id, booking_date, slot_hour, slot_minute, status, expires_at, block_kind) ON public.booked_slot_hours TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.booked_slot_hours TO authenticated;

REVOKE ALL ON public.booking_audit_logs FROM anon;
GRANT SELECT, INSERT ON public.booking_audit_logs TO authenticated;

DROP FUNCTION IF EXISTS public.create_booking_request(text, text, text, date, integer, text, text, integer, integer, text, text, text, text, text, text, numeric, text, numeric, integer, text);

REVOKE ALL ON FUNCTION public.get_booking_by_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_booking_by_token(text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.customer_cancel_pending_by_token(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_cancel_pending_by_token(text, text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.customer_request_cancellation_by_token(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_request_cancellation_by_token(text, text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.customer_request_extension_by_token(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_request_extension_by_token(text, integer) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.admin_confirm_booking(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_confirm_booking(bigint) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_reject_booking(bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reject_booking(bigint, text) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_cancel_booking(bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_cancel_booking(bigint, text) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_reschedule_booking(bigint, text, text, date, integer, text, text, integer, integer, text, text, numeric, text, numeric, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reschedule_booking(bigint, text, text, date, integer, text, text, integer, integer, text, text, numeric, text, numeric, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_approve_cancellation(bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_approve_cancellation(bigint, text) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_reject_cancellation(bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reject_cancellation(bigint, text) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_approve_extension(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_approve_extension(bigint) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_reject_extension(bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reject_extension(bigint, text) TO authenticated;

ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booked_slot_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins view booking audit logs" ON public.booking_audit_logs;
CREATE POLICY "Admins view booking audit logs"
  ON public.booking_audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins insert booking audit logs" ON public.booking_audit_logs;
CREATE POLICY "Admins insert booking audit logs"
  ON public.booking_audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

-- Bookings RLS
DROP POLICY IF EXISTS "Public can submit booking requests" ON public.bookings;
DROP POLICY IF EXISTS "Public can submit pending booking requests" ON public.bookings;
CREATE POLICY "Public can submit pending booking requests"
  ON public.bookings
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (booking_source = 'online' AND status IN ('reserved', 'pending') AND confirmed_at IS NULL AND confirmed_by IS NULL);

DROP POLICY IF EXISTS "Admins can insert offline or blocked bookings" ON public.bookings;
CREATE POLICY "Admins can insert offline or blocked bookings"
  ON public.bookings
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin() AND booking_source IN ('offline', 'admin_block'));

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
  USING (status IN ('pending', 'confirmed') OR (status = 'reserved' AND (expires_at IS NULL OR expires_at > now())));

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
-- 7. Website Control Panel Tables (Settings, Turfs, Offers, Content, Gallery)
-- ============================================================================

-- 7A. Site Settings (Singleton Row id = 1)
CREATE TABLE IF NOT EXISTS public.site_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  site_status text NOT NULL DEFAULT 'open' CHECK (site_status IN ('open', 'closed')),
  booking_enabled boolean NOT NULL DEFAULT true,
  opening_hour_24 integer NOT NULL DEFAULT 6 CHECK (opening_hour_24 >= 0 AND opening_hour_24 <= 22),
  closing_hour_24 integer NOT NULL DEFAULT 24 CHECK (closing_hour_24 > opening_hour_24 AND closing_hour_24 <= 24),
  announcement_text text NOT NULL DEFAULT '',
  contact_phone_display text NOT NULL DEFAULT '+91 6303-423885',
  contact_phone_raw text NOT NULL DEFAULT '916303423885',
  whatsapp_number text NOT NULL DEFAULT '916303423885',
  contact_email text NOT NULL DEFAULT 'Nexgenboxcricket@gmail.com',
  google_maps_url text NOT NULL DEFAULT 'https://maps.app.goo.gl/aASYJATpP8TwpuxX9',
  opening_hours_display text NOT NULL DEFAULT '06:00 AM – 12:00 AM Daily',
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

INSERT INTO public.site_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 7B. Turf Configurations & Confirmed Weekday/Weekend Pricing
CREATE TABLE IF NOT EXISTS public.turf_configs (
  id text PRIMARY KEY CHECK (id IN ('turf-1', 'turf-2')),
  code text NOT NULL,
  name text NOT NULL,
  description text NOT NULL,
  capacity_label text NOT NULL,
  surface_type text NOT NULL,
  weekday_rate integer NOT NULL CHECK (weekday_rate >= 100 AND weekday_rate <= 50000),
  weekend_rate integer NOT NULL CHECK (weekend_rate >= 100 AND weekend_rate <= 50000),
  allowed_durations integer[] NOT NULL DEFAULT ARRAY[60, 120, 180, 240],
  is_maintenance boolean NOT NULL DEFAULT false,
  maintenance_note text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

INSERT INTO public.turf_configs (
  id, code, name, description, capacity_label, surface_type,
  weekday_rate, weekend_rate, allowed_durations, is_maintenance
) VALUES
(
  'turf-1',
  'TURF 1',
  'Big Turf',
  'Our flagship full-size indoor box cricket enclosure designed for larger squads, competitive leagues, and high-intensity weekend rivalries.',
  'Larger Squads & Tournaments',
  'Pro-Bounce Championship Turf',
  800,
  1000,
  ARRAY[60, 120, 180, 240],
  false
),
(
  'turf-2',
  'TURF 2',
  'Small Turf',
  'Dedicated second indoor cricket turf tailored for quick evening overs, small-group matches, and focused net rivalries.',
  'Small Groups & Casual Matches',
  'High-Density Cricket Turf',
  600,
  700,
  ARRAY[60, 120, 180, 240],
  false
)
ON CONFLICT (id) DO NOTHING;

-- 7C. Promotional Offers (Morning Special seeded & editable)
CREATE TABLE IF NOT EXISTS public.offers (
  id text PRIMARY KEY,
  title text NOT NULL,
  badge text NOT NULL DEFAULT 'SPECIAL OFFER',
  description text NOT NULL DEFAULT '',
  applicable_turf text NOT NULL DEFAULT 'both' CHECK (applicable_turf IN ('both', 'turf-1', 'turf-2')),
  applicable_days text NOT NULL DEFAULT 'everyday' CHECK (applicable_days IN ('everyday', 'weekday', 'weekend')),
  start_hour_24 integer NOT NULL DEFAULT 9 CHECK (start_hour_24 >= 0 AND start_hour_24 <= 23),
  end_hour_24 integer NOT NULL DEFAULT 15 CHECK (end_hour_24 > start_hour_24 AND end_hour_24 <= 24),
  start_date date,
  expiry_date date,
  eligible_durations integer[] NOT NULL DEFAULT ARRAY[60, 120],
  rule_type text NOT NULL DEFAULT 'bonus_play_duration' CHECK (rule_type IN ('bonus_play_duration', 'percent_off', 'flat_off')),
  bonus_playing_minutes integer,
  discount_percent numeric(5, 2),
  discount_flat integer,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.offers (
  id, title, badge, description, applicable_turf, applicable_days,
  start_hour_24, end_hour_24, eligible_durations, rule_type,
  bonus_playing_minutes, is_active, sort_order
) VALUES (
  'morning-special',
  'Morning Special — Book 1 Hour, Play 2 Hours',
  'MORNING SPECIAL',
  'Book 1 hour between 9:00 AM and 3:00 PM on any day and play 2 full hours at the applicable 1-hour weekday or weekend rate.',
  'both',
  'everyday',
  9,
  15,
  ARRAY[60, 120],
  'bonus_play_duration',
  120,
  true,
  1
)
ON CONFLICT (id) DO NOTHING;

-- 7D. Website Content (Hero + About)
CREATE TABLE IF NOT EXISTS public.site_content (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  hero_heading text NOT NULL DEFAULT 'YOUR GAME. YOUR TURF. YOUR RULES.',
  hero_description text NOT NULL DEFAULT 'Book your match. Bring your squad. Own the pitch.',
  hero_primary_cta text NOT NULL DEFAULT 'BOOK YOUR TURF',
  hero_secondary_cta text NOT NULL DEFAULT 'EXPLORE OUR TURFS',
  about_heading text NOT NULL DEFAULT 'MORE THAN JUST A TURF.',
  about_description text NOT NULL DEFAULT 'Built for players who value true bounce, crisp overhead lighting, and hassle-free slot booking.',
  about_supporting_content text NOT NULL DEFAULT 'Nexgen Box Cricket operates two independent indoor turfs (Big Turf & Small Turf) with bright floodlights, perimeter netting, and sideline dugout seating.',
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

INSERT INTO public.site_content (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 7E. Dynamic Gallery Items (Metadata + Supabase Storage paths)
CREATE TABLE IF NOT EXISTS public.gallery_items (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'Cricket Matches' CHECK (category IN ('Turf 1', 'Turf 2', 'Cricket Matches', 'Events', 'Facilities')),
  image_url text NOT NULL,
  storage_path text,
  alt_text text NOT NULL DEFAULT 'Nexgen Box Cricket venue photo',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.gallery_items (title, category, image_url, storage_path, alt_text, sort_order, is_active)
SELECT v.title, v.category, v.image_url, NULL, v.alt_text, v.sort_order, true
FROM (VALUES
  ('Floodlit Pitch Center', 'Turf 1', '/images/hero-arena.webp', 'Wide floodlit indoor box cricket arena at Nexgen', 1),
  ('Big Turf (Turf 1) Enclosure', 'Turf 1', '/images/turf-1.webp', 'Big Turf (Turf 1) pitch with sideline seating benches', 2),
  ('Small Turf (Turf 2) Bowler''s View', 'Turf 2', '/images/turf-2.webp', 'Small Turf (Turf 2) viewed down the wicket line', 3),
  ('Match Play — In the Spotlight', 'Cricket Matches', '/images/editorial-batsman.webp', 'Cricketer with bat under stadium floodlights', 4),
  ('Crease & Stumps Detail', 'Cricket Matches', '/images/stumps-detail.webp', 'Timber stumps set along the white crease on artificial turf', 5),
  ('Evening Squad Session', 'Events', '/images/hero-arena.webp', 'Evening match under overhead LED lights', 6)
) AS v(title, category, image_url, alt_text, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.gallery_items LIMIT 1);

-- 7F. Grants & RLS for Control Panel Tables
GRANT SELECT ON public.site_settings, public.turf_configs, public.offers, public.site_content, public.gallery_items TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.site_settings, public.turf_configs, public.offers, public.site_content, public.gallery_items TO authenticated;

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.turf_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read site settings" ON public.site_settings;
CREATE POLICY "Public can read site settings" ON public.site_settings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Only admins manage site settings" ON public.site_settings;
CREATE POLICY "Only admins manage site settings" ON public.site_settings FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read turf configs" ON public.turf_configs;
CREATE POLICY "Public can read turf configs" ON public.turf_configs FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Only admins manage turf configs" ON public.turf_configs;
CREATE POLICY "Only admins manage turf configs" ON public.turf_configs FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read offers" ON public.offers;
CREATE POLICY "Public can read offers" ON public.offers FOR SELECT TO anon, authenticated USING (is_active = true OR public.is_admin());
DROP POLICY IF EXISTS "Only admins manage offers" ON public.offers;
CREATE POLICY "Only admins manage offers" ON public.offers FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read site content" ON public.site_content;
CREATE POLICY "Public can read site content" ON public.site_content FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Only admins manage site content" ON public.site_content;
CREATE POLICY "Only admins manage site content" ON public.site_content FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read gallery items" ON public.gallery_items;
CREATE POLICY "Public can read gallery items" ON public.gallery_items FOR SELECT TO anon, authenticated USING (is_active = true OR public.is_admin());
DROP POLICY IF EXISTS "Only admins manage gallery items" ON public.gallery_items;
CREATE POLICY "Only admins manage gallery items" ON public.gallery_items FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- 8. Supabase Storage Bucket (`gallery`) + Admin-Only Write Policies
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('gallery', 'gallery', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public read gallery images" ON storage.objects;
CREATE POLICY "Public read gallery images"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'gallery');

DROP POLICY IF EXISTS "Only admins upload gallery images" ON storage.objects;
CREATE POLICY "Only admins upload gallery images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'gallery' AND public.is_admin());

DROP POLICY IF EXISTS "Only admins update gallery images" ON storage.objects;
CREATE POLICY "Only admins update gallery images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'gallery' AND public.is_admin())
  WITH CHECK (bucket_id = 'gallery' AND public.is_admin());

DROP POLICY IF EXISTS "Only admins delete gallery images" ON storage.objects;
CREATE POLICY "Only admins delete gallery images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'gallery' AND public.is_admin());

-- ============================================================================
-- 9. Automated Booking Reservations, Payment Prep & Offline Slot Management
-- (Matches supabase/migrations/20261216_automated_booking_and_offline_slots.sql)
-- ============================================================================
-- Note: Legacy trusting create_booking_request is replaced by authoritative
-- server-priced create_booking_reservation, release_expired_reservations,
-- get_public_slot_availability, process_booking_payment_event, and
-- admin_create_offline_booking. See supabase/migrations/20261216_automated_booking_and_offline_slots.sql.

-- ============================================================================
-- FIRST ADMIN SETUP (Run after creating your user in Authentication -> Users)
-- Replace the email below with your exact admin login email:
-- INSERT INTO public.admin_users (email) VALUES ('Nexgenboxcricket@gmail.com') ON CONFLICT DO NOTHING;
-- ============================================================================
