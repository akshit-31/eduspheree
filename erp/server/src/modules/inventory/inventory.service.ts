import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { MovementType } from '@prisma/client';

@Injectable()
export class InventoryService {
  constructor(private prisma: PrismaService) {}

  async createItem(dto: any) {
    const data = { ...dto };
    data.quantity = parseInt(data.quantity || 0, 10);
    data.minStockLevel = parseInt(data.minStockLevel || 0, 10);
    if (data.unitPrice !== undefined) data.unitPrice = parseFloat(data.unitPrice);

    return this.prisma.inventoryItem.create({ data });
  }

  async getItems(params: any = {}) {
    const { search, category, status } = params;
    const where: any = {};
    if (category) where.category = category;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { itemCode: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (status === 'LOW_STOCK') {
      const items = await this.prisma.inventoryItem.findMany({ where });
      return items.filter(item => item.quantity <= item.minStockLevel);
    }

    return this.prisma.inventoryItem.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  async getItemById(id: string) {
    const item = await this.prisma.inventoryItem.findUnique({
      where: { id },
      include: { movements: { orderBy: { createdAt: 'desc' } } },
    });
    if (!item) throw new NotFoundException('Inventory item not found');
    return item;
  }

  async updateItem(id: string, updates: any) {
    const data = { ...updates };
    if (data.quantity !== undefined) data.quantity = parseInt(data.quantity, 10);
    if (data.minStockLevel !== undefined) data.minStockLevel = parseInt(data.minStockLevel, 10);
    if (data.unitPrice !== undefined) data.unitPrice = parseFloat(data.unitPrice);

    return this.prisma.inventoryItem.update({
      where: { id },
      data,
    });
  }

  async recordMovement(dto: any, userId?: string) {
    const { itemId, type, quantity, reference, remarks } = dto;
    const qty = parseInt(quantity, 10);
    if (qty <= 0) throw new BadRequestException('Quantity must be greater than 0');

    // Map frontend types to backend Prisma enums
    let movementType: any = 'ADJUSTMENT';
    if (type === 'IN') movementType = 'PURCHASE';
    else if (type === 'OUT') movementType = 'ISSUE';
    else if (type === 'ADJUSTMENT') movementType = 'ADJUSTMENT';
    else if (type === 'DAMAGE') movementType = 'DAMAGE';

    return this.prisma.$transaction(async (tx) => {
      const item = await tx.inventoryItem.findUnique({ where: { id: itemId } });
      if (!item) throw new NotFoundException('Item not found');

      let newQuantity = item.quantity;
      if (movementType === 'PURCHASE' || movementType === 'RETURN') {
        newQuantity += qty;
      } else {
        if (item.quantity < qty) {
          throw new BadRequestException('Insufficient stock available');
        }
        newQuantity -= qty;
      }

      const movement = await tx.stockMovement.create({
        data: {
          itemId,
          movementType,
          quantity: qty,
          referenceNumber: reference || null,
          description: remarks || null,
          previousQuantity: item.quantity,
          newQuantity,
          performedBy: userId || 'SYSTEM',
        },
      });

      await tx.inventoryItem.update({
        where: { id: itemId },
        data: { quantity: newQuantity },
      });

      return movement;
    });
  }

  async getMovements(params: any = {}) {
    const where: any = {};
    if (params.itemId) where.itemId = params.itemId;
    if (params.movementType) where.movementType = params.movementType;

    return this.prisma.stockMovement.findMany({
      where,
      include: { item: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getLowStock() {
    const items = await this.prisma.inventoryItem.findMany();
    return items.filter(item => item.quantity <= item.minStockLevel);
  }

  async getSummary() {
    const items = await this.prisma.inventoryItem.findMany();
    const totalItems = items.length;
    const lowStockItems = items.filter(item => item.quantity <= item.minStockLevel).length;
    const totalValue = items.reduce((acc, curr) => acc + (curr.quantity * (curr.unitPrice || 0)), 0);

    return {
      totalItems,
      lowStockItems,
      totalValue,
    };
  }
}
