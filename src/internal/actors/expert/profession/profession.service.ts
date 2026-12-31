import { Injectable } from '@nestjs/common';
import { GetProfessionsUseCase } from './use-cases/get-professions.usecase';
import { GetExpertProfessionsUseCase } from './use-cases/get-expert-professions.usecase';
import { SyncExpertProfessionsUseCase } from './use-cases/sync-expert-professions.usecase';
import { CreateProfessionUseCase } from './use-cases/create-profession.usecase';
import {
  AddExpertProfessionDto,
  GetProfessionsDto,
  SyncExpertProfessionsDto,
} from './dto/request/profession.dto';
import { IExpert } from '../../../../shared/types/access-token.payload';

@Injectable()
export class ProfessionService {
  constructor(
    private readonly getProfessionsUseCase: GetProfessionsUseCase,
    private readonly getExpertProfessionsUseCase: GetExpertProfessionsUseCase,
    private readonly syncExpertProfessionsUseCase: SyncExpertProfessionsUseCase,
    private readonly createProfessionUseCase: CreateProfessionUseCase,
  ) {}

  getProfessions(dto: GetProfessionsDto) {
    return this.getProfessionsUseCase.execute(dto);
  }

  getProfessionById(id: number) {
    return this.getProfessionsUseCase.getById(id);
  }

  getExpertProfessions(expert: IExpert) {
    return this.getExpertProfessionsUseCase.execute(expert);
  }

  syncExpertProfessions(expert: IExpert, dto: SyncExpertProfessionsDto) {
    return this.syncExpertProfessionsUseCase.execute(expert, dto);
  }

  createProfession(dto: AddExpertProfessionDto) {
    return this.createProfessionUseCase.execute(dto);
  }
}
