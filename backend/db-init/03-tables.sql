-- Tablas de SGIT-MSP, una sección por schema (bounded context). Los microservicios nunca crean ni alteran tablas
-- (synchronize: false): todo cambio de esquema se agrega aquí, o en un script nuevo numerado, y se aplica con psql.
-- Generado con pg_dump --schema-only a partir del modelo vigente; las referencias entre schemas son por UUID, sin FK.
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA public;
--
-- PostgreSQL database dump
--


-- Dumped from database version 17.11 (Debian 17.11-1.pgdg13+2)
-- Dumped by pg_dump version 17.11 (Debian 17.11-1.pgdg13+2)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: audit; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS audit;


--
-- Name: catalog; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS catalog;


--
-- Name: inventory; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS inventory;


--
-- Name: organization; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS organization;


--
-- Name: security; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS security;


--
-- Name: catalog_kind; Type: TYPE; Schema: catalog; Owner: -
--

CREATE TYPE catalog.catalog_kind AS ENUM (
    'INSTITUCIONAL',
    'TECNOLOGICO'
);


--
-- Name: catalog_request_status; Type: TYPE; Schema: catalog; Owner: -
--

CREATE TYPE catalog.catalog_request_status AS ENUM (
    'PENDIENTE',
    'APROBADA',
    'RECHAZADA'
);


--
-- Name: evaluation_answer_value; Type: TYPE; Schema: inventory; Owner: -
--

CREATE TYPE inventory.evaluation_answer_value AS ENUM (
    'SI',
    'NO',
    'NA'
);


--
-- Name: import_batch_status; Type: TYPE; Schema: inventory; Owner: -
--

CREATE TYPE inventory.import_batch_status AS ENUM (
    'VALIDADO',
    'CON_ERRORES',
    'IMPORTADO'
);


--
-- Name: inventory_context; Type: TYPE; Schema: inventory; Owner: -
--

CREATE TYPE inventory.inventory_context AS ENUM (
    'INFRAESTRUCTURA_FISICA',
    'ENERGIA_ELECTRICA',
    'SERVIDORES',
    'EQUIPOS_RED',
    'RED_LAN',
    'FIREWALL',
    'EQUIPOS_USUARIO_FINAL',
    'SERVICIOS_INTERNET'
);


--
-- Name: inventory_version_status; Type: TYPE; Schema: inventory; Owner: -
--

CREATE TYPE inventory.inventory_version_status AS ENUM (
    'EN_EDICION',
    'PENDIENTE_REVISION',
    'APROBADO',
    'OBSERVADO',
    'HISTORICO'
);


--
-- Name: transfer_status; Type: TYPE; Schema: inventory; Owner: -
--

CREATE TYPE inventory.transfer_status AS ENUM (
    'SOLICITADO',
    'RECIBIDO',
    'CANCELADO'
);


--
-- Name: inventory_context; Type: TYPE; Schema: organization; Owner: -
--

CREATE TYPE organization.inventory_context AS ENUM (
    'INFRAESTRUCTURA_FISICA',
    'ENERGIA_ELECTRICA',
    'SERVIDORES',
    'EQUIPOS_RED',
    'RED_LAN',
    'FIREWALL',
    'EQUIPOS_USUARIO_FINAL',
    'SERVICIOS_INTERNET'
);


--
-- Name: unit_type; Type: TYPE; Schema: organization; Owner: -
--

CREATE TYPE organization.unit_type AS ENUM (
    'MSP',
    'PLANTA_CENTRAL',
    'DIRECCION_PROVINCIAL',
    'OFICINA_TECNICA',
    'ESTABLECIMIENTO_SALUD'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: audit_event; Type: TABLE; Schema: audit; Owner: -
--

CREATE TABLE audit.audit_event (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    occurred_at timestamp with time zone NOT NULL,
    actor_id uuid,
    actor_username character varying(60),
    action character varying(60) NOT NULL,
    entity character varying(60) NOT NULL,
    entity_id character varying(120),
    unit_id uuid,
    before jsonb,
    after jsonb,
    source character varying(40) NOT NULL,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: catalog; Type: TABLE; Schema: catalog; Owner: -
--

CREATE TABLE catalog.catalog (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    row_version integer DEFAULT 1 NOT NULL,
    code character varying(50) NOT NULL,
    name character varying(120) NOT NULL,
    kind catalog.catalog_kind NOT NULL,
    parent_catalog_code character varying(50)
);


--
-- Name: catalog_item; Type: TABLE; Schema: catalog; Owner: -
--

CREATE TABLE catalog.catalog_item (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    row_version integer DEFAULT 1 NOT NULL,
    catalog_id uuid NOT NULL,
    name character varying(150) NOT NULL,
    normalized_name character varying(150) NOT NULL,
    parent_item_id uuid,
    sort integer DEFAULT 0 NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_by uuid
);


--
-- Name: catalog_request; Type: TABLE; Schema: catalog; Owner: -
--

CREATE TABLE catalog.catalog_request (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    row_version integer DEFAULT 1 NOT NULL,
    catalog_code character varying(50) NOT NULL,
    proposed_value character varying(150) NOT NULL,
    parent_item_id uuid,
    reason text,
    status catalog.catalog_request_status DEFAULT 'PENDIENTE'::catalog.catalog_request_status NOT NULL,
    requested_by uuid NOT NULL,
    requested_by_username character varying(60) NOT NULL,
    resolved_by uuid,
    resolved_at timestamp with time zone,
    resolution text
);


--
-- Name: context_state; Type: TABLE; Schema: inventory; Owner: -
--

CREATE TABLE inventory.context_state (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    version_id uuid NOT NULL,
    context inventory.inventory_context NOT NULL,
    not_applicable boolean DEFAULT false NOT NULL,
    justification character varying(500)
);


--
-- Name: equipment; Type: TABLE; Schema: inventory; Owner: -
--

CREATE TABLE inventory.equipment (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    unit_id uuid NOT NULL,
    context inventory.inventory_context NOT NULL,
    owner_id uuid NOT NULL,
    code character varying(80) NOT NULL,
    origin character varying(20) DEFAULT 'MANUAL'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid NOT NULL
);


--
-- Name: equipment_record; Type: TABLE; Schema: inventory; Owner: -
--

CREATE TABLE inventory.equipment_record (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    version_id uuid NOT NULL,
    equipment_id uuid NOT NULL,
    context inventory.inventory_context NOT NULL,
    attributes jsonb NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: evaluation_answer; Type: TABLE; Schema: inventory; Owner: -
--

CREATE TABLE inventory.evaluation_answer (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    version_id uuid NOT NULL,
    context inventory.inventory_context NOT NULL,
    question_code character varying(5) NOT NULL,
    answer inventory.evaluation_answer_value NOT NULL,
    justification character varying(500),
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: import_batch; Type: TABLE; Schema: inventory; Owner: -
--

CREATE TABLE inventory.import_batch (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    row_version integer DEFAULT 1 NOT NULL,
    unit_id uuid NOT NULL,
    context inventory.inventory_context NOT NULL,
    file_name character varying(255) NOT NULL,
    status inventory.import_batch_status NOT NULL,
    total_rows integer DEFAULT 0 NOT NULL,
    valid_rows integer DEFAULT 0 NOT NULL,
    error_rows integer DEFAULT 0 NOT NULL,
    duplicates integer DEFAULT 0 NOT NULL,
    errors jsonb DEFAULT '[]'::jsonb NOT NULL,
    rows jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_by uuid NOT NULL,
    imported_at timestamp with time zone
);


--
-- Name: internet_link; Type: TABLE; Schema: inventory; Owner: -
--

CREATE TABLE inventory.internet_link (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    version_id uuid NOT NULL,
    link_identifier character varying(100) NOT NULL,
    attributes jsonb NOT NULL
);


--
-- Name: inventory; Type: TABLE; Schema: inventory; Owner: -
--

CREATE TABLE inventory.inventory (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    unit_id uuid NOT NULL,
    current_version_id uuid,
    draft_version_id uuid,
    last_number integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: inventory_version; Type: TABLE; Schema: inventory; Owner: -
--

CREATE TABLE inventory.inventory_version (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    row_version integer DEFAULT 1 NOT NULL,
    inventory_id uuid NOT NULL,
    unit_id uuid NOT NULL,
    number integer NOT NULL,
    status inventory.inventory_version_status DEFAULT 'EN_EDICION'::inventory.inventory_version_status NOT NULL,
    based_on_version_id uuid,
    enabled_contexts jsonb DEFAULT '[]'::jsonb NOT NULL,
    progress numeric(5,2) DEFAULT '0'::numeric NOT NULL,
    created_by uuid NOT NULL,
    created_by_username character varying(60) NOT NULL,
    submitted_at timestamp with time zone,
    submitted_by uuid,
    submitted_by_username character varying(60),
    reviewed_at timestamp with time zone,
    reviewed_by uuid,
    reviewed_by_username character varying(60)
);


--
-- Name: lan_aggregate; Type: TABLE; Schema: inventory; Owner: -
--

CREATE TABLE inventory.lan_aggregate (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    version_id uuid NOT NULL,
    attributes jsonb NOT NULL
);


--
-- Name: review_observation; Type: TABLE; Schema: inventory; Owner: -
--

CREATE TABLE inventory.review_observation (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    version_id uuid NOT NULL,
    context inventory.inventory_context,
    observation text NOT NULL,
    actor_id uuid NOT NULL,
    actor_username character varying(60) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: transfer; Type: TABLE; Schema: inventory; Owner: -
--

CREATE TABLE inventory.transfer (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    row_version integer DEFAULT 1 NOT NULL,
    equipment_id uuid NOT NULL,
    equipment_code character varying(80) NOT NULL,
    origin_unit_id uuid NOT NULL,
    destination_unit_id uuid NOT NULL,
    status inventory.transfer_status DEFAULT 'SOLICITADO'::inventory.transfer_status NOT NULL,
    transfer_date date NOT NULL,
    reason_id uuid NOT NULL,
    notes text,
    requested_by uuid NOT NULL,
    requested_by_username character varying(60) NOT NULL,
    received_by uuid,
    received_by_username character varying(60),
    received_at timestamp with time zone,
    reception_notes text
);


--
-- Name: context_config; Type: TABLE; Schema: organization; Owner: -
--

CREATE TABLE organization.context_config (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    unit_type organization.unit_type NOT NULL,
    context organization.inventory_context NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: org_unit; Type: TABLE; Schema: organization; Owner: -
--

CREATE TABLE organization.org_unit (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    row_version integer DEFAULT 1 NOT NULL,
    type organization.unit_type NOT NULL,
    official_code character varying(30) NOT NULL,
    name character varying(200) NOT NULL,
    typology_id uuid,
    parent_id uuid,
    path character varying(1000) DEFAULT '/'::character varying NOT NULL,
    active boolean DEFAULT true NOT NULL,
    is_demo boolean DEFAULT false NOT NULL
);


--
-- Name: profile; Type: TABLE; Schema: security; Owner: -
--

CREATE TABLE security.profile (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    row_version integer DEFAULT 1 NOT NULL,
    code character varying(30) NOT NULL,
    name character varying(100) NOT NULL,
    description character varying(255),
    active boolean DEFAULT true NOT NULL
);


--
-- Name: profile_permission; Type: TABLE; Schema: security; Owner: -
--

CREATE TABLE security.profile_permission (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    profile_id uuid NOT NULL,
    permission character varying(60) NOT NULL
);


--
-- Name: user_account; Type: TABLE; Schema: security; Owner: -
--

CREATE TABLE security.user_account (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    row_version integer DEFAULT 1 NOT NULL,
    username character varying(60) NOT NULL,
    email character varying(150) NOT NULL,
    full_name character varying(150) NOT NULL,
    keycloak_id uuid,
    profile_id uuid NOT NULL,
    active boolean DEFAULT true NOT NULL,
    last_login_at timestamp with time zone
);


--
-- Name: user_unit; Type: TABLE; Schema: security; Owner: -
--

CREATE TABLE security.user_unit (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    user_id uuid NOT NULL,
    unit_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: audit_event PK_481efbe8b0a403efe3f47a6528f; Type: CONSTRAINT; Schema: audit; Owner: -
--

ALTER TABLE ONLY audit.audit_event
    ADD CONSTRAINT "PK_481efbe8b0a403efe3f47a6528f" PRIMARY KEY (id);


--
-- Name: catalog_request PK_502212d0fed2408e9b273b227d6; Type: CONSTRAINT; Schema: catalog; Owner: -
--

ALTER TABLE ONLY catalog.catalog_request
    ADD CONSTRAINT "PK_502212d0fed2408e9b273b227d6" PRIMARY KEY (id);


--
-- Name: catalog PK_782754bded12b4e75ad4afff913; Type: CONSTRAINT; Schema: catalog; Owner: -
--

ALTER TABLE ONLY catalog.catalog
    ADD CONSTRAINT "PK_782754bded12b4e75ad4afff913" PRIMARY KEY (id);


--
-- Name: catalog_item PK_8996a1f608499554f35bec8601e; Type: CONSTRAINT; Schema: catalog; Owner: -
--

ALTER TABLE ONLY catalog.catalog_item
    ADD CONSTRAINT "PK_8996a1f608499554f35bec8601e" PRIMARY KEY (id);


--
-- Name: catalog UQ_86b3e64f027774e685b629551e8; Type: CONSTRAINT; Schema: catalog; Owner: -
--

ALTER TABLE ONLY catalog.catalog
    ADD CONSTRAINT "UQ_86b3e64f027774e685b629551e8" UNIQUE (code);


--
-- Name: equipment PK_0722e1b9d6eb19f5874c1678740; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.equipment
    ADD CONSTRAINT "PK_0722e1b9d6eb19f5874c1678740" PRIMARY KEY (id);


--
-- Name: evaluation_answer PK_26adcf2e8e65214d2558b8f6910; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.evaluation_answer
    ADD CONSTRAINT "PK_26adcf2e8e65214d2558b8f6910" PRIMARY KEY (id);


--
-- Name: review_observation PK_4ce2116d769ecb871a40fc9c634; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.review_observation
    ADD CONSTRAINT "PK_4ce2116d769ecb871a40fc9c634" PRIMARY KEY (id);


--
-- Name: internet_link PK_5e3e1113892c8915e4bac35de38; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.internet_link
    ADD CONSTRAINT "PK_5e3e1113892c8915e4bac35de38" PRIMARY KEY (id);


--
-- Name: inventory PK_82aa5da437c5bbfb80703b08309; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.inventory
    ADD CONSTRAINT "PK_82aa5da437c5bbfb80703b08309" PRIMARY KEY (id);


--
-- Name: context_state PK_899f3bad1c028f0a170053e25fd; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.context_state
    ADD CONSTRAINT "PK_899f3bad1c028f0a170053e25fd" PRIMARY KEY (id);


--
-- Name: inventory_version PK_8a6bf0eacea3c44845f499ebf21; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.inventory_version
    ADD CONSTRAINT "PK_8a6bf0eacea3c44845f499ebf21" PRIMARY KEY (id);


--
-- Name: lan_aggregate PK_e7ca13e1e77b7a9f59a62ff85ce; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.lan_aggregate
    ADD CONSTRAINT "PK_e7ca13e1e77b7a9f59a62ff85ce" PRIMARY KEY (id);


--
-- Name: equipment_record PK_e82b9d1e63958965580aa20b5d7; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.equipment_record
    ADD CONSTRAINT "PK_e82b9d1e63958965580aa20b5d7" PRIMARY KEY (id);


--
-- Name: import_batch PK_f408daa3bbc77ffc37eca041312; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.import_batch
    ADD CONSTRAINT "PK_f408daa3bbc77ffc37eca041312" PRIMARY KEY (id);


--
-- Name: transfer PK_fd9ddbdd49a17afcbe014401295; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.transfer
    ADD CONSTRAINT "PK_fd9ddbdd49a17afcbe014401295" PRIMARY KEY (id);


--
-- Name: inventory_version UQ_1888b520cc1f6df97655e6b90b2; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.inventory_version
    ADD CONSTRAINT "UQ_1888b520cc1f6df97655e6b90b2" UNIQUE (inventory_id, number);


--
-- Name: equipment_record UQ_29f701f2a1bff9d990c1d692a84; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.equipment_record
    ADD CONSTRAINT "UQ_29f701f2a1bff9d990c1d692a84" UNIQUE (version_id, equipment_id);


--
-- Name: inventory UQ_2ab1b938e0b408de0a2dde53b81; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.inventory
    ADD CONSTRAINT "UQ_2ab1b938e0b408de0a2dde53b81" UNIQUE (unit_id);


--
-- Name: internet_link UQ_62bb0fccb8d625f2f7e52d8c2fe; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.internet_link
    ADD CONSTRAINT "UQ_62bb0fccb8d625f2f7e52d8c2fe" UNIQUE (version_id, link_identifier);


--
-- Name: evaluation_answer UQ_b20b387372fa14548566b3340ce; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.evaluation_answer
    ADD CONSTRAINT "UQ_b20b387372fa14548566b3340ce" UNIQUE (version_id, question_code);


--
-- Name: context_state UQ_e38242612f14ace170a8371dc89; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.context_state
    ADD CONSTRAINT "UQ_e38242612f14ace170a8371dc89" UNIQUE (version_id, context);


--
-- Name: equipment uq_equipment_unit_code; Type: CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.equipment
    ADD CONSTRAINT uq_equipment_unit_code UNIQUE (unit_id, code);


--
-- Name: context_config PK_af40427e5faa9c789f5adb5b0ec; Type: CONSTRAINT; Schema: organization; Owner: -
--

ALTER TABLE ONLY organization.context_config
    ADD CONSTRAINT "PK_af40427e5faa9c789f5adb5b0ec" PRIMARY KEY (id);


--
-- Name: org_unit PK_ba1c59043dc14bb66023c1d07c7; Type: CONSTRAINT; Schema: organization; Owner: -
--

ALTER TABLE ONLY organization.org_unit
    ADD CONSTRAINT "PK_ba1c59043dc14bb66023c1d07c7" PRIMARY KEY (id);


--
-- Name: context_config UQ_75608cd4cfcab13c2af1b61790a; Type: CONSTRAINT; Schema: organization; Owner: -
--

ALTER TABLE ONLY organization.context_config
    ADD CONSTRAINT "UQ_75608cd4cfcab13c2af1b61790a" UNIQUE (unit_type, context);


--
-- Name: org_unit UQ_ec734411c5ae98689990dd41a43; Type: CONSTRAINT; Schema: organization; Owner: -
--

ALTER TABLE ONLY organization.org_unit
    ADD CONSTRAINT "UQ_ec734411c5ae98689990dd41a43" UNIQUE (type, official_code);


--
-- Name: profile PK_3dd8bfc97e4a77c70971591bdcb; Type: CONSTRAINT; Schema: security; Owner: -
--

ALTER TABLE ONLY security.profile
    ADD CONSTRAINT "PK_3dd8bfc97e4a77c70971591bdcb" PRIMARY KEY (id);


--
-- Name: user_account PK_6acfec7285fdf9f463462de3e9f; Type: CONSTRAINT; Schema: security; Owner: -
--

ALTER TABLE ONLY security.user_account
    ADD CONSTRAINT "PK_6acfec7285fdf9f463462de3e9f" PRIMARY KEY (id);


--
-- Name: profile_permission PK_9c7e16b7c8a37ffb84a2cc6fcf0; Type: CONSTRAINT; Schema: security; Owner: -
--

ALTER TABLE ONLY security.profile_permission
    ADD CONSTRAINT "PK_9c7e16b7c8a37ffb84a2cc6fcf0" PRIMARY KEY (id);


--
-- Name: user_unit PK_aecee70118de07f1ad94de52102; Type: CONSTRAINT; Schema: security; Owner: -
--

ALTER TABLE ONLY security.user_unit
    ADD CONSTRAINT "PK_aecee70118de07f1ad94de52102" PRIMARY KEY (id);


--
-- Name: profile_permission UQ_13af026f1c32ba8f11cdbe89acd; Type: CONSTRAINT; Schema: security; Owner: -
--

ALTER TABLE ONLY security.profile_permission
    ADD CONSTRAINT "UQ_13af026f1c32ba8f11cdbe89acd" UNIQUE (profile_id, permission);


--
-- Name: user_account UQ_3c4d4fae641bf9048ad324ee0d9; Type: CONSTRAINT; Schema: security; Owner: -
--

ALTER TABLE ONLY security.user_account
    ADD CONSTRAINT "UQ_3c4d4fae641bf9048ad324ee0d9" UNIQUE (username);


--
-- Name: user_account UQ_56a0e4bcec2b5411beafa47ffa5; Type: CONSTRAINT; Schema: security; Owner: -
--

ALTER TABLE ONLY security.user_account
    ADD CONSTRAINT "UQ_56a0e4bcec2b5411beafa47ffa5" UNIQUE (email);


--
-- Name: user_unit UQ_6684843228c331e7d23afcca96d; Type: CONSTRAINT; Schema: security; Owner: -
--

ALTER TABLE ONLY security.user_unit
    ADD CONSTRAINT "UQ_6684843228c331e7d23afcca96d" UNIQUE (user_id, unit_id);


--
-- Name: user_account UQ_a8d70701f058b624ea063582dc9; Type: CONSTRAINT; Schema: security; Owner: -
--

ALTER TABLE ONLY security.user_account
    ADD CONSTRAINT "UQ_a8d70701f058b624ea063582dc9" UNIQUE (keycloak_id);


--
-- Name: profile UQ_ec49dd4bcbdee70e6db31220369; Type: CONSTRAINT; Schema: security; Owner: -
--

ALTER TABLE ONLY security.profile
    ADD CONSTRAINT "UQ_ec49dd4bcbdee70e6db31220369" UNIQUE (code);


--
-- Name: IDX_45452915f68f5a171bc4107b9e; Type: INDEX; Schema: audit; Owner: -
--

CREATE INDEX "IDX_45452915f68f5a171bc4107b9e" ON audit.audit_event USING btree (action);


--
-- Name: IDX_60dc8b662ce0cdc504dc3761b7; Type: INDEX; Schema: audit; Owner: -
--

CREATE INDEX "IDX_60dc8b662ce0cdc504dc3761b7" ON audit.audit_event USING btree (unit_id);


--
-- Name: IDX_806add0204f192a9f867d0515c; Type: INDEX; Schema: audit; Owner: -
--

CREATE INDEX "IDX_806add0204f192a9f867d0515c" ON audit.audit_event USING btree (occurred_at);


--
-- Name: IDX_8e9d45847131441c0d33afb025; Type: INDEX; Schema: audit; Owner: -
--

CREATE INDEX "IDX_8e9d45847131441c0d33afb025" ON audit.audit_event USING btree (entity, entity_id);


--
-- Name: IDX_f44b7e9c0d50176bc07e018f63; Type: INDEX; Schema: audit; Owner: -
--

CREATE INDEX "IDX_f44b7e9c0d50176bc07e018f63" ON audit.audit_event USING btree (actor_id);


--
-- Name: IDX_fedbcb1b1fb1e20c5d55410f1a; Type: INDEX; Schema: catalog; Owner: -
--

CREATE UNIQUE INDEX "IDX_fedbcb1b1fb1e20c5d55410f1a" ON catalog.catalog_item USING btree (catalog_id, normalized_name, parent_item_id);


--
-- Name: IDX_06ebd76b25a78d34e3a833a658; Type: INDEX; Schema: inventory; Owner: -
--

CREATE INDEX "IDX_06ebd76b25a78d34e3a833a658" ON inventory.equipment_record USING btree (version_id);


--
-- Name: IDX_0ff6f18021d518ece27955d626; Type: INDEX; Schema: inventory; Owner: -
--

CREATE INDEX "IDX_0ff6f18021d518ece27955d626" ON inventory.import_batch USING btree (unit_id);


--
-- Name: IDX_3a25432c459eca578446a757f5; Type: INDEX; Schema: inventory; Owner: -
--

CREATE INDEX "IDX_3a25432c459eca578446a757f5" ON inventory.transfer USING btree (status);


--
-- Name: IDX_42be20e7bf9ae4ad54dbf378cf; Type: INDEX; Schema: inventory; Owner: -
--

CREATE INDEX "IDX_42be20e7bf9ae4ad54dbf378cf" ON inventory.transfer USING btree (destination_unit_id);


--
-- Name: IDX_47404ea8b500b7a6cc14aae3c1; Type: INDEX; Schema: inventory; Owner: -
--

CREATE INDEX "IDX_47404ea8b500b7a6cc14aae3c1" ON inventory.transfer USING btree (equipment_id);


--
-- Name: IDX_4fd0edfadc9420f9384029f63b; Type: INDEX; Schema: inventory; Owner: -
--

CREATE INDEX "IDX_4fd0edfadc9420f9384029f63b" ON inventory.internet_link USING btree (version_id);


--
-- Name: IDX_64542faaf7b8eef36e8a9ebec4; Type: INDEX; Schema: inventory; Owner: -
--

CREATE INDEX "IDX_64542faaf7b8eef36e8a9ebec4" ON inventory.inventory_version USING btree (unit_id);


--
-- Name: IDX_6bd81b1403ee87d11874751845; Type: INDEX; Schema: inventory; Owner: -
--

CREATE INDEX "IDX_6bd81b1403ee87d11874751845" ON inventory.equipment USING btree (unit_id);


--
-- Name: IDX_6c618299f2d1e82162c5d34225; Type: INDEX; Schema: inventory; Owner: -
--

CREATE INDEX "IDX_6c618299f2d1e82162c5d34225" ON inventory.review_observation USING btree (version_id);


--
-- Name: IDX_7521d31cc00b00bdbec31d0b94; Type: INDEX; Schema: inventory; Owner: -
--

CREATE INDEX "IDX_7521d31cc00b00bdbec31d0b94" ON inventory.inventory_version USING btree (status);


--
-- Name: IDX_bbfbdeb70aa08f78b5890b915c; Type: INDEX; Schema: inventory; Owner: -
--

CREATE INDEX "IDX_bbfbdeb70aa08f78b5890b915c" ON inventory.equipment_record USING btree (context);


--
-- Name: IDX_c60e89a0ccf8bb559eaed74177; Type: INDEX; Schema: inventory; Owner: -
--

CREATE INDEX "IDX_c60e89a0ccf8bb559eaed74177" ON inventory.lan_aggregate USING btree (version_id);


--
-- Name: IDX_e902899b36d7b4e06db31e54f6; Type: INDEX; Schema: inventory; Owner: -
--

CREATE INDEX "IDX_e902899b36d7b4e06db31e54f6" ON inventory.transfer USING btree (origin_unit_id);


--
-- Name: IDX_0117a7a7034d2b27b734efa7c3; Type: INDEX; Schema: organization; Owner: -
--

CREATE INDEX "IDX_0117a7a7034d2b27b734efa7c3" ON organization.org_unit USING btree (path);


--
-- Name: IDX_f86a5fc71d7f37a488d8741165; Type: INDEX; Schema: organization; Owner: -
--

CREATE INDEX "IDX_f86a5fc71d7f37a488d8741165" ON organization.org_unit USING btree (name);


--
-- Name: catalog_item FK_7b5b16554fb24ec3787ede20fc8; Type: FK CONSTRAINT; Schema: catalog; Owner: -
--

ALTER TABLE ONLY catalog.catalog_item
    ADD CONSTRAINT "FK_7b5b16554fb24ec3787ede20fc8" FOREIGN KEY (catalog_id) REFERENCES catalog.catalog(id);


--
-- Name: equipment_record FK_9a377ad0486d3ccdc85f99201a3; Type: FK CONSTRAINT; Schema: inventory; Owner: -
--

ALTER TABLE ONLY inventory.equipment_record
    ADD CONSTRAINT "FK_9a377ad0486d3ccdc85f99201a3" FOREIGN KEY (equipment_id) REFERENCES inventory.equipment(id);


--
-- Name: org_unit FK_b8e4301109a2850200ba2c7c512; Type: FK CONSTRAINT; Schema: organization; Owner: -
--

ALTER TABLE ONLY organization.org_unit
    ADD CONSTRAINT "FK_b8e4301109a2850200ba2c7c512" FOREIGN KEY (parent_id) REFERENCES organization.org_unit(id);


--
-- Name: user_account FK_9b95c118e196f2b10ce08cf859a; Type: FK CONSTRAINT; Schema: security; Owner: -
--

ALTER TABLE ONLY security.user_account
    ADD CONSTRAINT "FK_9b95c118e196f2b10ce08cf859a" FOREIGN KEY (profile_id) REFERENCES security.profile(id);


--
-- Name: user_unit FK_9f8e28864adc66ade704b902a25; Type: FK CONSTRAINT; Schema: security; Owner: -
--

ALTER TABLE ONLY security.user_unit
    ADD CONSTRAINT "FK_9f8e28864adc66ade704b902a25" FOREIGN KEY (user_id) REFERENCES security.user_account(id) ON DELETE CASCADE;


--
-- Name: profile_permission FK_f987696ae26dd9e18ef76f5235c; Type: FK CONSTRAINT; Schema: security; Owner: -
--

ALTER TABLE ONLY security.profile_permission
    ADD CONSTRAINT "FK_f987696ae26dd9e18ef76f5235c" FOREIGN KEY (profile_id) REFERENCES security.profile(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--


