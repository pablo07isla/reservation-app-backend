import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class UploadService {
  constructor(private prisma: PrismaService) {}

  async findFileByUrl(url: string): Promise<string | null> {
    // Extract the filename from the URL
    const filename = url.split('/').pop();
    if (!filename) return null;
    
    const filePath = path.join(process.cwd(), 'uploads', filename);
    
    // Check if file exists
    if (fs.existsSync(filePath)) {
      return filePath;
    }
    
    return null;
  }

  async deleteFile(url: string): Promise<boolean> {
    const filePath = await this.findFileByUrl(url);
    
    if (!filePath) {
      throw new NotFoundException('File not found');
    }
    
    try {
      fs.unlinkSync(filePath);
      return true;
    } catch (error) {
      console.error('Error deleting file:', error);
      return false;
    }
  }
}
