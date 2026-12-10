import { PermissionModuleOf, RequirePermission } from "../permissions/permissions.decorator";
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { InvoicesService } from "./invoices.service";
import {
  CreateInstallmentPlanDto,
  CreateInvoiceDto,
  PayInstallmentDto,
  RecordPaymentDto,
  SendInvoiceEmailDto,
  UpdateInvoiceLineDto,
  UpdateInvoiceLineImeisDto,
  UpdateInvoiceMarginVatDto,
  UpdateInvoiceCustomerDto,
  UpdateInvoiceIssueDto,
  UpdateInvoiceNotesDto,
  UpdateInvoiceShippingDto,
  UpdateInvoiceStatusDto,
  UpdatePaymentDto,
} from "./dto/invoice.dto";

@Controller("invoices")
@UseGuards(JwtAuthGuard)
@PermissionModuleOf("invoices")
export class InvoicesController {
  constructor(private invoices: InvoicesService) {}

  @RequirePermission(["invoices", "returns", "shipments"], "view")
  @Get()
  findAll(@Query("status") status?: string, @Query("currency") currency?: string) {
    return this.invoices.listInvoices(status, currency);
  }

  @RequirePermission(["invoices", "returns", "shipments"], "view")
  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.invoices.getInvoice(id);
  }

  @Post()
  create(@Body() dto: CreateInvoiceDto) {
    return this.invoices.createInvoice(dto);
  }

  @Patch(":id")
  updateStatus(@Param("id") id: string, @Body() dto: UpdateInvoiceStatusDto) {
    return this.invoices.updateInvoiceStatus(id, dto.status);
  }

  @Patch(":id/shipping")
  updateShipping(@Param("id") id: string, @Body() dto: UpdateInvoiceShippingDto) {
    return this.invoices.updateInvoiceShipping(id, dto);
  }

  @Patch(":id/margin-vat")
  updateMarginVat(@Param("id") id: string, @Body() dto: UpdateInvoiceMarginVatDto) {
    return this.invoices.updateInvoiceMarginVat(id, dto);
  }

  @Patch(":id/notes")
  updateNotes(@Param("id") id: string, @Body() dto: UpdateInvoiceNotesDto) {
    return this.invoices.updateInvoiceNotes(id, dto);
  }

  @Patch(":id/issue")
  updateIssue(@Param("id") id: string, @Body() dto: UpdateInvoiceIssueDto) {
    return this.invoices.updateInvoiceIssue(id, dto);
  }

  @Patch(":id/customer")
  updateCustomer(@Param("id") id: string, @Body() dto: UpdateInvoiceCustomerDto) {
    return this.invoices.updateInvoiceCustomer(id, dto);
  }

  @Post(":id/lines")
  addLine(@Param("id") id: string, @Body() dto: UpdateInvoiceLineDto) {
    return this.invoices.addInvoiceLine(id, dto);
  }

  @Patch(":id/lines/:lineId")
  updateLine(
    @Param("id") id: string,
    @Param("lineId") lineId: string,
    @Body() dto: UpdateInvoiceLineDto,
  ) {
    return this.invoices.updateInvoiceLine(id, lineId, dto);
  }

  @Delete(":id/lines/:lineId")
  removeLine(@Param("id") id: string, @Param("lineId") lineId: string) {
    return this.invoices.deleteInvoiceLine(id, lineId);
  }

  @Patch(":id/lines/:lineId/imeis")
  updateLineImeis(
    @Param("id") id: string,
    @Param("lineId") lineId: string,
    @Body() dto: UpdateInvoiceLineImeisDto,
  ) {
    return this.invoices.updateInvoiceLineImeis(id, lineId, dto);
  }

  @Post(":id/send-email")
  sendEmail(@Param("id") id: string, @Body() dto: SendInvoiceEmailDto) {
    return this.invoices.sendInvoiceEmail(id, dto);
  }

  @Post(":id/payments")
  recordPayment(@Param("id") id: string, @Body() dto: RecordPaymentDto) {
    return this.invoices.recordPayment(id, dto);
  }

  @Patch(":id/payments/:paymentId")
  updatePayment(
    @Param("id") id: string,
    @Param("paymentId") paymentId: string,
    @Body() dto: UpdatePaymentDto,
  ) {
    return this.invoices.updatePayment(id, paymentId, dto);
  }

  @Delete(":id/payments/:paymentId")
  deletePayment(@Param("id") id: string, @Param("paymentId") paymentId: string) {
    return this.invoices.deletePayment(id, paymentId);
  }

  @Post(":id/installments/plan")
  createInstallmentPlan(@Param("id") id: string, @Body() dto: CreateInstallmentPlanDto) {
    return this.invoices.createInstallmentPlan(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.invoices.deleteInvoice(id);
  }

  @Patch(":id/installments/:installmentId/pay")
  payInstallment(
    @Param("id") id: string,
    @Param("installmentId") installmentId: string,
    @Body() dto: PayInstallmentDto,
  ) {
    return this.invoices.payInstallment(id, installmentId, dto);
  }
}
