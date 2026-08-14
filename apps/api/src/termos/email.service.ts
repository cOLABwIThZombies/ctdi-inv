import { Injectable, Logger } from "@nestjs/common";
import * as nodemailer from "nodemailer";

/**
 * Envio por SMTP da empresa.
 *
 * Se as variáveis não estiverem configuradas, o serviço simplesmente
 * diz que não enviou — e a tela mostra o link para copiar. Isso é
 * proposital: o SMTP do Microsoft 365 costuma vir desativado e depende
 * de chamado à TI, e o sistema não pode ficar parado esperando isso.
 */
@Injectable()
export class EmailService {
  private readonly log = new Logger(EmailService.name);

  get configurado() {
    return !!(process.env.SMTP_HOST && process.env.SMTP_USUARIO && process.env.SMTP_SENHA);
  }

  async enviar(destino: string, assunto: string, html: string) {
    if (!this.configurado) {
      return { enviado: false, motivo: "SMTP não configurado no servidor" };
    }

    try {
      const transporte = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORTA ?? 587),
        secure: Number(process.env.SMTP_PORTA ?? 587) === 465,
        auth: {
          user: process.env.SMTP_USUARIO,
          pass: process.env.SMTP_SENHA,
        },
      });

      await transporte.sendMail({
        from: process.env.SMTP_REMETENTE ?? process.env.SMTP_USUARIO,
        to: destino,
        subject: assunto,
        html,
      });

      return { enviado: true };
    } catch (e: any) {
      this.log.error("Falha ao enviar e-mail: " + e?.message);
      return { enviado: false, motivo: e?.message ?? "Falha no envio" };
    }
  }
}
