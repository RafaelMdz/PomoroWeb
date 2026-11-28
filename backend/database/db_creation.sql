-- Active: 1795750138471@@127.0.0.1@5432@Pomodoro@public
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
--Modificar la tabla task SIN romper ni borrar las tareas de la Etapa 1
ALTER TABLE task
    ADD COLUMN IF NOT EXISTS user_id bigint REFERENCES app_user(id) ON DELETE CASCADE;
--Índice compuesto parcial en task para lecturas/escrituras a >1000 req/s:
--    Optimiza: SELECT ... FROM task WHERE state_task = true AND user_id = $1 ORDER BY created_at ASC
CREATE INDEX IF NOT EXISTS task_active_user_created_idx
    ON task (user_id, created_at ASC)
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