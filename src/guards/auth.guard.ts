import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthService } from '../services/auth.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      throw new UnauthorizedException('未提供认证token');
    }

    try {
      // 验证JWT token
      const payload = await this.authService.validateToken(token);
      request.user = payload;
      return true;
    } catch (error) {
      // 尝试验证API token
      try {
        const user = await this.authService.validateApiToken(token);
        request.user = {
          sub: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
        };
        return true;
      } catch (apiError) {
        throw new UnauthorizedException('无效的认证token');
      }
    }
  }

  private extractTokenFromHeader(request: any): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}