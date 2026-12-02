import { Injectable } from '@nestjs/common';
import { GetGunaMilanUseCase } from './use-cases/prokerala/get-guna-milan.usecase';
import { GetDailyHoroscopeUseCase } from './use-cases/prokerala/get-daily-horoscope.usecase';
import { GetMangalDoshaUseCase } from './use-cases/prokerala/get-mangal-dosha.usecase';
import { GetBirthDetailsUseCase } from './use-cases/prokerala/get-birth-details.usecase';
import { GetKundliMatchingUseCase } from './use-cases/prokerala/get-kundli-matching.usecase';
import { GetPanchangUseCase } from './use-cases/prokerala/get-panchang.usecase';
import { GetPlanetaryPositionsUseCase } from './use-cases/prokerala/get-planetary-positions.usecase';
import { GetChoghadiyaUseCase } from './use-cases/prokerala/get-choghadiya.usecase';
import { GetLuckyStatsUseCase } from './use-cases/get-lucky-stats.use-case';
import { GenerateAndSaveKundliReportUseCase } from './use-cases/generate-and-save-kundli-report.use-case';
import { GetMyKundliReportsUseCase } from './use-cases/get-my-kundli-reports.use-case';
import { DeleteKundliReportUseCase } from './use-cases/delete-kundli-report.use-case';
import { GetAstrologyServicesUseCase } from './use-cases/get-astrology-services.use-case';
import { GetAstrologyServicesDto } from './dto/get-astrology-services.dto';

// DTO imports
import { GetGunaMilanDto } from './dto/get-guna-milan.dto';
import { GetDailyHoroscopeDto } from './dto/get-daily-horoscope.dto';
import { GetMangalDoshaDto } from './dto/get-mangal-dosha.dto';
import { GetBirthDetailsDto } from './dto/get-birth-details.dto';
import { GetPanchangDto } from './dto/get-panchang.dto';
import { GetPlanetaryPositionsDto } from './dto/get-planetary-positions.dto';
import { GetChoghadiyaDto } from './dto/get-choghadiya.dto';
import { GetLuckyStatsDto } from './dto/get-lucky-stats.dto';
import { GetKundliMatchingDto } from './dto/get-kundli-matching.dto';
import { GenerateKundliReportDto } from './dto/generate-kundli-report.dto';

@Injectable()
export class AstrologyService {
  constructor(
    private readonly getGunaMilanUseCase: GetGunaMilanUseCase,
    private readonly getDailyHoroscopeUseCase: GetDailyHoroscopeUseCase,
    private readonly getMangalDoshaUseCase: GetMangalDoshaUseCase,
    private readonly getBirthDetailsUseCase: GetBirthDetailsUseCase,
    private readonly getKundliMatchingUseCase: GetKundliMatchingUseCase,
    private readonly getPanchangUseCase: GetPanchangUseCase,
    private readonly getPlanetaryPositionsUseCase: GetPlanetaryPositionsUseCase,
    private readonly getChoghadiyaUseCase: GetChoghadiyaUseCase,
    private readonly getLuckyStatsUseCase: GetLuckyStatsUseCase,
    private readonly generateAndSaveKundliReportUseCase: GenerateAndSaveKundliReportUseCase,
    private readonly getMyKundliReportsUseCase: GetMyKundliReportsUseCase,
    private readonly deleteKundliReportUseCase: DeleteKundliReportUseCase,
    private readonly getAstrologyServicesUseCase: GetAstrologyServicesUseCase,
  ) {}

  getServices(dto: GetAstrologyServicesDto) {
    return this.getAstrologyServicesUseCase.execute(dto);
  }

  getServiceById(id: number | string) {
    return this.getAstrologyServicesUseCase.getById(id);
  }

  async getGunaMilan(dto: GetGunaMilanDto): Promise<unknown> {
    return this.getGunaMilanUseCase.execute({
      girl: {
        datetime: dto.girl_dob,
        lat: dto.girl_lat,
        lon: dto.girl_lon,
        tz: dto.girl_tz,
      },
      boy: {
        datetime: dto.boy_dob,
        lat: dto.boy_lat,
        lon: dto.boy_lon,
        tz: dto.boy_tz,
      },
    });
  }

  async getDailyHoroscope(dto: GetDailyHoroscopeDto): Promise<unknown> {
    return this.getDailyHoroscopeUseCase.execute(dto);
  }

  async getMangalDosha(dto: GetMangalDoshaDto): Promise<unknown> {
    return this.getMangalDoshaUseCase.execute(dto);
  }

  async getBirthDetails(dto: GetBirthDetailsDto): Promise<unknown> {
    return this.getBirthDetailsUseCase.execute(dto);
  }

  async getPanchang(dto: GetPanchangDto): Promise<unknown> {
    return this.getPanchangUseCase.execute(dto);
  }

  async getPlanetaryPositions(dto: GetPlanetaryPositionsDto): Promise<unknown> {
    return this.getPlanetaryPositionsUseCase.execute(dto);
  }

  async getChoghadiya(dto: GetChoghadiyaDto): Promise<unknown> {
    return this.getChoghadiyaUseCase.execute(dto);
  }

  async getKundliMatching(dto: GetKundliMatchingDto): Promise<unknown> {
    return this.getKundliMatchingUseCase.execute({
      girl: {
        datetime: dto.girl_dob,
        lat: dto.girl_lat,
        lon: dto.girl_lon,
        tz: dto.girl_tz,
      },
      boy: {
        datetime: dto.boy_dob,
        lat: dto.boy_lat,
        lon: dto.boy_lon,
        tz: dto.boy_tz,
      },
      ayanamsa: dto.ayanamsa,
    });
  }

  getLuckyStats(dto: GetLuckyStatsDto) {
    return this.getLuckyStatsUseCase.execute(dto);
  }

  async generateAndSaveKundliReport(
    clientId: number | string,
    dto: GenerateKundliReportDto,
  ): Promise<unknown> {
    return this.generateAndSaveKundliReportUseCase.execute(clientId, dto);
  }

  async getMyKundliReports(clientId: number | string): Promise<unknown> {
    return this.getMyKundliReportsUseCase.execute(clientId);
  }

  async deleteKundliReport(
    clientId: number | string,
    reportId: number | string,
  ): Promise<unknown> {
    return this.deleteKundliReportUseCase.execute(clientId, reportId);
  }
}
