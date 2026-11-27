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

-- Función que pone la fecha y hora actuales en updated_at cada vez que se modifica una fila
CREATE OR REPLACE FUNCTION set_task_updated_at()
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
