CREATE TYPE "public"."device_type" AS ENUM('olt', 'pon', 'onu');--> statement-breakpoint
CREATE TYPE "public"."olt_status" AS ENUM('online', 'offline');--> statement-breakpoint
CREATE TYPE "public"."onu_status" AS ENUM('online', 'offline', 'los', 'power_off');--> statement-breakpoint
CREATE TYPE "public"."onu_type" AS ENUM('GPON', 'EPON');--> statement-breakpoint
CREATE TYPE "public"."pon_status" AS ENUM('up', 'down', 'not_used');--> statement-breakpoint
CREATE TYPE "public"."severity" AS ENUM('critical', 'warning', 'minor');--> statement-breakpoint
CREATE TYPE "public"."vendor" AS ENUM('VSOL', 'CDATA');--> statement-breakpoint
CREATE TYPE "public"."zone" AS ENUM('BARISAL', 'CHITTAGONG', 'DHAKA', 'KHULNA', 'RAJSHAHI', 'RANGPUR', 'SYLHET');--> statement-breakpoint
CREATE TABLE "alarm" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "alarm_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"device_type" "device_type" NOT NULL,
	"olt_id" integer NOT NULL,
	"pon_port_id" integer,
	"onu_id" integer,
	"zone" "zone" NOT NULL,
	"vendor" "vendor" NOT NULL,
	"severity" "severity" NOT NULL,
	"code" text NOT NULL,
	"reason" text NOT NULL,
	"raised_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cleared_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "live_event" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "live_event_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"topics" text[] NOT NULL,
	"olt_ids" integer[] DEFAULT '{}'::integer[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "olt" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"sys_name" text NOT NULL,
	"ip" text NOT NULL,
	"mac" text NOT NULL,
	"model" text NOT NULL,
	"vendor" "vendor" NOT NULL,
	"zone" "zone" NOT NULL,
	"status" "olt_status" DEFAULT 'online' NOT NULL,
	"temperature" real DEFAULT 0 NOT NULL,
	"cpu_load" real DEFAULT 0 NOT NULL,
	"memory_load" real DEFAULT 0 NOT NULL,
	"status_changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "olt_metric" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "olt_metric_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"olt_id" integer NOT NULL,
	"temperature" real NOT NULL,
	"cpu_load" real NOT NULL,
	"memory_load" real NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "onu" (
	"id" serial PRIMARY KEY NOT NULL,
	"olt_id" integer NOT NULL,
	"pon_port_id" integer NOT NULL,
	"onu_no" smallint NOT NULL,
	"zone" "zone" NOT NULL,
	"vendor" "vendor" NOT NULL,
	"type" "onu_type" NOT NULL,
	"mac" text NOT NULL,
	"customer_id" text NOT NULL,
	"customer_name" text NOT NULL,
	"status" "onu_status" DEFAULT 'online' NOT NULL,
	"temperature" real DEFAULT 0 NOT NULL,
	"voltage" real DEFAULT 0 NOT NULL,
	"bias_current" real DEFAULT 0 NOT NULL,
	"tx_power" real DEFAULT 0 NOT NULL,
	"rx_power" real DEFAULT 0 NOT NULL,
	"status_changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "onu_log" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "onu_log_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"onu_id" integer NOT NULL,
	"event" text NOT NULL,
	"message" text NOT NULL,
	"logged_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pon_port" (
	"id" serial PRIMARY KEY NOT NULL,
	"olt_id" integer NOT NULL,
	"port_no" smallint NOT NULL,
	"status" "pon_status" DEFAULT 'up' NOT NULL,
	"temperature" real DEFAULT 0 NOT NULL,
	"tx_power" real DEFAULT 0 NOT NULL,
	"bias_current" real DEFAULT 0 NOT NULL,
	"voltage" real DEFAULT 0 NOT NULL,
	"status_changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "simulator_state" (
	"id" smallint PRIMARY KEY NOT NULL,
	"last_tick_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_metric_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_prune_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"impersonated_by" text,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"username" text,
	"display_username" text,
	"role" text DEFAULT 'user',
	"banned" boolean DEFAULT false,
	"ban_reason" text,
	"ban_expires" timestamp with time zone,
	CONSTRAINT "user_email_unique" UNIQUE("email"),
	CONSTRAINT "user_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "alarm" ADD CONSTRAINT "alarm_olt_id_olt_id_fk" FOREIGN KEY ("olt_id") REFERENCES "public"."olt"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alarm" ADD CONSTRAINT "alarm_pon_port_id_pon_port_id_fk" FOREIGN KEY ("pon_port_id") REFERENCES "public"."pon_port"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alarm" ADD CONSTRAINT "alarm_onu_id_onu_id_fk" FOREIGN KEY ("onu_id") REFERENCES "public"."onu"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "olt_metric" ADD CONSTRAINT "olt_metric_olt_id_olt_id_fk" FOREIGN KEY ("olt_id") REFERENCES "public"."olt"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onu" ADD CONSTRAINT "onu_olt_id_olt_id_fk" FOREIGN KEY ("olt_id") REFERENCES "public"."olt"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onu" ADD CONSTRAINT "onu_pon_port_id_pon_port_id_fk" FOREIGN KEY ("pon_port_id") REFERENCES "public"."pon_port"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onu_log" ADD CONSTRAINT "onu_log_onu_id_onu_id_fk" FOREIGN KEY ("onu_id") REFERENCES "public"."onu"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pon_port" ADD CONSTRAINT "pon_port_olt_id_olt_id_fk" FOREIGN KEY ("olt_id") REFERENCES "public"."olt"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "alarm_active_idx" ON "alarm" USING btree ("device_type","severity","vendor","raised_at" DESC NULLS LAST) WHERE "alarm"."cleared_at" is null;--> statement-breakpoint
CREATE INDEX "alarm_device_idx" ON "alarm" USING btree ("device_type","olt_id","pon_port_id","onu_id","code");--> statement-breakpoint
CREATE INDEX "alarm_cleared_idx" ON "alarm" USING btree ("cleared_at");--> statement-breakpoint
CREATE UNIQUE INDEX "olt_ip_idx" ON "olt" USING btree ("ip");--> statement-breakpoint
CREATE INDEX "olt_status_idx" ON "olt" USING btree ("status");--> statement-breakpoint
CREATE INDEX "olt_metric_olt_time_idx" ON "olt_metric" USING btree ("olt_id","recorded_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "onu_port_no_idx" ON "onu" USING btree ("pon_port_id","onu_no");--> statement-breakpoint
CREATE INDEX "onu_olt_idx" ON "onu" USING btree ("olt_id");--> statement-breakpoint
CREATE INDEX "onu_status_idx" ON "onu" USING btree ("status","zone","vendor","type");--> statement-breakpoint
CREATE INDEX "onu_customer_idx" ON "onu" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "onu_log_onu_idx" ON "onu_log" USING btree ("onu_id","id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "onu_log_time_idx" ON "onu_log" USING btree ("logged_at");--> statement-breakpoint
CREATE UNIQUE INDEX "pon_port_olt_port_idx" ON "pon_port" USING btree ("olt_id","port_no");--> statement-breakpoint
CREATE INDEX "pon_port_status_idx" ON "pon_port" USING btree ("status");--> statement-breakpoint
CREATE INDEX "account_user_id_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "session_user_id_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");