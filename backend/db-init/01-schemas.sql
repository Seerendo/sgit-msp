-- Un schema por microservicio (bounded context). Las referencias entre schemas son por UUID, sin FK cruzadas.
CREATE SCHEMA IF NOT EXISTS security;
CREATE SCHEMA IF NOT EXISTS organization;
CREATE SCHEMA IF NOT EXISTS catalog;
CREATE SCHEMA IF NOT EXISTS inventory;
CREATE SCHEMA IF NOT EXISTS audit;
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
