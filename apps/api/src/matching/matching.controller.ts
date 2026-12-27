import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { MatchingService } from './matching.service';
import { SearchProfessionalsDto } from './dto/search.dto';

@ApiTags('Matching')
@Controller('matching')
export class MatchingController {
  constructor(private matchingService: MatchingService) {}

  @Get('search')
  @ApiOperation({ summary: 'Search and rank professionals by service, location, and availability (no auth required)' })
  search(@Query() dto: SearchProfessionalsDto) {
    return this.matchingService.searchProfessionals(dto);
  }
}
