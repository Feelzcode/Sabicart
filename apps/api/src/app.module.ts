import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller";
import { PricingController } from "./pricing.controller";

@Module({ controllers: [HealthController, PricingController] })
export class AppModule {}
