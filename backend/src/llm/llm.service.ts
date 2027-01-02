import { Injectable, InternalServerErrorException } from '@nestjs/common';
import OpenAI from 'openai';

/**
 * Pembungkus panggilan ke AI Gateway.
 *
 * Gateway-nya kompatibel dengan format OpenAI Chat Completions, jadi SDK resmi
 * OpenAI dipakai apa adanya dan cukup diarahkan lewat baseURL. Semua nilainya
 * diambil dari .env supaya penyedia atau modelnya bisa diganti tanpa ubah kode.
 */
@Injectable()
export class LlmService {
  private static readonly DEFAULT_BASE_URL = 'https://api.holver.id/v1';
  private static readonly DEFAULT_MODEL = 'qwen-4-35b-a3b';

  // Model cadangan kalau model utama sedang habis kuota atau sold out.
  private static readonly BACKUP_MODEL = 'deepseek-4.1-flash';

  async generateInsight(systemPrompt: string, userPrompt: string): Promise<string> {
    const apiKey = process.env.AI_API_KEY?.trim();
    if (!apiKey) {
      throw new InternalServerErrorException('AI_API_KEY belum dikonfigurasi di file .env');
    }

    const client = new OpenAI({
      apiKey,
      baseURL: process.env.AI_BASE_URL?.trim() || LlmService.DEFAULT_BASE_URL,
    });

    const primaryModel = process.env.AI_MODEL?.trim() || LlmService.DEFAULT_MODEL;
    const candidateModels = [...new Set([primaryModel, LlmService.BACKUP_MODEL])];

    let lastError: unknown;

    for (const model of candidateModels) {
      try {
        const completion = await client.chat.completions.create({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.4,
          // Model penalaran memakai sebagian jatah token untuk berpikir dulu,
          // jadi batasnya dibuat longgar supaya jawabannya tidak terpotong.
          max_tokens: 1000,
        });

        const answer = completion.choices[0]?.message?.content?.trim();
        if (answer) return answer;

        // Jawaban kosong dianggap gagal supaya model berikutnya dicoba.
        throw new Error(`Jawaban kosong (finish_reason: ${completion.choices[0]?.finish_reason})`);
      } catch (error) {
        lastError = error;
        const pesan = error instanceof Error ? error.message : String(error);
        console.error(`[LlmService Error - ${model}]:`, pesan);
      }
    }

    const pesanTerakhir = lastError instanceof Error ? lastError.message : 'Unknown error';
    throw new InternalServerErrorException(`AI Gateway Error: ${pesanTerakhir}`);
  }
}
