-- ================================================================
-- 031: Remove duplicate push for connection_request
--
-- Migration 007 has on_connection_insert_push that pushes via FCM
-- when a connections row is inserted. Migration 016 ALSO inserts
-- a notifications row for that same event, and migration 030 now
-- pushes for every notifications INSERT. Result: connection_request
-- pushes twice.
--
-- Fix: drop the legacy 007 connection trigger. 030 is the single
-- source of push truth for everything except messages (which have
-- no notifications row, so 007's message trigger stays).
-- ================================================================

DROP TRIGGER IF EXISTS trg_connection_push ON public.connections;
DROP FUNCTION IF EXISTS public.on_connection_insert_push();
