import {
  Controller,
  Get,
  UseGuards,
} from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CurrentUser,
  CurrentUserPayload,
} from '../auth/current-user.decorator';

@Controller('dashboard')
@UseGuards(JwtAuthGuard)
export class DashboardController {
  constructor(
    private readonly dashboardService: DashboardService,
  ) {}

  @Get('stats')
  getStats(@CurrentUser() user: CurrentUserPayload) {
    return this.dashboardService.getStats(user.id);
  }

  @Get('ai-insight')
  getAiInsight(@CurrentUser() user: CurrentUserPayload) {
    return this.dashboardService.getAiInsight(user.id);
  }
}
