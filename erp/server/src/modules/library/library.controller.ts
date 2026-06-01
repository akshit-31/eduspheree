import { Controller, Get, Post, Put, Body, Param, Query, UseGuards } from '@nestjs/common';
import { LibraryService } from './library.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@Controller('library')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LibraryController {
  constructor(private readonly libraryService: LibraryService) {}

  @Get('books')
  async getAllBooks(@Query() query: any) {
    return {
      success: true,
      data: await this.libraryService.getAllBooks(query),
    };
  }

  @Get('books/:id')
  async getBookById(@Param('id') id: string) {
    return {
      success: true,
      data: await this.libraryService.getBookById(id),
    };
  }

  @Post('books')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.SUPER_ADMIN)
  async createBook(@Body() dto: any) {
    return {
      success: true,
      data: await this.libraryService.createBook(dto),
    };
  }

  @Put('books/:id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.SUPER_ADMIN)
  async updateBook(@Param('id') id: string, @Body() dto: any) {
    return {
      success: true,
      data: await this.libraryService.updateBook(id, dto),
    };
  }

  @Post('issue')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.SUPER_ADMIN)
  async issueBook(@Body() dto: any) {
    return {
      success: true,
      data: await this.libraryService.issueBook(dto),
    };
  }

  @Post('return')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.SUPER_ADMIN)
  async returnBook(@Body() dto: any) {
    return {
      success: true,
      data: await this.libraryService.returnBook(dto),
    };
  }

  @Post('renew')
  async renewBook(@Body() dto: any) {
    return {
      success: true,
      data: await this.libraryService.renewBook(dto),
    };
  }

  @Post('reserve')
  async reserveBook(@Body() dto: any) {
    return {
      success: true,
      data: await this.libraryService.reserveBook(dto),
    };
  }

  @Get('reservations')
  async getReservations(@Query() query: any) {
    return {
      success: true,
      data: await this.libraryService.getReservations(query),
    };
  }

  @Get('issues')
  async getIssues(@Query() query: any) {
    return {
      success: true,
      data: await this.libraryService.getIssues(query),
    };
  }

  @Get('overdue')
  async getOverdue() {
    return {
      success: true,
      data: await this.libraryService.getOverdue(),
    };
  }
}
