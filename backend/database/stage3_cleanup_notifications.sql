-- ============================================================
-- Etapa 3 — Limpieza opcional de restos de notificaciones push
--
-- Este script es opcional. No es necesario para que la app funcione.
-- Sirve si ya se creó focus_session.notified_at y su índice, o si
-- existe la tabla push_subscription de una prueba anterior.
--
-- Es seguro porque:
--   - notified_at es una columna nueva y no contiene datos de negocio.
--   - push_subscription solo guardaba suscripciones de notificaciones.
-- ============================================================

BEGIN;

DROP INDEX IF EXISTS focus_session_pending_notification_idx;
ALTER TABLE focus_session DROP COLUMN IF EXISTS notified_at;
DROP TABLE IF EXISTS push_subscription;

COMMIT;
