import { Module } from '@nestjs/common';
import { GarageSettingsController } from './garage-settings.controller';
import { GarageSettingsService } from './garage-settings.service';

@Module({
  controllers: [GarageSettingsController],
  providers: [GarageSettingsService],
  exports: [GarageSettingsService],
})
export class SettingsModule {}
