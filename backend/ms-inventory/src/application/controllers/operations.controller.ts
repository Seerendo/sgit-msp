import { Controller } from '@nestjs/common';
import { MessagePattern, Payload, Transport } from '@nestjs/microservices';
import type { UnitRef } from '../../domain/interfaces/catalog-item.interface';
import type { Equipment, Page } from '../../domain/interfaces/inventory.interface';
import type { Transfer } from '../../domain/interfaces/transfer.interface';
import type { AuthUser } from 'lib/dto/auth-user.interface';
import { rpcValidationPipe } from 'lib/validation/rpc-validation.pipe';
import { VersionIdDto } from '../dtos/common.dto';
import {
    CreateImportDto,
    CreateReviewReturnDto,
    CreateTransferDto,
    CreateTransferReceiptDto,
    GenerateReportDto,
    ImportTemplateDto,
    ListPendingReviewsDto,
    ListTransfersDto,
    SearchEquipmentDto,
    SearchInventoryDto,
    TransferIdDto,
    VerifyImportDto,
} from '../dtos/operations.dto';
import type { VersionView } from '../mappers/version-view.mapper';
import { ImportService } from '../services/import.service';
import type { ImportBatchSummary } from '../services/import.service';
import { QueryService } from '../services/query.service';
import type { InventorySearchItem } from '../services/query.service';
import { ReviewService } from '../services/review.service';
import { TransferService } from '../services/transfer.service';
import type { TransferView } from '../services/transfer.service';

/** Revisión, traslados, carga masiva, consultas y reportes. */
@Controller()
export class OperationsController {
    constructor(
        private readonly reviewService: ReviewService,
        private readonly transferService: TransferService,
        private readonly importService: ImportService,
        private readonly queryService: QueryService,
    ) {}

    @MessagePattern('LIST_PENDING_REVIEWS', Transport.TCP)
    async pending(
        @Payload('body', rpcValidationPipe) body: ListPendingReviewsDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<Page<VersionView & { unit: UnitRef | null }>> {
        return this.reviewService.pending(body, { requestId, user });
    }

    @MessagePattern('CREATE_APPROVAL', Transport.TCP)
    async approve(
        @Payload('body', rpcValidationPipe) body: VersionIdDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<VersionView> {
        return this.reviewService.approve(body.versionId, { requestId, user });
    }

    @MessagePattern('CREATE_REVIEW_RETURN', Transport.TCP)
    async returnVersion(
        @Payload('body', rpcValidationPipe) body: CreateReviewReturnDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<VersionView> {
        return this.reviewService.return(body, { requestId, user });
    }

    @MessagePattern('CREATE_TRANSFER', Transport.TCP)
    async requestTransfer(
        @Payload('body', rpcValidationPipe) body: CreateTransferDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<Transfer> {
        return this.transferService.request(body, { requestId, user });
    }

    @MessagePattern('CREATE_TRANSFER_RECEIPT', Transport.TCP)
    async receiveTransfer(
        @Payload('body', rpcValidationPipe) body: CreateTransferReceiptDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<Transfer> {
        return this.transferService.receive(body, { requestId, user });
    }

    @MessagePattern('CREATE_TRANSFER_CANCELLATION', Transport.TCP)
    async cancelTransfer(
        @Payload('body', rpcValidationPipe) body: TransferIdDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<Transfer> {
        return this.transferService.cancel(body.transferId, { requestId, user });
    }

    @MessagePattern('LIST_TRANSFERS', Transport.TCP)
    async listTransfers(
        @Payload('body', rpcValidationPipe) body: ListTransfersDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<Page<TransferView>> {
        return this.transferService.list(body, { requestId, user });
    }

    @MessagePattern('SEARCH_EQUIPMENT', Transport.TCP)
    async searchEquipment(
        @Payload('body', rpcValidationPipe) body: SearchEquipmentDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<Equipment[]> {
        return this.transferService.searchEquipment(body, { requestId, user });
    }

    @MessagePattern('GENERATE_IMPORT_TEMPLATE', Transport.TCP)
    async template(
        @Payload('body', rpcValidationPipe) body: ImportTemplateDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<{ fileName: string; contentBase64: string }> {
        return this.importService.template(body.context, { requestId, user });
    }

    @MessagePattern('VERIFY_IMPORT', Transport.TCP)
    async validateImport(
        @Payload('body', rpcValidationPipe) body: VerifyImportDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<ImportBatchSummary> {
        return this.importService.validate(body, { requestId, user });
    }

    @MessagePattern('CREATE_IMPORT', Transport.TCP)
    async confirmImport(
        @Payload('body', rpcValidationPipe) body: CreateImportDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<{ batchId: string; imported: number; rowVersion: number }> {
        return this.importService.confirm(body, { requestId, user });
    }

    @MessagePattern('SEARCH_INVENTORY', Transport.TCP)
    async search(
        @Payload('body', rpcValidationPipe) body: SearchInventoryDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<Page<InventorySearchItem> & { catalogLabels: Record<string, string> }> {
        return this.queryService.search(body, { requestId, user });
    }

    @MessagePattern('GENERATE_REPORT', Transport.TCP)
    async export(
        @Payload('body', rpcValidationPipe) body: GenerateReportDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<{ fileName: string; contentBase64: string }> {
        return this.queryService.export(body, { requestId, user });
    }
}
