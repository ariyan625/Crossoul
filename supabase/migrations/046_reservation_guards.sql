-- ================================================================
-- 046: Harden create_reservation_atomic (red-team round 3 follow-up).
--
--   The RPC took p_user_id as a client parameter and inserted it verbatim — a
--   user could book reservations FOR ANOTHER user (spoof a victim's bookings).
--   It also did no input validation (negative/huge seats, past dates).
--
--   Fix: ignore p_user_id, always insert auth.uid(); validate seats (1..capacity)
--   and require a future timeslot. Signature unchanged (the client still passes
--   p_user_id; it's just no longer trusted), so no app change needed.
--
--   Idempotent.
-- ================================================================

CREATE OR REPLACE FUNCTION public.create_reservation_atomic(
  p_user_id      UUID,
  p_cafe_id      UUID,
  p_scheduled_at TIMESTAMPTZ,
  p_seats        INTEGER
)
RETURNS public.reservations
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid      UUID := auth.uid();
  v_booked   INTEGER;
  v_capacity INTEGER := 20;   -- seats per timeslot
  v_result   public.reservations;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;
  IF p_seats IS NULL OR p_seats < 1 OR p_seats > v_capacity THEN
    RAISE EXCEPTION 'INVALID_SEATS: must be between 1 and %', v_capacity;
  END IF;
  IF p_scheduled_at IS NULL OR p_scheduled_at < now() THEN
    RAISE EXCEPTION 'INVALID_TIME: reservation must be in the future';
  END IF;

  -- Serialize the capacity check per (cafe, hour).
  PERFORM pg_advisory_xact_lock(
    hashtext(p_cafe_id::text || date_trunc('hour', p_scheduled_at)::text)
  );

  SELECT COALESCE(SUM(seats), 0) INTO v_booked
  FROM public.reservations
  WHERE cafe_id      = p_cafe_id
    AND scheduled_at = p_scheduled_at
    AND status NOT IN ('cancelled', 'no_show');

  IF (v_booked + p_seats) > v_capacity THEN
    RAISE EXCEPTION 'SLOT_FULL: No capacity left for this time slot (% of % seats taken)',
      v_booked, v_capacity;
  END IF;

  -- user_id is auth.uid(), NEVER the client-supplied p_user_id.
  INSERT INTO public.reservations (user_id, cafe_id, scheduled_at, seats, status)
  VALUES (v_uid, p_cafe_id, p_scheduled_at, p_seats, 'confirmed')
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_reservation_atomic(UUID, UUID, TIMESTAMPTZ, INTEGER) TO authenticated;
