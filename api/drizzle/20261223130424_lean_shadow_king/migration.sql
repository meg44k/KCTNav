CREATE TABLE "bridges" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "bridges_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"from_floor_id" integer NOT NULL,
	"to_floor_id" integer NOT NULL,
	"outline" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bridges_different_floors" CHECK ("from_floor_id" <> "to_floor_id")
);
--> statement-breakpoint
CREATE TABLE "building_boxes" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "building_boxes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"building_id" integer NOT NULL,
	"outline" jsonb NOT NULL,
	"bottom_level" integer NOT NULL,
	"top_level" integer NOT NULL,
	"roof_elevation_m" double precision NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "building_boxes_levels_order" CHECK ("bottom_level" <= "top_level")
);
--> statement-breakpoint
CREATE TABLE "buildings" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "buildings_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "floors" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "floors_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"building_id" integer NOT NULL,
	"level" integer NOT NULL,
	"elevation_m" double precision NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "floors_building_id_level_unique" UNIQUE("building_id","level")
);
--> statement-breakpoint
ALTER TABLE "bridges" ADD CONSTRAINT "bridges_from_floor_id_floors_id_fkey" FOREIGN KEY ("from_floor_id") REFERENCES "floors"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "bridges" ADD CONSTRAINT "bridges_to_floor_id_floors_id_fkey" FOREIGN KEY ("to_floor_id") REFERENCES "floors"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "building_boxes" ADD CONSTRAINT "building_boxes_building_id_buildings_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "building_boxes" ADD CONSTRAINT "building_boxes_bottom_level_fkey" FOREIGN KEY ("building_id","bottom_level") REFERENCES "floors"("building_id","level");--> statement-breakpoint
ALTER TABLE "building_boxes" ADD CONSTRAINT "building_boxes_top_level_fkey" FOREIGN KEY ("building_id","top_level") REFERENCES "floors"("building_id","level");--> statement-breakpoint
ALTER TABLE "floors" ADD CONSTRAINT "floors_building_id_buildings_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings"("id") ON DELETE RESTRICT;