import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AstrologyController } from './controllers/astrology.controller';
import { ProkeralaModule } from '../../external/prokerala/prokerala.module';
import { AstrologyService } from './astrology.service';
import { GetGunaMilanUseCase } from './use-cases/prokerala/get-guna-milan.usecase';
import { GetDailyHoroscopeUseCase } from './use-cases/prokerala/get-daily-horoscope.usecase';
import { GetMangalDoshaUseCase } from './use-cases/prokerala/get-mangal-dosha.usecase';
import { GetBirthDetailsUseCase } from './use-cases/prokerala/get-birth-details.usecase';
import { GetKundliMatchingUseCase } from './use-cases/prokerala/get-kundli-matching.usecase';
import { GetPanchangUseCase } from './use-cases/prokerala/get-panchang.usecase';
import { GetPlanetaryPositionsUseCase } from './use-cases/prokerala/get-planetary-positions.usecase';
import { GetChoghadiyaUseCase } from './use-cases/prokerala/get-choghadiya.usecase';
import { GetLuckyStatsUseCase } from './use-cases/get-lucky-stats.use-case';
import { KundliReport } from './entities/kundli-report.entity';
import { AstrologyService as AstrologyServiceEntity } from './entities/astrology-service.entity';
import { GenerateAndSaveKundliReportUseCase } from './use-cases/generate-and-save-kundli-report.use-case';
import { GetMyKundliReportsUseCase } from './use-cases/get-my-kundli-reports.use-case';
import { DeleteKundliReportUseCase } from './use-cases/delete-kundli-report.use-case';
import { GetAstrologyServicesUseCase } from './use-cases/get-astrology-services.use-case';

@Module({
  imports: [
    ProkeralaModule,
    TypeOrmModule.forFeature([KundliReport, AstrologyServiceEntity]),
  ],
  controllers: [AstrologyController],
  providers: [
    AstrologyService,
    GetGunaMilanUseCase,
    GetDailyHoroscopeUseCase,
    GetMangalDoshaUseCase,
    GetBirthDetailsUseCase,
    GetKundliMatchingUseCase,
    GetPanchangUseCase,
    GetPlanetaryPositionsUseCase,
    GetChoghadiyaUseCase,
    GetLuckyStatsUseCase,
    GenerateAndSaveKundliReportUseCase,
    GetMyKundliReportsUseCase,
    DeleteKundliReportUseCase,
    GetAstrologyServicesUseCase,
  ],
  exports: [AstrologyService, TypeOrmModule],
})
export class AstrologyModule {}
