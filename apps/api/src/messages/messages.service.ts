import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SendMessageDto } from './dto/send-message.dto';

@Injectable()
export class MessagesService {
  constructor(private prisma: PrismaService) {}

  async getConversations(userId: string) {
    // Get all messages where user is sender or receiver
    const messages = await this.prisma.message.findMany({
      where: {
        OR: [{ senderId: userId }, { receiverId: userId }],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        sender: {
          select: { id: true, firstName: true, lastName: true, avatarUrl: true, role: true },
        },
        receiver: {
          select: { id: true, firstName: true, lastName: true, avatarUrl: true, role: true },
        },
      },
    });

    // Group by conversation partner
    const conversationMap = new Map<string, any>();

    for (const msg of messages) {
      const partnerId = msg.senderId === userId ? msg.receiverId : msg.senderId;
      const partner = msg.senderId === userId ? msg.receiver : msg.sender;

      if (!conversationMap.has(partnerId)) {
        const unreadCount = await this.prisma.message.count({
          where: {
            senderId: partnerId,
            receiverId: userId,
            isRead: false,
          },
        });

        conversationMap.set(partnerId, {
          partnerId,
          partnerName: `${partner.firstName} ${partner.lastName}`,
          partnerAvatar: partner.avatarUrl,
          partnerRole: partner.role,
          lastMessage: msg.content,
          timestamp: msg.createdAt,
          unreadCount,
        });
      }
    }

    return Array.from(conversationMap.values());
  }

  async getMessages(userId: string, partnerId: string, take = 50, skip = 0) {
    const messages = await this.prisma.message.findMany({
      where: {
        OR: [
          { senderId: userId, receiverId: partnerId },
          { senderId: partnerId, receiverId: userId },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(take || 50, 100),
      skip,
      include: {
        sender: {
          select: { id: true, firstName: true, lastName: true, avatarUrl: true },
        },
      },
    });

    return messages.reverse().map((msg) => ({
      id: msg.id,
      text: msg.content,
      sent: msg.senderId === userId,
      timestamp: msg.createdAt,
      senderId: msg.senderId,
      senderName: `${msg.sender.firstName} ${msg.sender.lastName}`,
    }));
  }

  async sendMessage(senderId: string, dto: SendMessageDto) {
    if (senderId === dto.receiverId) throw new BadRequestException('Non puoi scrivere a te stesso');
    const [sender, receiver] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: senderId }, select: { role: true } }),
      this.prisma.user.findUnique({ where: { id: dto.receiverId }, select: { role: true, isActive: true } }),
    ]);
    if (!sender || !receiver?.isActive) throw new NotFoundException('Utente non trovato');
    // Il cliente può scrivere per primo a un professionista; il professionista solo a chi l'ha contattato o prenotato.
    if (receiver.role !== 'PROFESSIONAL') {
      const [wrote, booked] = await Promise.all([
        this.prisma.message.count({ where: { senderId: dto.receiverId, receiverId: senderId } }),
        this.prisma.booking.count({ where: { clientId: dto.receiverId, professional: { userId: senderId } } }),
      ]);
      if (!wrote && !booked) throw new ForbiddenException('Puoi scrivere solo ai tuoi clienti');
    }

    const message = await this.prisma.message.create({
      data: {
        senderId,
        receiverId: dto.receiverId,
        content: dto.content,
      },
      include: {
        sender: {
          select: { id: true, firstName: true, lastName: true, avatarUrl: true },
        },
        receiver: {
          select: { id: true, firstName: true, lastName: true, avatarUrl: true },
        },
      },
    });

    return {
      id: message.id,
      text: message.content,
      sent: true,
      timestamp: message.createdAt,
      senderId: message.senderId,
      senderName: `${message.sender.firstName} ${message.sender.lastName}`,
    };
  }

  async markAsRead(userId: string, partnerId: string) {
    const result = await this.prisma.message.updateMany({
      where: {
        senderId: partnerId,
        receiverId: userId,
        isRead: false,
      },
      data: { isRead: true },
    });

    return { updated: result.count };
  }
}
