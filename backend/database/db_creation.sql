-- Active: 1795750138471@@127.0.0.1@5432@Pomodoro@public
-- Esquema completo hasta la Etapa 3, sin Web Push.
-- Para una base existente de la Etapa 2 usar stage3_migration.sql.
-- Tabla de tareas. state_task: true = activa, false = borrada (borrado lógico)
CREATE TABLE IF NOT EXISTS task (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title text NOT NULL CHECK (char_length(trim(title)) > 0),
    estimated_pomodoros integer NOT NULL DEFAULT 1 CHECK (estimated_pomodoros >= 1),
    completed_pomodoros integer NOT NULL DEFAULT 0 CHECK (completed_pomodoros >= 0),
    is_completed boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    state_task boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS app_user (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email text NOT NULL CHECK (char_length(trim(email)) > 0),
    username text NOT NULL CHECK (char_length(trim(username)) > 0),
    password_hash text NOT NULL CHECK (char_length(password_hash) > 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    state_user boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS project (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 60),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    state_project boolean NOT NULL DEFAULT true
);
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

--Modificar la tabla task SIN romper ni borrar las tareas de la Etapa 1
ALTER TABLE task
    ADD COLUMN IF NOT EXISTS user_id bigint REFERENCES app_user(id) ON DELETE CASCADE;
ALTER TABLE task
    ADD COLUMN IF NOT EXISTS project_id bigint
    REFERENCES project(id) ON DELETE SET NULL;
--Índice compuesto parcial en task para lecturas/escrituras a >1000 req/s:
--    Optimiza: SELECT ... FROM task WHERE state_task = true AND user_id = $1 ORDER BY created_at ASC
CREATE INDEX IF NOT EXISTS task_active_user_created_idx
    ON task (user_id, created_at ASC)
    WHERE state_task = true;
CREATE INDEX IF NOT EXISTS task_project_idx
    ON task (project_id)
    WHERE state_task = true;
-- Función que pone la fecha y hora actuales en updated_at cada vez que se modifica una fila
CREATE OR REPLACE FUNCTION set_task_updated_at()
RETURNS trigger AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

--    - Aceleran el login a menos de 1 ms para soportar >1000 req/s.
CREATE UNIQUE INDEX IF NOT EXISTS app_user_active_email_idx
    ON app_user (LOWER(email))
    WHERE state_user = true;

CREATE UNIQUE INDEX IF NOT EXISTS app_user_active_username_idx
    ON app_user (LOWER(username))
    WHERE state_user = true;
CREATE UNIQUE INDEX IF NOT EXISTS project_active_user_name_idx
    ON project (user_id, lower(trim(name)))
    WHERE state_project = true;
CREATE UNIQUE INDEX IF NOT EXISTS focus_session_one_active_per_user_idx
    ON focus_session (user_id)
    WHERE status IN ('running', 'paused');

CREATE INDEX IF NOT EXISTS focus_session_user_started_idx
    ON focus_session (user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS focus_session_completed_user_end_idx
    ON focus_session (user_id, session_type, ended_at)
    WHERE status = 'completed';
    -- Acelera la búsqueda de sesiones vencidas por el planificador
CREATE INDEX IF NOT EXISTS focus_session_due_idx
    ON focus_session (ends_at)
    WHERE status = 'running';

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
-- Ejecuta la función antes de cada UPDATE sobre la tabla task
DROP TRIGGER IF EXISTS task_set_updated_at ON task;
CREATE TRIGGER task_set_updated_at
BEFORE UPDATE ON task
FOR EACH ROW
EXECUTE FUNCTION set_task_updated_at();

 --Trigger para actualizar updated_at en app_user (reutiliza la función de Etapa 1)
DROP TRIGGER IF EXISTS app_user_set_updated_at ON app_user;
CREATE TRIGGER app_user_set_updated_at
BEFORE UPDATE ON app_user
FOR EACH ROW
EXECUTE FUNCTION set_task_updated_at();

DROP TRIGGER IF EXISTS project_set_updated_at ON project;
CREATE TRIGGER project_set_updated_at
BEFORE UPDATE ON project
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS focus_session_set_updated_at ON focus_session;
CREATE TRIGGER focus_session_set_updated_at
BEFORE UPDATE ON focus_session
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 6. Al completar un pomodoro, sumar 1 a la tarea ------------
-- Se hace en la misma transacción para que ocurra una sola vez
-- y para no depender de que el frontend esté abierto.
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
