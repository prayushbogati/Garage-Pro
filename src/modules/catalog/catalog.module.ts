import { Module } from '@nestjs/common';
import { CatalogController, InventoryController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { InventoryService } from './inventory.service';
import { StorageModule } from '../../infra/storage/storage.module';

@Module({
  imports: [StorageModule],
  controllers: [CatalogController, InventoryController],
  providers: [CatalogService, InventoryService],
  exports: [CatalogService, InventoryService],
})
export class CatalogModule {}
