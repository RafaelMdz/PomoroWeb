-- ============================================================
-- Etapa 3 — Aseguramiento de esquema y triggers
-- Sin Web Push ni suscripciones.
--
-- Cómo usar:
--   1. Base nueva: ejecutar db_creation.sql y después este archivo.
--   2. Base existente de la Etapa 2: ejecutar solo este archivo.
--
-- Es idempotente: se puede ejecutar varias veces sin perder datos.
-- No crea ni toca la tabla push_subscription.
-- Si la tabla focus_session ya tiene notified_at, este script no la
-- elimina; para limpiar ese resto opcional usa
-- stage3_cleanup_notifications.sql.
-- ============================================================

BEGIN;

-- 1. Proyectos -------------------------------------------------
CREATE TABLE IF NOT EXISTS project (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 60),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    state_project boolean NOT NULL DEFAULT true
);

-- Un usuario no puede tener dos proyectos activos con el mismo nombre
CREATE UNIQUE INDEX IF NOT EXISTS project_active_user_name_idx
    ON project (user_id, lower(trim(name)))
    WHERE state_project = true;

-- 2. Columnas de task -----------------------------------------
ALTER TABLE task
    ADD COLUMN IF NOT EXISTS user_id bigint
    REFERENCES app_user(id) ON DELETE CASCADE;

ALTER TABLE task
    ADD COLUMN IF NOT EXISTS project_id bigint
    REFERENCES project(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS task_project_idx
    ON task (project_id)
    WHERE state_task = true;

-- 3. Sesiones de pomodoro y descanso ---------------------------
CREATE TABLE IF NOT EXISTS focus_session (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    task_id bigint REFERENCES task(id) ON DELETE SET NULL,
    project_id bigint REFERENCES project(id) ON DELETE SET NULL,
    session_type text NOT NULL
        CHECK (session_type IN ('pomodoro', 'short_break', 'long_break')),
    status text NOT NULL DEFAULT 'running'
        CHECK (status IN ('running', 'paused', 'completed', 'skipped', 'cancelled')),
    planned_seconds integer NOT NULL CHECK (planned_seconds > 0),
    remaining_seconds integer NOT NULL CHECK (remaining_seconds >= 0),
    started_at timestamptz NOT NULL DEFAULT now(),
    ends_at timestamptz,
    ended_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT focus_session_remaining_not_greater
        CHECK (remaining_seconds <= planned_seconds),
    CONSTRAINT focus_session_running_has_end
        CHECK (status <> 'running' OR ends_at IS NOT NULL),
    CONSTRAINT focus_session_completed_has_end
        CHECK (status <> 'completed' OR ended_at IS NOT NULL)
);

-- Un solo temporizador activo por usuario, aunque tenga varias pestañas
CREATE UNIQUE INDEX IF NOT EXISTS focus_session_one_active_per_user_idx
    ON focus_session (user_id)
    WHERE status IN ('running', 'paused');

CREATE INDEX IF NOT EXISTS focus_session_user_started_idx
    ON focus_session (user_id, started_at DESC);

-- Acelera los reportes de pomodoros completados
CREATE INDEX IF NOT EXISTS focus_session_completed_user_end_idx
    ON focus_session (user_id, session_type, ended_at)
    WHERE status = 'completed';

-- Acelera la búsqueda de sesiones vencidas por el planificador
CREATE INDEX IF NOT EXISTS focus_session_due_idx
    ON focus_session (ends_at)
    WHERE status = 'running';

-- 4. Triggers de la Etapa 2 (por si acaso) --------------------
CREATE OR REPLACE FUNCTION set_task_updated_at()
RETURNS trigger AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS task_set_updated_at ON task;
CREATE TRIGGER task_set_updated_at
BEFORE UPDATE ON task
FOR EACH ROW EXECUTE FUNCTION set_task_updated_at();

DROP TRIGGER IF EXISTS app_user_set_updated_at ON app_user;
CREATE TRIGGER app_user_set_updated_at
BEFORE UPDATE ON app_user
FOR EACH ROW EXECUTE FUNCTION set_task_updated_at();

-- 5. Triggers de la Etapa 3 -----------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS project_set_updated_at ON project;
CREATE TRIGGER project_set_updated_at
BEFORE UPDATE ON project
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS focus_session_set_updated_at ON focus_session;
CREATE TRIGGER focus_session_set_updated_at
BEFORE UPDATE ON focus_session
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Suma el pomodoro a la tarea exactamente una vez al completar
CREATE OR REPLACE FUNCTION increment_task_on_session_complete()
RETURNS trigger AS $$
BEGIN
    IF NEW.status = 'completed'
       AND OLD.status IS DISTINCT FROM 'completed'
       AND NEW.session_type = 'pomodoro'
       AND NEW.task_id IS NOT NULL THEN
        UPDATE task
        SET completed_pomodoros = completed_pomodoros + 1
        WHERE id = NEW.task_id
          AND user_id = NEW.user_id
          AND state_task = true;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS focus_session_increment_task ON focus_session;
CREATE TRIGGER focus_session_increment_task
AFTER UPDATE ON focus_session
FOR EACH ROW EXECUTE FUNCTION increment_task_on_session_complete();

COMMIT;
