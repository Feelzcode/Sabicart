import { BadRequestException, Body, Controller, Post } from "@nestjs/common";
import { computeTotals, type TotalsInput } from "@sabicart/core";

/** Example of a core rule served from NestJS: the exact same totals the web checkout uses. */
@Controller("pricing")
export class PricingController {
  @Post("totals")
  totals(@Body() body: TotalsInput) {
    try {
      return computeTotals(body);
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }
}
