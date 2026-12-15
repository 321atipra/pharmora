import { Body, Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/public.decorator';
import { ChangePasswordDto, LoginDto } from './auth.dto';
import { AuthService, UserProfile } from './auth.service';
import type { AuthRequest } from './jwt-auth.guard';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto): Promise<{ token: string; user: UserProfile }> {
    return this.auth.login(dto);
  }

  @ApiBearerAuth()
  @Get('me')
  me(@Req() req: AuthRequest): Promise<UserProfile> {
    return this.auth.me(req.user.sub);
  }

  @ApiBearerAuth()
  @Post('change-password')
  @HttpCode(204)
  changePassword(
    @Req() req: AuthRequest,
    @Body() dto: ChangePasswordDto,
  ): Promise<void> {
    return this.auth.changePassword(req.user.sub, dto);
  }
}
