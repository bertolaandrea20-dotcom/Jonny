import { IsNumber, IsOptional, Max, Min } from 'class-validator';

export class AddServiceDto {
  /** Prezzo orario per questo servizio, in euro. */
  @IsNumber()
  @Min(5)
  @Max(200)
  @IsOptional()
  customRate?: number;
}
