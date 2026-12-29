-- Reservas recorrentes: cada data da série é uma reserva comum,
-- ligada às outras pelo serie_id.
-- Faça backup antes de rodar:
--   mysqldump -u root -p controle_sala_reuniao > backup.sql
-- Depois:
--   mysql -u root -p controle_sala_reuniao < migrations/004_serie.sql
--
-- Reservas antigas ficam com os campos vazios (NULL): não são de série.

ALTER TABLE reservas
    ADD COLUMN serie_id CHAR(36) NULL AFTER status,
    ADD COLUMN serie_tipo ENUM('DIARIA', 'SEMANAL', 'MENSAL') NULL AFTER serie_id,
    ADD INDEX idx_reservas_serie (serie_id);
