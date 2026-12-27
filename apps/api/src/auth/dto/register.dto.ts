import { IsEmail, IsIn, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class RegisterDto {
  @ApiProperty({ example: 'john@example.com' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'SecurePass123' })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;

  @ApiProperty({ example: 'John' })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  firstName: string;

  @ApiProperty({ example: 'Doe' })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  lastName: string;

  // Mai ADMIN: il ruolo arriva dal browser
  @ApiPropertyOptional({ enum: ['CLIENT', 'PROFESSIONAL'], default: 'CLIENT' })
  @IsIn(['CLIENT', 'PROFESSIONAL'])
  @IsOptional()
  role?: 'CLIENT' | 'PROFESSIONAL';

  @ApiPropertyOptional({ example: '+33612345678' })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiPropertyOptional({ example: 'Città Studi' })
  @IsString()
  @MaxLength(120)
  @IsOptional()
  address?: string;

  @ApiPropertyOptional({ example: 45.4785 })
  @IsNumber()
  @Min(-90)
  @Max(90)
  @IsOptional()
  latitude?: number;

  @ApiPropertyOptional({ example: 9.2273 })
  @IsNumber()
  @Min(-180)
  @Max(180)
  @IsOptional()
  longitude?: number;
}
