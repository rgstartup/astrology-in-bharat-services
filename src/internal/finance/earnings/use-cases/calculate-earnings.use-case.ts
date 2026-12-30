import { Injectable } from '@nestjs/common';
import { EarningCategory, EarningType } from '@/core/enums';
import { EarningEventType } from '../enum';
import {
  CalculateEarningsInput,
  CalculatedEarningsResult,
} from '../dto/calculate-earnings.dto';
import { EarningPolicyResolver } from '../earning-policy.resolver';
import { calculateSettlement } from '../earnings-calculator';

export function mapEventTypeToCategoryAndType(eventType: EarningEventType): {
  category: EarningCategory;
  type: EarningType;
} {
  switch (eventType) {
    case EarningEventType.PRODUCT_ORDER:
      return {
        category: EarningCategory.COMMERCE,
        type: EarningType.PRODUCT_SALE,
      };
    case EarningEventType.PUJA:
      return {
        category: EarningCategory.BOOKING,
        type: EarningType.BOOKING_SERVICE,
      };
    case EarningEventType.CALL:
    case EarningEventType.CHAT:
    default:
      return {
        category: EarningCategory.CONSULTATION,
        type: EarningType.REALTIME_CONSULTATION,
      };
  }
}

@Injectable()
export class CalculateEarningsUseCase {
  constructor(private readonly policyResolver: EarningPolicyResolver) {}

  async execute(
    input: CalculateEarningsInput,
  ): Promise<CalculatedEarningsResult> {
    const { category, type } = mapEventTypeToCategoryAndType(input.eventType);
    const occurredAt = new Date();
    const currency = 'INR';

    const policy = await this.policyResolver.resolve({
      category,
      type,
      currency,
      providerProfileId: input.providerProfileId ?? null,
      occurredAt,
    });

    const result = calculateSettlement(
      {
        eventType: input.eventType,
        category,
        earningType: type,
        grossAmount: Number(input.grossAmount) || 0,
        currency,
        durationMinutes: input.durationMinutes,
        providerProfileId: input.providerProfileId ?? null,
        clientProfileId: input.clientProfileId ?? null,
        occurredAt,
      },
      policy,
    );

    return {
      grossAmount: result.grossAmount,
      platformEarning: result.platformEarning,
      gstOnPlatformFee: result.gstOnPlatformFee,
      providerEarning: result.providerEarning,
      sellerAgentEarning: result.sellerAgentEarning,
      buyerAgentEarning: result.buyerAgentEarning,
      policyId: result.policyId,
    };
  }
}
