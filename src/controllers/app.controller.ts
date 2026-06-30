import { Controller, Get, Res, Req } from '@nestjs/common';
import { Response, Request } from 'express';
import { join } from 'path';

@Controller()
export class AppController {
  @Get()
  getRoot(@Res() res: Response) {
    // 使用 process.cwd() 确保在生产环境中也能正确找到 public 文件夹
    res.sendFile(join(process.cwd(), 'public', 'index.html'));
  }

  @Get('index.html')
  getIndex(@Res() res: Response) {
    // 使用 process.cwd() 确保在生产环境中也能正确找到 public 文件夹
    res.sendFile(join(process.cwd(), 'public', 'index.html'));
  }

  @Get('css/:file')
  getCss(@Res() res: Response) {
    // 使用 process.cwd() 确保在生产环境中也能正确找到 public 文件夹
    res.sendFile(join(process.cwd(), 'public', 'css', res.req.params.file));
  }

  @Get('js/:file')
  getJs(@Res() res: Response) {
    // 使用 process.cwd() 确保在生产环境中也能正确找到 public 文件夹
    res.sendFile(join(process.cwd(), 'public', 'js', res.req.params.file));
  }
}
