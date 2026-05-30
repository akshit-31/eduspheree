import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';

@Injectable()
export class AiService {
  private genAI: GoogleGenerativeAI;

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    if (!apiKey) {
      console.warn('GEMINI_API_KEY is not set. AI features will be disabled.');
    } else {
      this.genAI = new GoogleGenerativeAI(apiKey);
    }
  }

  async generateText(prompt: string) {
    if (!this.genAI) throw new BadRequestException('AI is not configured');
    
    try {
      const model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
      const result = await model.generateContent(prompt);
      const response = await result.response;
      return response.text();
    } catch (error) {
      throw new BadRequestException(`AI generation failed: ${error.message}`);
    }
  }
}
