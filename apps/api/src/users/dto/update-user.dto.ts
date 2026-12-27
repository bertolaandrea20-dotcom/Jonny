import { IsString, MaxLength, IsOptional, IsNumber } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'John' })
  @IsString()
  @MaxLength(300)
  @IsOptional()
  firstName?: string;

  @ApiPropertyOptional({ example: 'Doe' })
  @IsString()
  @MaxLength(300)
  @IsOptional()
  lastName?: string;

  @ApiPropertyOptional({ example: '+33612345678' })
  @IsString()
  @MaxLength(300)
  @IsOptional()
  phone?: string;

  @ApiPropertyOptional({ example: 'https://example.com/avatar.jpg' })
  @IsString()
  @MaxLength(300)
  @IsOptional()
  avatarUrl?: string;

  @ApiPropertyOptional({ example: 48.8566 })
  @IsNumber()
  @IsOptional()
  latitude?: number;

  @ApiPropertyOptional({ example: 2.3522 })
  @IsNumber()
  @IsOptional()
  longitude?: number;

  @ApiPropertyOptional({ example: '123 Rue de Paris, 75001 Paris' })
  @IsString()
  @MaxLength(300)
  @IsOptional()
  address?: string;
}
