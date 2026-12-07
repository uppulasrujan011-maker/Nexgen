-- ============================================================================
-- NEXGEN BOX CRICKET — Supabase Postgres Schema & RLS Policies
-- ============================================================================
-- Run this SQL in your Supabase project's SQL Editor (Dashboard -> SQL Editor).
-- Designed with:
-- 1. Zero PII exposure to public/anonymous visitors (booked_slot_hours table)
-- 2. Partial unique index preventing overlapping multi-hour double bookings
-- 3. Idempotent constraints and RLS enabled on all public tables
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.bookings (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reference_id text NOT NULL,
  turf_id text NOT NULL,
  booking_date date NOT NULL,
  start_hour integer NOT NULL,
  selected_duration_minutes integer NOT NULL,
  effective_playing_minutes integer NOT NULL,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  player_count text,
  special_requests text,
  pricing_tier text NOT NULL,
  applied_offer text,
  estimated_total numeric(10, 2),
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Idempotent constraints for public.bookings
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
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_selected_duration_check CHECK (selected_duration_minutes IN (60, 90, 120));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_effective_playing_check' AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_effective_playing_check CHECK (effective_playing_minutes IN (60, 90, 120));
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
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_status_check CHECK (status IN ('pending', 'confirmed', 'cancelled'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS bookings_turf_date_idx ON public.bookings (turf_id, booking_date);
CREATE INDEX IF NOT EXISTS bookings_created_at_idx ON public.bookings (created_at DESC);

-- Public-safe slot availability table (no customer names or phone numbers)
CREATE TABLE IF NOT EXISTS public.booked_slot_hours (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id bigint NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  turf_id text NOT NULL,
  booking_date date NOT NULL,
  slot_hour integer NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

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
    ALTER TABLE public.booked_slot_hours ADD CONSTRAINT booked_slot_hours_status_check CHECK (status IN ('pending', 'confirmed', 'cancelled'));
  END IF;
END $$;

-- Partial unique index: prevents double-booking active hours, allows rebooking cancelled slots
CREATE UNIQUE INDEX IF NOT EXISTS booked_slot_hours_active_uniq
  ON public.booked_slot_hours (turf_id, booking_date, slot_hour)
  WHERE status <> 'cancelled';

CREATE INDEX IF NOT EXISTS booked_slot_hours_lookup_idx
  ON public.booked_slot_hours (turf_id, booking_date)
  WHERE status <> 'cancelled';

-- Sync trigger (SECURITY INVOKER — runs with caller privileges & respects RLS)
CREATE OR REPLACE FUNCTION public.sync_booking_slot_hours()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  hours_needed integer;
  offset_hr integer;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'cancelled' THEN
      hours_needed := GREATEST(1, CEIL(NEW.effective_playing_minutes / 60.0)::integer);
      FOR offset_hr IN 0..(hours_needed - 1) LOOP
        IF NEW.start_hour + offset_hr <= 23 THEN
          INSERT INTO public.booked_slot_hours (booking_id, turf_id, booking_date, slot_hour, status)
          VALUES (NEW.id, NEW.turf_id, NEW.booking_date, NEW.start_hour + offset_hr, NEW.status);
        END IF;
      END LOOP;
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
    UPDATE public.booked_slot_hours
    SET status = NEW.status
    WHERE booking_id = NEW.id;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_booking_slot_hours ON public.bookings;
CREATE TRIGGER trg_sync_booking_slot_hours
  AFTER INSERT OR UPDATE OF status ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_booking_slot_hours();

-- Grants & Row-Level Security
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT INSERT ON public.bookings TO anon;
GRANT SELECT, INSERT, UPDATE ON public.bookings TO authenticated;
GRANT SELECT, INSERT ON public.booked_slot_hours TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.booked_slot_hours TO authenticated;

ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booked_slot_hours ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can submit booking requests" ON public.bookings;
CREATE POLICY "Public can submit booking requests"
  ON public.bookings
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (status = 'pending');

DROP POLICY IF EXISTS "Authenticated staff can view bookings" ON public.bookings;
CREATE POLICY "Authenticated staff can view bookings"
  ON public.bookings
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated staff can update bookings" ON public.bookings;
CREATE POLICY "Authenticated staff can update bookings"
  ON public.bookings
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public can read active booked slot hours" ON public.booked_slot_hours;
CREATE POLICY "Public can read active booked slot hours"
  ON public.booked_slot_hours
  FOR SELECT
  TO anon, authenticated
  USING (status <> 'cancelled');

DROP POLICY IF EXISTS "Public can reserve slot hours via trigger" ON public.booked_slot_hours;
CREATE POLICY "Public can reserve slot hours via trigger"
  ON public.booked_slot_hours
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (status IN ('pending', 'confirmed'));

DROP POLICY IF EXISTS "Authenticated staff can manage slot hours" ON public.booked_slot_hours;
CREATE POLICY "Authenticated staff can manage slot hours"
  ON public.booked_slot_hours
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);
