import {
  IsString,
  IsEnum,
  IsInt,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsDateString,
  IsArray,
} from 'class-validator';
import {
  SubscriptionPlan,
  BillingCycle,
  SubscriptionStatus,
} from '@prisma/client';

export class CreateSubscriptionDto {
  @IsString()
  schoolId: string;

  @IsEnum(SubscriptionPlan)
  planType: SubscriptionPlan;

  @IsEnum(BillingCycle)
  billingCycle: BillingCycle;

  @IsOptional()
  @IsInt()
  maxStudents?: number;

  @IsOptional()
  @IsInt()
  maxTeachers?: number;

  @IsOptional()
  @IsInt()
  maxAdmins?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  features?: string[];

  @IsNumber()
  pricePerMonth: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsDateString()
  startDate: string;

  @IsDateString()
  endDate: string;

  @IsOptional()
  @IsBoolean()
  autoRenew?: boolean;

  @IsOptional()
  @IsEnum(SubscriptionStatus)
  status?: SubscriptionStatus;
}

export class UpdateSubscriptionDto {
  @IsOptional()
  @IsEnum(SubscriptionPlan)
  planType?: SubscriptionPlan;

  @IsOptional()
  @IsEnum(BillingCycle)
  billingCycle?: BillingCycle;

  @IsOptional()
  @IsInt()
  maxStudents?: number;

  @IsOptional()
  @IsInt()
  maxTeachers?: number;

  @IsOptional()
  @IsInt()
  maxAdmins?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  features?: string[];

  @IsOptional()
  @IsNumber()
  pricePerMonth?: number;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsBoolean()
  autoRenew?: boolean;

  @IsOptional()
  @IsEnum(SubscriptionStatus)
  status?: SubscriptionStatus;
}
