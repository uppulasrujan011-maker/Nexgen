-- ============================================================================
-- Nexgen Box Cricket Migration: Automated Reservations, Payment Prep,
-- 10-Minute Expiry, Offline Bookings & Admin Slot Blocking
-- ============================================================================
-- Preserves all existing confirmed bookings (id 1..4) and existing audit/token/extension workflows.

-- ----------------------------------------------------------------------------
-- 1. Bookings Table Extensions (Source, Payment Prep, Reservation Expiry)
-- ----------------------------------------------------------------------------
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

-- Backfill payment split metadata on existing legacy confirmed/cancelled bookings without changing statuses
UPDATE public.bookings
SET
  advance_percent = 10,
  advance_amount = ROUND((COALESCE(estimated_total, 0) * 0.10)::numeric, 2),
  remaining_amount = GREATEST(0, COALESCE(estimated_total, 0) - ROUND((COALESCE(estimated_total, 0) * 0.10)::numeric, 2)),
  payment_status = CASE
    WHEN status = 'confirmed' AND payment_status = 'unpaid' THEN 'not_required'
    ELSE payment_status
  END
WHERE advance_amount = 0 AND COALESCE(estimated_total, 0) > 0;

ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_customer_name_check;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_customer_phone_check;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_booking_source_check;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_payment_status_check;

ALTER TABLE public.bookings ADD CONSTRAINT bookings_status_check
  CHECK (status IN ('reserved', 'pending', 'confirmed', 'cancellation_requested', 'rejected', 'cancelled', 'expired'));

ALTER TABLE public.bookings ADD CONSTRAINT bookings_booking_source_check
  CHECK (booking_source IN ('online', 'offline', 'admin_block'));

ALTER TABLE public.bookings ADD CONSTRAINT bookings_payment_status_check
  CHECK (payment_status IN ('unpaid', 'pending', 'paid', 'failed', 'cancelled', 'not_required'));

ALTER TABLE public.bookings ADD CONSTRAINT bookings_customer_name_check
  CHECK (booking_source <> 'online' OR char_length(trim(customer_name)) >= 2);

ALTER TABLE public.bookings ADD CONSTRAINT bookings_customer_phone_check
  CHECK (booking_source <> 'online' OR char_length(trim(customer_phone)) >= 8);

CREATE INDEX IF NOT EXISTS bookings_reserved_expiry_idx
  ON public.bookings (reservation_expires_at)
  WHERE status = 'reserved';

CREATE INDEX IF NOT EXISTS bookings_source_status_idx
  ON public.bookings (booking_source, status, created_at DESC);

-- ----------------------------------------------------------------------------
-- 2. Active Slot Locks Table Upgrades (`reserved` + expiry + `block_kind`)
-- ----------------------------------------------------------------------------
ALTER TABLE public.booked_slot_hours ADD COLUMN IF NOT EXISTS expires_at timestamptz;
ALTER TABLE public.booked_slot_hours ADD COLUMN IF NOT EXISTS block_kind text NOT NULL DEFAULT 'booking';

DROP INDEX IF EXISTS public.booked_slot_hours_active_uniq;
DROP INDEX IF EXISTS public.booked_slot_hours_active_lookup_idx;

ALTER TABLE public.booked_slot_hours DROP CONSTRAINT IF EXISTS booked_slot_hours_status_check;
ALTER TABLE public.booked_slot_hours DROP CONSTRAINT IF EXISTS booked_slot_hours_block_kind_check;

ALTER TABLE public.booked_slot_hours ADD CONSTRAINT booked_slot_hours_status_check
  CHECK (status IN ('reserved', 'pending', 'confirmed'));

ALTER TABLE public.booked_slot_hours ADD CONSTRAINT booked_slot_hours_block_kind_check
  CHECK (block_kind IN ('booking', 'reservation', 'offline', 'admin_block', 'extension'));

CREATE UNIQUE INDEX IF NOT EXISTS booked_slot_hours_active_uniq
  ON public.booked_slot_hours (turf_id, booking_date, slot_minute)
  WHERE status IN ('reserved', 'pending', 'confirmed');

CREATE INDEX IF NOT EXISTS booked_slot_hours_active_lookup_idx
  ON public.booked_slot_hours (turf_id, booking_date)
  WHERE status IN ('reserved', 'pending', 'confirmed');

CREATE INDEX IF NOT EXISTS booked_slot_hours_reserved_expiry_idx
  ON public.booked_slot_hours (expires_at)
  WHERE status = 'reserved' AND expires_at IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 3. Payment Events Audit & Webhook Idempotency Table (Razorpay Ready)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id bigint REFERENCES public.bookings(id) ON DELETE CASCADE,
  gateway text NOT NULL DEFAULT 'razorpay',
  event_type text NOT NULL,
  payment_order_id text,
  payment_id text,
  signature_verified boolean NOT NULL DEFAULT false,
  amount numeric(10, 2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'received',
  payload jsonb,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS payment_events_gateway_payment_paid_uniq
  ON public.payment_events (gateway, payment_id)
  WHERE payment_id IS NOT NULL AND status = 'paid';

CREATE INDEX IF NOT EXISTS payment_events_booking_idx
  ON public.payment_events (booking_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 4. Update Submission Guard Trigger (Strict Online Rules, Clean Admin Offline)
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
  NEW.updated_at := now();
  NEW.start_minute := coalesce(NEW.start_minute, NEW.start_hour * 60);
  digits := regexp_replace(coalesce(NEW.customer_phone, ''), '\D', '', 'g');
  NEW.customer_phone_digits := digits;

  -- Admin creating Offline Booking or Blocked Slot cleanly bypasses public spam limits
  IF public.is_admin() AND NEW.booking_source IN ('offline', 'admin_block') THEN
    IF NEW.booking_source = 'admin_block' THEN
      NEW.estimated_total := 0;
      NEW.hourly_rate := 0;
    END IF;
    NEW.status := 'confirmed';
    NEW.payment_status := 'not_required';
    NEW.reservation_expires_at := NULL;
    RETURN NEW;
  END IF;

  -- All public online submissions MUST start unconfirmed (`reserved` or `pending`)
  NEW.booking_source := 'online';
  IF NEW.status NOT IN ('reserved', 'pending') THEN
    NEW.status := 'reserved';
  END IF;
  NEW.confirmed_at := NULL;
  NEW.confirmed_by := NULL;
  NEW.payment_verified_at := NULL;

  IF char_length(digits) < 10 OR char_length(digits) > 15 THEN
    RAISE EXCEPTION 'Please enter a valid 10-digit mobile number.' USING ERRCODE = 'P0001';
  END IF;

  -- Limit: max 5 reservations per mobile number within 15 minutes
  SELECT count(*) INTO recent_count
  FROM public.bookings b
  WHERE b.customer_phone_digits = digits
    AND b.booking_source = 'online'
    AND b.created_at > now() - interval '15 minutes';

  IF recent_count >= 5 THEN
    RAISE EXCEPTION 'Too many booking attempts from this mobile number. Please wait a few minutes or call Nexgen directly.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Block identical active hold within 10 minutes
  SELECT count(*) INTO duplicate_count
  FROM public.bookings b
  WHERE b.customer_phone_digits = digits
    AND b.turf_id = NEW.turf_id
    AND b.booking_date = NEW.booking_date
    AND coalesce(b.start_minute, b.start_hour * 60) = NEW.start_minute
    AND b.status IN ('reserved', 'pending')
    AND (b.reservation_expires_at IS NULL OR b.reservation_expires_at > now());

  IF duplicate_count > 0 THEN
    RAISE EXCEPTION 'You already have an active reservation hold for this turf, date, and starting time.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Server/Database-Side Expiration Cleanup Function (Never Expires Confirmed)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.release_expired_reservations()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_expired_rec record;
  v_released_count integer := 0;
BEGIN
  FOR v_expired_rec IN
    SELECT id, reference_id, start_time, end_time
    FROM public.bookings
    WHERE status = 'reserved'
      AND booking_source = 'online'
      AND reservation_expires_at IS NOT NULL
      AND reservation_expires_at <= now()
    FOR UPDATE SKIP LOCKED
  LOOP
    DELETE FROM public.booked_slot_hours
    WHERE booking_id = v_expired_rec.id
      AND status = 'reserved';

    UPDATE public.bookings
    SET
      status = 'expired',
      payment_status = CASE
        WHEN payment_status IN ('unpaid', 'pending') THEN 'cancelled'
        ELSE payment_status
      END,
      updated_at = now()
    WHERE id = v_expired_rec.id;

    INSERT INTO public.booking_audit_logs (
      booking_id,
      action,
      actor_type,
      actor_label,
      summary,
      previous_values,
      new_values
    ) VALUES (
      v_expired_rec.id,
      'reservation_expired',
      'system',
      'System Timer',
      '10-minute payment reservation (' || v_expired_rec.reference_id || ', ' || v_expired_rec.start_time || ' - ' || v_expired_rec.end_time || ') expired automatically and slots were released.',
      jsonb_build_object('status', 'reserved'),
      jsonb_build_object('status', 'expired')
    );

    v_released_count := v_released_count + 1;
  END LOOP;

  -- Safety net for any orphaned expired temporary slot lock
  DELETE FROM public.booked_slot_hours
  WHERE status = 'reserved'
    AND expires_at IS NOT NULL
    AND expires_at <= now();

  RETURN v_released_count;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Zero-PII Public Slot Availability RPC (Auto-Cleans Expired Reservations)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_public_slot_availability(
  p_turf_id text,
  p_booking_date date
)
RETURNS TABLE (
  slot_hour integer,
  slot_minute integer,
  status text,
  expires_at timestamptz,
  block_kind text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_turf_id NOT IN ('turf-1', 'turf-2') THEN
    RAISE EXCEPTION 'Invalid turf ID.' USING ERRCODE = 'P0001';
  END IF;

  PERFORM public.release_expired_reservations();

  RETURN QUERY
  SELECT
    s.slot_hour,
    coalesce(s.slot_minute, s.slot_hour * 60) AS slot_minute,
    s.status,
    s.expires_at,
    s.block_kind
  FROM public.booked_slot_hours s
  WHERE s.turf_id = p_turf_id
    AND s.booking_date = p_booking_date
    AND (
      s.status IN ('pending', 'confirmed')
      OR (s.status = 'reserved' AND (s.expires_at IS NULL OR s.expires_at > now()))
    )
  ORDER BY coalesce(s.slot_minute, s.slot_hour * 60) ASC;
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. Remove Legacy Trusting RPC & Replace with Authoritative Server-Priced RPC
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.create_booking_request(text, text, text, date, integer, text, text, integer, integer, text, text, text, text, text, text, numeric, text, numeric, integer, text) FROM PUBLIC, anon, authenticated;
DROP FUNCTION IF EXISTS public.create_booking_request(text, text, text, date, integer, text, text, integer, integer, text, text, text, text, text, text, numeric, text, numeric, integer, text);

CREATE OR REPLACE FUNCTION public.create_booking_reservation(
  p_reference_id text,
  p_turf_id text,
  p_booking_date date,
  p_start_minute integer,
  p_duration_minutes integer,
  p_customer_name text,
  p_customer_phone text,
  p_player_count text DEFAULT NULL,
  p_special_requests text DEFAULT NULL,
  p_token_hash text DEFAULT NULL,
  p_payment_order_id text DEFAULT NULL
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings;
  v_site_status text := 'open';
  v_booking_enabled boolean := true;
  v_open_hr integer := 6;
  v_close_hr integer := 24;
  v_turf record;
  v_turf_display text;
  v_today_ist date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_now_mins_ist integer := (EXTRACT(HOUR FROM (now() AT TIME ZONE 'Asia/Kolkata'))::integer * 60) + EXTRACT(MINUTE FROM (now() AT TIME ZONE 'Asia/Kolkata'))::integer;
  v_is_weekend boolean;
  v_day_rate_type text;
  v_hourly_rate integer;
  v_offer record;
  v_best_offer_title text := NULL;
  v_best_savings numeric := -1;
  v_best_playing_minutes integer;
  v_best_total numeric;
  v_cand_play integer;
  v_cand_charge integer;
  v_cand_normal numeric;
  v_cand_total numeric;
  v_cand_savings numeric;
  v_advance_amount numeric;
  v_remaining_amount numeric;
  v_start_time text;
  v_end_time text;
  v_duration_label text;
  v_expires_at timestamptz;
  v_half_hours integer;
  v_offset integer;
  v_slot_min integer;
BEGIN
  PERFORM public.release_expired_reservations();

  IF p_turf_id NOT IN ('turf-1', 'turf-2') THEN
    RAISE EXCEPTION 'Invalid turf selected.' USING ERRCODE = 'P0001';
  END IF;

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

  SELECT id, code, name, weekday_rate, weekend_rate, allowed_durations, is_maintenance, maintenance_note
  INTO v_turf
  FROM public.turf_configs
  WHERE id = p_turf_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected turf configuration not found.' USING ERRCODE = 'P0001';
  END IF;

  IF coalesce(v_turf.is_maintenance, false) THEN
    RAISE EXCEPTION '%', coalesce(nullif(trim(v_turf.maintenance_note), ''), v_turf.name || ' is currently under maintenance.')
      USING ERRCODE = 'P0001';
  END IF;

  IF p_booking_date IS NULL OR p_booking_date < v_today_ist THEN
    RAISE EXCEPTION 'Past dates cannot be booked.' USING ERRCODE = 'P0001';
  END IF;

  IF p_duration_minutes IS NULL
     OR NOT (p_duration_minutes = ANY(coalesce(v_turf.allowed_durations, ARRAY[60, 120, 180, 240]))) THEN
    RAISE EXCEPTION 'Selected duration is not permitted for this turf.' USING ERRCODE = 'P0001';
  END IF;

  IF p_start_minute IS NULL
     OR p_start_minute % 30 <> 0
     OR p_start_minute < coalesce(v_open_hr, 6) * 60
     OR p_start_minute >= LEAST(coalesce(v_close_hr, 24) * 60, 1440) THEN
    RAISE EXCEPTION 'Selected starting time is outside arena operating hours.' USING ERRCODE = 'P0001';
  END IF;

  IF p_booking_date = v_today_ist AND p_start_minute < v_now_mins_ist THEN
    RAISE EXCEPTION 'Past time slots for today cannot be selected.' USING ERRCODE = 'P0001';
  END IF;

  IF char_length(trim(coalesce(p_customer_name, ''))) < 2 THEN
    RAISE EXCEPTION 'Please enter a valid customer name.' USING ERRCODE = 'P0001';
  END IF;

  -- Authoritative server-side weekday/weekend pricing & offer calculation
  v_is_weekend := EXTRACT(ISODOW FROM p_booking_date) IN (6, 7);
  v_day_rate_type := CASE WHEN v_is_weekend THEN 'weekend' ELSE 'weekday' END;
  v_hourly_rate := CASE WHEN v_is_weekend THEN v_turf.weekend_rate ELSE v_turf.weekday_rate END;

  v_best_playing_minutes := p_duration_minutes;
  v_best_total := ROUND((v_hourly_rate * p_duration_minutes / 60.0)::numeric, 0);

  FOR v_offer IN
    SELECT *
    FROM public.offers
    WHERE is_active = true
      AND (applicable_turf = 'both' OR applicable_turf = p_turf_id)
      AND (applicable_days = 'everyday' OR applicable_days = v_day_rate_type)
      AND p_start_minute >= start_hour_24 * 60
      AND p_start_minute < end_hour_24 * 60
      AND p_duration_minutes = ANY(eligible_durations)
      AND (start_date IS NULL OR p_booking_date >= start_date)
      AND (expiry_date IS NULL OR p_booking_date <= expiry_date)
    ORDER BY sort_order ASC
  LOOP
    v_cand_play := p_duration_minutes;
    v_cand_normal := ROUND((v_hourly_rate * v_cand_play / 60.0)::numeric, 0);
    v_cand_total := v_cand_normal;

    IF v_offer.rule_type = 'bonus_play_duration' THEN
      v_cand_play := GREATEST(p_duration_minutes, coalesce(v_offer.bonus_playing_minutes, 120));
      v_cand_charge := LEAST(p_duration_minutes, 60);
      v_cand_normal := ROUND((v_hourly_rate * v_cand_play / 60.0)::numeric, 0);
      v_cand_total := ROUND((v_hourly_rate * v_cand_charge / 60.0)::numeric, 0);
    ELSIF v_offer.rule_type = 'percent_off' AND v_offer.discount_percent IS NOT NULL THEN
      v_cand_total := GREATEST(0, v_cand_normal - ROUND((v_cand_normal * v_offer.discount_percent / 100.0)::numeric, 0));
    ELSIF v_offer.rule_type = 'flat_off' AND v_offer.discount_flat IS NOT NULL THEN
      v_cand_total := GREATEST(0, v_cand_normal - v_offer.discount_flat);
    END IF;

    IF p_start_minute + v_cand_play <= LEAST(coalesce(v_close_hr, 24) * 60, 1440) THEN
      v_cand_savings := GREATEST(0, v_cand_normal - v_cand_total);
      IF v_cand_savings > v_best_savings THEN
        v_best_savings := v_cand_savings;
        v_best_offer_title := v_offer.title;
        v_best_playing_minutes := v_cand_play;
        v_best_total := v_cand_total;
      END IF;
    END IF;
  END LOOP;

  IF p_start_minute + v_best_playing_minutes > LEAST(coalesce(v_close_hr, 24) * 60, 1440) THEN
    RAISE EXCEPTION 'Selected duration extends outside arena operating hours.' USING ERRCODE = 'P0001';
  END IF;

  v_advance_amount := ROUND((v_best_total * 0.10)::numeric, 2);
  v_remaining_amount := GREATEST(0, v_best_total - v_advance_amount);
  v_start_time := public.format_minute_12h(p_start_minute);
  v_end_time := public.format_minute_12h(p_start_minute + v_best_playing_minutes);
  v_duration_label := public.format_duration_label(v_best_playing_minutes);
  v_turf_display := v_turf.name || ' (' || initcap(lower(v_turf.code)) || ')';
  v_expires_at := now() + interval '10 minutes';
  v_half_hours := GREATEST(1, CEIL(v_best_playing_minutes / 30.0)::integer);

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
    booking_source,
    payment_gateway,
    payment_status,
    payment_order_id,
    advance_percent,
    advance_amount,
    remaining_amount,
    reservation_expires_at,
    status,
    management_token_hash
  ) VALUES (
    p_reference_id,
    p_turf_id,
    v_turf_display,
    p_booking_date,
    (p_start_minute / 60)::integer,
    p_start_minute,
    v_start_time,
    v_end_time,
    p_duration_minutes,
    v_best_playing_minutes,
    v_duration_label,
    trim(p_customer_name),
    trim(p_customer_phone),
    nullif(trim(coalesce(p_player_count, '')), ''),
    nullif(trim(coalesce(p_special_requests, '')), ''),
    v_day_rate_type,
    v_hourly_rate,
    v_best_offer_title,
    v_best_total,
    'online',
    'razorpay',
    'pending',
    nullif(trim(coalesce(p_payment_order_id, '')), ''),
    10,
    v_advance_amount,
    v_remaining_amount,
    v_expires_at,
    'reserved',
    nullif(trim(coalesce(p_token_hash, '')), '')
  )
  RETURNING * INTO v_booking;

  BEGIN
    FOR v_offset IN 0..(v_half_hours - 1) LOOP
      v_slot_min := p_start_minute + v_offset * 30;
      INSERT INTO public.booked_slot_hours (
        booking_id,
        turf_id,
        booking_date,
        slot_hour,
        slot_minute,
        status,
        is_extension,
        expires_at,
        block_kind
      ) VALUES (
        v_booking.id,
        p_turf_id,
        p_booking_date,
        (v_slot_min / 60)::integer,
        v_slot_min,
        'reserved',
        false,
        v_expires_at,
        'reservation'
      );
    END LOOP;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Slot conflict: One or more time blocks in this range are already reserved or booked.'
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
    'reservation_created',
    'customer',
    trim(p_customer_name),
    'Reserved ' || v_turf_display || ' on ' || p_booking_date::text || ' (' || v_start_time || ' - ' || v_end_time || ') for 10 minutes awaiting 10% advance verification (Rs.' || v_advance_amount::text || ' / Total Rs.' || v_best_total::text || ').',
    NULL,
    jsonb_build_object(
      'status', 'reserved',
      'booking_source', 'online',
      'estimated_total', v_best_total,
      'advance_amount', v_advance_amount,
      'remaining_amount', v_remaining_amount,
      'reservation_expires_at', v_expires_at
    )
  );

  RETURN v_booking;
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. Backend Payment Verification / Webhook Processor (Server / Service-Role Only)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.process_booking_payment_event(
  p_booking_id bigint,
  p_gateway text,
  p_event_type text,
  p_payment_order_id text DEFAULT NULL,
  p_payment_id text DEFAULT NULL,
  p_amount numeric DEFAULT 0,
  p_signature_verified boolean DEFAULT false,
  p_payload jsonb DEFAULT NULL
)
RETURNS jsonb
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
  v_already_processed bigint;
BEGIN
  IF coalesce(current_setting('role', true), '') NOT IN ('postgres', 'service_role')
     AND current_user NOT IN ('postgres', 'supabase_admin')
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: payment verification must run from trusted server backend.' USING ERRCODE = '42501';
  END IF;

  PERFORM public.release_expired_reservations();

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking record not found.' USING ERRCODE = 'P0002';
  END IF;

  -- Prevent duplicate payment processing when identical verified payment_id arrives again
  IF p_payment_id IS NOT NULL THEN
    SELECT id INTO v_already_processed
    FROM public.payment_events
    WHERE gateway = coalesce(nullif(trim(p_gateway), ''), 'razorpay')
      AND payment_id = p_payment_id
      AND status = 'paid'
    LIMIT 1;

    IF v_already_processed IS NOT NULL THEN
      RETURN jsonb_build_object(
        'ok', true,
        'duplicate', true,
        'status', v_booking.status,
        'payment_status', v_booking.payment_status,
        'reference_id', v_booking.reference_id
      );
    END IF;
  END IF;

  IF p_event_type IN ('payment.failed', 'payment.cancelled') THEN
    DELETE FROM public.booked_slot_hours
    WHERE booking_id = v_booking.id
      AND status IN ('reserved', 'pending');

    UPDATE public.bookings
    SET
      status = CASE WHEN status IN ('reserved', 'pending') THEN 'cancelled' ELSE status END,
      payment_status = CASE WHEN p_event_type = 'payment.failed' THEN 'failed' ELSE 'cancelled' END,
      payment_order_id = coalesce(nullif(trim(p_payment_order_id), ''), payment_order_id),
      payment_reference = coalesce(nullif(trim(p_payment_id), ''), payment_reference),
      reservation_expires_at = NULL,
      updated_at = now()
    WHERE id = v_booking.id
    RETURNING * INTO v_booking;

    INSERT INTO public.payment_events (
      booking_id, gateway, event_type, payment_order_id, payment_id, signature_verified, amount, status, payload, processed_at
    ) VALUES (
      v_booking.id, coalesce(p_gateway, 'razorpay'), p_event_type, p_payment_order_id, p_payment_id, p_signature_verified, coalesce(p_amount, 0), v_booking.payment_status, p_payload, now()
    );

    INSERT INTO public.booking_audit_logs (
      booking_id, action, actor_type, actor_label, summary, previous_values, new_values
    ) VALUES (
      v_booking.id,
      CASE WHEN p_event_type = 'payment.failed' THEN 'payment_failed' ELSE 'payment_cancelled' END,
      'system',
      'Payment Webhook',
      'Payment ' || replace(p_event_type, 'payment.', '') || '. Temporary reservation released.',
      NULL,
      jsonb_build_object('status', v_booking.status, 'payment_status', v_booking.payment_status)
    );

    RETURN jsonb_build_object(
      'ok', true,
      'status', v_booking.status,
      'payment_status', v_booking.payment_status,
      'reference_id', v_booking.reference_id
    );
  END IF;

  IF p_event_type NOT IN ('payment.captured', 'payment.verified') THEN
    RAISE EXCEPTION 'Unsupported payment event type: %', p_event_type USING ERRCODE = 'P0001';
  END IF;

  -- Never trust unverified payment claims
  IF p_signature_verified IS NOT TRUE THEN
    RAISE EXCEPTION 'Payment signature verification required before confirming booking.' USING ERRCODE = '42501';
  END IF;

  IF v_booking.advance_amount > 0 AND coalesce(p_amount, 0) < v_booking.advance_amount THEN
    RAISE EXCEPTION 'Verified payment amount (Rs.%) is less than required 10%% advance (Rs.%).', p_amount, v_booking.advance_amount
      USING ERRCODE = 'P0001';
  END IF;

  -- Already confirmed & paid idempotently
  IF v_booking.status = 'confirmed' AND v_booking.payment_status = 'paid' THEN
    RETURN jsonb_build_object(
      'ok', true,
      'duplicate', true,
      'status', v_booking.status,
      'payment_status', v_booking.payment_status,
      'reference_id', v_booking.reference_id
    );
  END IF;

  v_start_minute := coalesce(v_booking.start_minute, v_booking.start_hour * 60);
  v_half_hours := GREATEST(1, CEIL(v_booking.effective_playing_minutes / 30.0)::integer);

  -- Clear this booking's temporary locks, then atomically re-lock as confirmed so late expired payments NEVER double-book
  DELETE FROM public.booked_slot_hours WHERE booking_id = v_booking.id;

  BEGIN
    FOR v_offset IN 0..(v_half_hours - 1) LOOP
      v_slot_min := v_start_minute + v_offset * 30;
      INSERT INTO public.booked_slot_hours (
        booking_id, turf_id, booking_date, slot_hour, slot_minute, status, is_extension, expires_at, block_kind
      ) VALUES (
        v_booking.id, v_booking.turf_id, v_booking.booking_date, (v_slot_min / 60)::integer, v_slot_min, 'confirmed', false, NULL, 'booking'
      );
    END LOOP;
  EXCEPTION
    WHEN unique_violation THEN
      -- Late payment arrived after expiry and another customer already took the slot! Record paid event safely WITHOUT confirming slot.
      UPDATE public.bookings
      SET
        status = 'cancelled',
        payment_status = 'paid',
        payment_reference = coalesce(nullif(trim(p_payment_id), ''), payment_reference),
        payment_order_id = coalesce(nullif(trim(p_payment_order_id), ''), payment_order_id),
        payment_verified_at = now(),
        reservation_expires_at = NULL,
        admin_notes = 'Late payment verified after 10-minute hold expired and slot was booked by another user. Manual refund required.',
        updated_at = now()
      WHERE id = v_booking.id;

      INSERT INTO public.payment_events (
        booking_id, gateway, event_type, payment_order_id, payment_id, signature_verified, amount, status, payload, processed_at
      ) VALUES (
        v_booking.id, coalesce(p_gateway, 'razorpay'), 'payment.late_conflict', p_payment_order_id, p_payment_id, true, coalesce(p_amount, 0), 'paid', p_payload, now()
      );

      INSERT INTO public.booking_audit_logs (
        booking_id, action, actor_type, actor_label, summary, previous_values, new_values
      ) VALUES (
        v_booking.id,
        'late_payment_conflict',
        'system',
        'Payment Webhook',
        'Late verified payment arrived after hold expired; slot already claimed by another booking. Booking stays cancelled for refund.',
        jsonb_build_object('status', v_booking.status),
        jsonb_build_object('status', 'cancelled', 'payment_status', 'paid', 'requires_refund', true)
      );

      RETURN jsonb_build_object(
        'ok', false,
        'lateConflict', true,
        'requiresRefund', true,
        'status', 'cancelled',
        'payment_status', 'paid',
        'reference_id', v_booking.reference_id
      );
  END;

  UPDATE public.bookings
  SET
    status = 'confirmed',
    payment_status = 'paid',
    payment_reference = coalesce(nullif(trim(p_payment_id), ''), payment_reference),
    payment_order_id = coalesce(nullif(trim(p_payment_order_id), ''), payment_order_id),
    payment_verified_at = now(),
    confirmed_at = now(),
    reservation_expires_at = NULL,
    updated_at = now()
  WHERE id = v_booking.id
  RETURNING * INTO v_booking;

  INSERT INTO public.payment_events (
    booking_id, gateway, event_type, payment_order_id, payment_id, signature_verified, amount, status, payload, processed_at
  ) VALUES (
    v_booking.id, coalesce(p_gateway, 'razorpay'), p_event_type, p_payment_order_id, p_payment_id, true, coalesce(p_amount, 0), 'paid', p_payload, now()
  );

  INSERT INTO public.booking_audit_logs (
    booking_id, action, actor_type, actor_label, summary, previous_values, new_values
  ) VALUES (
    v_booking.id,
    'payment_verified_confirmed',
    'system',
    'Payment Gateway',
    'Verified 10% advance payment (Rs.' || coalesce(p_amount, v_booking.advance_amount)::text || '). Booking automatically confirmed; remaining Rs.' || v_booking.remaining_amount::text || ' payable at venue.',
    jsonb_build_object('status', 'reserved', 'payment_status', 'pending'),
    jsonb_build_object('status', 'confirmed', 'payment_status', 'paid', 'payment_reference', v_booking.payment_reference)
  );

  RETURN jsonb_build_object(
    'ok', true,
    'status', v_booking.status,
    'payment_status', v_booking.payment_status,
    'reference_id', v_booking.reference_id,
    'advance_amount', v_booking.advance_amount,
    'remaining_amount', v_booking.remaining_amount,
    'estimated_total', v_booking.estimated_total
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 9. Admin Offline Booking & Slot Blocking RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_create_offline_booking(
  p_reference_id text,
  p_turf_id text,
  p_booking_date date,
  p_start_minute integer,
  p_duration_minutes integer,
  p_mode text DEFAULT 'offline',
  p_customer_name text DEFAULT NULL,
  p_customer_phone text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings;
  v_turf record;
  v_open_hr integer := 6;
  v_close_hr integer := 24;
  v_is_weekend boolean;
  v_day_rate_type text;
  v_hourly_rate integer;
  v_total numeric;
  v_start_time text;
  v_end_time text;
  v_duration_label text;
  v_turf_display text;
  v_display_name text;
  v_clean_phone text;
  v_half_hours integer;
  v_offset integer;
  v_slot_min integer;
  v_action text;
  v_block_kind text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: admin access required.' USING ERRCODE = '42501';
  END IF;

  IF p_mode NOT IN ('offline', 'admin_block') THEN
    RAISE EXCEPTION 'Invalid mode. Use offline or admin_block.' USING ERRCODE = 'P0001';
  END IF;

  IF p_turf_id NOT IN ('turf-1', 'turf-2') THEN
    RAISE EXCEPTION 'Invalid turf ID.' USING ERRCODE = 'P0001';
  END IF;

  PERFORM public.release_expired_reservations();

  SELECT opening_hour_24, closing_hour_24
  INTO v_open_hr, v_close_hr
  FROM public.site_settings
  WHERE id = 1;

  SELECT id, code, name, weekday_rate, weekend_rate
  INTO v_turf
  FROM public.turf_configs
  WHERE id = p_turf_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Turf configuration missing.' USING ERRCODE = 'P0001';
  END IF;

  IF p_duration_minutes NOT IN (60, 120, 180, 240) THEN
    RAISE EXCEPTION 'Duration must be 1, 2, 3, or 4 hours.' USING ERRCODE = 'P0001';
  END IF;

  IF p_start_minute IS NULL
     OR p_start_minute % 30 <> 0
     OR p_start_minute < coalesce(v_open_hr, 6) * 60
     OR p_start_minute + p_duration_minutes > LEAST(coalesce(v_close_hr, 24) * 60, 1440) THEN
    RAISE EXCEPTION 'Selected offline/block slot is outside arena operating hours.' USING ERRCODE = 'P0001';
  END IF;

  v_is_weekend := EXTRACT(ISODOW FROM p_booking_date) IN (6, 7);
  v_day_rate_type := CASE WHEN v_is_weekend THEN 'weekend' ELSE 'weekday' END;

  IF p_mode = 'admin_block' THEN
    v_hourly_rate := 0;
    v_total := 0;
    v_display_name := coalesce(nullif(trim(p_customer_name), ''), 'Blocked Slot (Admin)');
    v_clean_phone := coalesce(nullif(trim(p_customer_phone), ''), '');
    v_action := 'admin_blocked_slot';
    v_block_kind := 'admin_block';
  ELSE
    v_hourly_rate := CASE WHEN v_is_weekend THEN v_turf.weekend_rate ELSE v_turf.weekday_rate END;
    v_total := ROUND((v_hourly_rate * p_duration_minutes / 60.0)::numeric, 0);
    v_display_name := coalesce(nullif(trim(p_customer_name), ''), 'Walk-In / Offline Customer');
    v_clean_phone := coalesce(nullif(trim(p_customer_phone), ''), '');
    v_action := 'admin_created_offline';
    v_block_kind := 'offline';
  END IF;

  v_start_time := public.format_minute_12h(p_start_minute);
  v_end_time := public.format_minute_12h(p_start_minute + p_duration_minutes);
  v_duration_label := public.format_duration_label(p_duration_minutes);
  v_turf_display := v_turf.name || ' (' || initcap(lower(v_turf.code)) || ')';
  v_half_hours := GREATEST(1, CEIL(p_duration_minutes / 30.0)::integer);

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
    pricing_tier,
    hourly_rate,
    applied_offer,
    estimated_total,
    booking_source,
    payment_gateway,
    payment_status,
    advance_percent,
    advance_amount,
    remaining_amount,
    admin_notes,
    status,
    confirmed_at,
    confirmed_by
  ) VALUES (
    p_reference_id,
    p_turf_id,
    v_turf_display,
    p_booking_date,
    (p_start_minute / 60)::integer,
    p_start_minute,
    v_start_time,
    v_end_time,
    p_duration_minutes,
    p_duration_minutes,
    v_duration_label,
    v_display_name,
    v_clean_phone,
    v_day_rate_type,
    v_hourly_rate,
    NULL,
    v_total,
    p_mode,
    'offline',
    'not_required',
    0,
    0,
    v_total,
    nullif(trim(coalesce(p_notes, '')), ''),
    'confirmed',
    now(),
    (SELECT auth.uid())
  )
  RETURNING * INTO v_booking;

  BEGIN
    FOR v_offset IN 0..(v_half_hours - 1) LOOP
      v_slot_min := p_start_minute + v_offset * 30;
      INSERT INTO public.booked_slot_hours (
        booking_id, turf_id, booking_date, slot_hour, slot_minute, status, is_extension, expires_at, block_kind
      ) VALUES (
        v_booking.id, p_turf_id, p_booking_date, (v_slot_min / 60)::integer, v_slot_min, 'confirmed', false, NULL, v_block_kind
      );
    END LOOP;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Slot conflict: One or more time blocks are already reserved, offline-booked, or confirmed.'
        USING ERRCODE = '23505';
  END;

  INSERT INTO public.booking_audit_logs (
    booking_id, action, actor_type, actor_label, summary, previous_values, new_values
  ) VALUES (
    v_booking.id,
    v_action,
    'admin',
    'Admin',
    CASE WHEN p_mode = 'admin_block' THEN 'Admin blocked slot (' ELSE 'Admin created offline booking (' END || v_turf_display || ', ' || p_booking_date::text || ' ' || v_start_time || ' - ' || v_end_time || ').',
    NULL,
    jsonb_build_object('status', 'confirmed', 'booking_source', p_mode, 'estimated_total', v_total)
  );

  RETURN v_booking;
END;
$$;

-- ----------------------------------------------------------------------------
-- 10. Update Customer Token & Admin Cancel RPCs for `reserved` & New Fields
-- ----------------------------------------------------------------------------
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

  IF v_booking.status NOT IN ('reserved', 'pending', 'confirmed', 'cancellation_requested') THEN
    RAISE EXCEPTION 'Booking is already %.', upper(v_booking.status) USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.booked_slot_hours WHERE booking_id = p_booking_id;

  UPDATE public.bookings
  SET
    status = 'cancelled',
    reservation_expires_at = NULL,
    extension_status = CASE WHEN extension_status = 'pending' THEN 'rejected' ELSE extension_status END,
    extension_resolved_at = CASE WHEN extension_status = 'pending' THEN now() ELSE extension_resolved_at END,
    admin_notes = coalesce(nullif(trim(p_reason), ''), admin_notes),
    updated_at = now()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  INSERT INTO public.booking_audit_logs (
    booking_id, action, actor_type, actor_label, summary, previous_values, new_values
  ) VALUES (
    v_booking.id,
    'admin_cancelled',
    'admin',
    'Admin',
    'Admin cancelled ' || CASE WHEN v_booking.booking_source = 'admin_block' THEN 'blocked slot' WHEN v_booking.booking_source = 'offline' THEN 'offline booking' ELSE 'booking' END || ' and released all reserved slots.' || CASE WHEN nullif(trim(p_reason), '') IS NOT NULL THEN ' Reason: ' || trim(p_reason) ELSE '' END,
    jsonb_build_object('status', v_prev_status),
    jsonb_build_object('status', 'cancelled')
  );

  RETURN v_booking;
END;
$$;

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

  PERFORM public.release_expired_reservations();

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
      'booking_source', v_booking.booking_source,
      'payment_gateway', v_booking.payment_gateway,
      'payment_status', v_booking.payment_status,
      'payment_reference', v_booking.payment_reference,
      'payment_order_id', v_booking.payment_order_id,
      'advance_percent', v_booking.advance_percent,
      'advance_amount', v_booking.advance_amount,
      'remaining_amount', v_booking.remaining_amount,
      'payment_verified_at', v_booking.payment_verified_at,
      'reservation_expires_at', v_booking.reservation_expires_at,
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
  v_prev_status text;
BEGIN
  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid or expired booking management token.' USING ERRCODE = 'P0002';
  END IF;

  PERFORM public.release_expired_reservations();

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE management_token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found for this management token.' USING ERRCODE = 'P0002';
  END IF;

  v_prev_status := v_booking.status;

  IF v_booking.status NOT IN ('reserved', 'pending') THEN
    RAISE EXCEPTION 'Immediate cancellation is only available for temporary holds or pending requests. Confirmed bookings require a cancellation request.' USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.booked_slot_hours WHERE booking_id = v_booking.id;

  UPDATE public.bookings
  SET
    status = 'cancelled',
    payment_status = CASE WHEN payment_status IN ('unpaid', 'pending') THEN 'cancelled' ELSE payment_status END,
    reservation_expires_at = NULL,
    cancellation_reason = nullif(trim(p_reason), ''),
    cancellation_requested_at = now(),
    updated_at = now()
  WHERE id = v_booking.id;

  INSERT INTO public.booking_audit_logs (
    booking_id, action, actor_type, actor_label, summary, previous_values, new_values
  ) VALUES (
    v_booking.id,
    CASE WHEN v_prev_status = 'reserved' THEN 'customer_cancelled_reservation' ELSE 'customer_cancelled_pending' END,
    'customer',
    v_booking.customer_name,
    'Customer cancelled ' || v_prev_status || ' hold and released reserved slots.' || CASE WHEN nullif(trim(p_reason), '') IS NOT NULL THEN ' Reason: ' || trim(p_reason) ELSE '' END,
    jsonb_build_object('status', v_prev_status),
    jsonb_build_object('status', 'cancelled')
  );

  RETURN public.get_booking_by_token(p_token_hash);
END;
$$;

-- ----------------------------------------------------------------------------
-- 11. Updated Grants & Row-Level Security Policies
-- ----------------------------------------------------------------------------
REVOKE ALL ON public.booked_slot_hours FROM anon;
GRANT SELECT (turf_id, booking_date, slot_hour, slot_minute, status, expires_at, block_kind) ON public.booked_slot_hours TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.booked_slot_hours TO authenticated;

REVOKE ALL ON public.payment_events FROM anon;
GRANT SELECT ON public.payment_events TO authenticated;

REVOKE ALL ON FUNCTION public.release_expired_reservations() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.release_expired_reservations() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_public_slot_availability(text, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_slot_availability(text, date) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.create_booking_reservation(text, text, date, integer, integer, text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_booking_reservation(text, text, date, integer, integer, text, text, text, text, text, text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.process_booking_payment_event(bigint, text, text, text, text, numeric, boolean, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_booking_payment_event(bigint, text, text, text, text, numeric, boolean, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_create_offline_booking(text, text, date, integer, integer, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_offline_booking(text, text, date, integer, integer, text, text, text, text) TO authenticated;

ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can submit pending booking requests" ON public.bookings;
CREATE POLICY "Public can submit pending booking requests"
  ON public.bookings
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    booking_source = 'online'
    AND status IN ('reserved', 'pending')
    AND confirmed_at IS NULL
    AND confirmed_by IS NULL
  );

DROP POLICY IF EXISTS "Admins can insert offline or blocked bookings" ON public.bookings;
CREATE POLICY "Admins can insert offline or blocked bookings"
  ON public.bookings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin()
    AND booking_source IN ('offline', 'admin_block')
  );

DROP POLICY IF EXISTS "Public can read active slot hours" ON public.booked_slot_hours;
CREATE POLICY "Public can read active slot hours"
  ON public.booked_slot_hours
  FOR SELECT
  TO anon, authenticated
  USING (
    status IN ('pending', 'confirmed')
    OR (status = 'reserved' AND (expires_at IS NULL OR expires_at > now()))
  );

DROP POLICY IF EXISTS "Admins view payment events" ON public.payment_events;
CREATE POLICY "Admins view payment events"
  ON public.payment_events
  FOR SELECT
  TO authenticated
  USING (public.is_admin());
