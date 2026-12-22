-- Trazzo IA: imágenes. La tabla hace de cola: la API agrega filas y el otro
-- proceso las toma. Si se cae, otro la retoma cuando pasa un rato.
alter table app.ai_requests add column started_at timestamptz;

-- Pedir dos veces lo mismo no cobra dos veces.
grant insert, update on app.idempotency_keys to app_service;
