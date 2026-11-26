import { Controller, Get, Query } from '@nestjs/common';
import { Public } from '@/shared/decorators/public.decorator';
import { TaxonomyService } from './taxonomy.service';

@Controller('taxonomy')
export class TaxonomyController {
  constructor(private readonly taxonomyService: TaxonomyService) {}

  @Public()
  @Get('professions')
  async getProfessions(
    @Query('is_active') is_active?: string,
    @Query('search') search?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.taxonomyService.getProfessions({
      is_active: is_active !== undefined ? is_active === 'true' : undefined,
      search,
      limit: limit ? parseInt(limit, 10) : undefined,
      offset: offset ? parseInt(offset, 10) : undefined,
    });
  }

  @Public()
  @Get('specializations')
  async getSpecializations(
    @Query('is_active') is_active?: string,
    @Query('search') search?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.taxonomyService.getSpecializations({
      is_active: is_active !== undefined ? is_active === 'true' : undefined,
      search,
      limit: limit ? parseInt(limit, 10) : undefined,
      offset: offset ? parseInt(offset, 10) : undefined,
    });
  }

  @Public()
  @Get('consultation-topics')
  async getConsultationTopics(
    @Query('is_active') is_active?: string,
    @Query('search') search?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.taxonomyService.getConsultationTopics({
      is_active: is_active !== undefined ? is_active === 'true' : undefined,
      search,
      limit: limit ? parseInt(limit, 10) : undefined,
      offset: offset ? parseInt(offset, 10) : undefined,
    });
  }

  @Public()
  @Get('tags')
  async getTags(
    @Query('search') search?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.taxonomyService.getTags({
      search,
      limit: limit ? parseInt(limit, 10) : undefined,
      offset: offset ? parseInt(offset, 10) : undefined,
    });
  }
}