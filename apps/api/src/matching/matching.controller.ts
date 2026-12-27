import { Controller, Get, Query, UseGuards, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { MatchingService } from './matching.service';
import { SearchProfessionalsDto } from './dto/search.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('Matching')
@Controller('matching')
export class MatchingController {
  constructor(private matchingService: MatchingService) {}

  @Get('search')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Search and rank professionals by service, location, and availability' })
  search(@Request() req: any, @Query() dto: SearchProfessionalsDto) {
    return this.matchingService.searchProfessionals(req.user.sub, dto);
  }
}
