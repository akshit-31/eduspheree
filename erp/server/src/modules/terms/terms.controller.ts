import { Controller, Get, Post } from '@nestjs/common';
import { TermsService } from './terms.service';

@Controller('terms')
export class TermsController {
  constructor(private readonly termsService: TermsService) {}

  @Get()
  getTerms() {
    return { success: true, data: [] };
  }

  @Post()
  createTerm() {
    return { success: true, data: {} };
  }
}
