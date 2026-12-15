import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto, LoginDto } from './auth.dto';
import { AuthUser } from './jwt-auth.guard';

/** The signed-in user as the frontend needs it (never the password hash). */
export interface UserProfile {
  id: number;
  name: string;
  code: string;
  email: string;
  phone: string | null;
}

const toProfile = (u: User): UserProfile => ({
  id: u.id,
  name: u.name,
  code: u.code,
  email: u.email,
  phone: u.phone,
});

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(dto: LoginDto): Promise<{ token: string; user: UserProfile }> {
    const login = dto.email.trim();
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email: login.toLowerCase() },
          { code: { equals: login, mode: 'insensitive' } },
        ],
      },
    });
    // same message for unknown user and wrong password, so logins can't be probed
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid user name or password.');
    }
    const payload: AuthUser = { sub: user.id, email: user.email };
    return { token: await this.jwt.signAsync(payload), user: toProfile(user) };
  }

  async me(userId: number): Promise<UserProfile> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Login required.');
    return toProfile(user);
  }

  async changePassword(userId: number, dto: ChangePasswordDto): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (
      !user ||
      !(await bcrypt.compare(dto.currentPassword, user.passwordHash))
    ) {
      throw new BadRequestException('Current password is incorrect.');
    }
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(
        'New password must be different from the current one.',
      );
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await bcrypt.hash(dto.newPassword, 10) },
    });
  }
}
