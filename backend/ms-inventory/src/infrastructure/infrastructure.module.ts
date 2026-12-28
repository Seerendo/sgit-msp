import { Global, Module } from '@nestjs/common';
import { AUDIT_LOG } from '../domain/interfaces/audit-log.interface';
import { CATALOG_DIRECTORY, ORGANIZATION_DIRECTORY } from '../domain/interfaces/directory.interface';
import { IMPORT_BATCH_REPOSITORY } from '../domain/interfaces/import-batch.interface';
import { INVENTORY_REPOSITORY } from '../domain/interfaces/inventory.repository.interface';
import { SPREADSHEET } from '../domain/interfaces/spreadsheet.interface';
import { TRANSFER_REPOSITORY } from '../domain/interfaces/transfer.interface';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ORMContextState } from './dal/entities/context-state.entity';
import { ORMEquipmentRecord } from './dal/entities/equipment-record.entity';
import { ORMEquipment } from './dal/entities/equipment.entity';
import { ORMEvaluationAnswer } from './dal/entities/evaluation-answer.entity';
import { ORMImportBatch } from './dal/entities/import-batch.entity';
import { ORMInternetLink } from './dal/entities/internet-link.entity';
import { ORMInventoryVersion } from './dal/entities/inventory-version.entity';
import { ORMInventory } from './dal/entities/inventory.entity';
import { ORMLanAggregate } from './dal/entities/lan-aggregate.entity';
import { ORMReviewObservation } from './dal/entities/review-observation.entity';
import { ORMTransfer } from './dal/entities/transfer.entity';
import { ImportBatchRepositoryImpl } from './dal/repositories/import-batch.repository';
import { InventoryRepositoryImpl } from './dal/repositories/inventory.repository';
import { TransferRepositoryImpl } from './dal/repositories/transfer.repository';
import { AuditClient } from './proxy/audit.client';
import { CatalogClient } from './proxy/catalog.client';
import { OrganizationClient } from './proxy/organization.client';
import { ExcelSpreadsheet } from './spreadsheet/excel.spreadsheet';

// Enlaza cada puerto del dominio con su adaptador. Global: la aplicación inyecta los puertos por token sin importar este módulo
@Global()
@Module({
    imports: [
        TypeOrmModule.forFeature([
            ORMContextState,
            ORMEquipmentRecord,
            ORMEquipment,
            ORMEvaluationAnswer,
            ORMImportBatch,
            ORMInternetLink,
            ORMInventoryVersion,
            ORMInventory,
            ORMLanAggregate,
            ORMReviewObservation,
            ORMTransfer,
        ]),
    ],
    providers: [
        { provide: INVENTORY_REPOSITORY, useClass: InventoryRepositoryImpl },
        { provide: TRANSFER_REPOSITORY, useClass: TransferRepositoryImpl },
        { provide: IMPORT_BATCH_REPOSITORY, useClass: ImportBatchRepositoryImpl },
        { provide: CATALOG_DIRECTORY, useClass: CatalogClient },
        { provide: ORGANIZATION_DIRECTORY, useClass: OrganizationClient },
        { provide: SPREADSHEET, useClass: ExcelSpreadsheet },
        { provide: AUDIT_LOG, useClass: AuditClient },
    ],
    exports: [INVENTORY_REPOSITORY, TRANSFER_REPOSITORY, IMPORT_BATCH_REPOSITORY, CATALOG_DIRECTORY, ORGANIZATION_DIRECTORY, SPREADSHEET, AUDIT_LOG],
})
export class InfrastructureModule {}
