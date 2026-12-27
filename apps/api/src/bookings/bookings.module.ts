import { Module } from '@nestjs/common';
import { PaymentsModule } from '../payments/payments.module';
import { ProfessionalsModule } from '../professionals/professionals.module';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';

@Module({
  imports: [PaymentsModule, ProfessionalsModule],
  providers: [BookingsService],
  controllers: [BookingsController],
})
export class BookingsModule {}
