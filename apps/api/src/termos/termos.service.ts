import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { randomBytes } from "node:crypto";
import type { AssinarTermo, ItemTermo } from "@ctdi/shared";
import { ROTULO_STATUS } from "@ctdi/shared";
import { PrismaService } from "../prisma/prisma.service";
import { EmailService } from "./email.service";
import { EMPRESA, montarTexto } from "./texto-termo";

@Injectable()
export class TermosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService
  ) {}

  private get enderecoPainel() {
    return (process.env.ORIGEM_PAINEL ?? process.env.ORIGENS_PERMITIDAS ?? "")
      .split(",")[0]
      .trim()
      .replace(/\/$/, "");
  }

  private link(token: string) {
    return this.enderecoPainel + "/#/assinar/" + token;
  }

  async gerar(responsavelId: string, usuarioId: string) {
    const pessoa = await this.prisma.responsavel.findUnique({
      where: { id: responsavelId },
      include: { equipamentos: { orderBy: { codigo: "asc" } } },
    });
    if (!pessoa) throw new NotFoundException("Responsável não encontrado");
    if (pessoa.equipamentos.length === 0) {
      throw new BadRequestException("Essa pessoa não tem equipamentos vinculados");
    }

    const pendente = await this.prisma.termo.findFirst({
      where: { responsavelId, status: "PENDENTE" },
    });
    if (pendente) {
      throw new ConflictException({
        mensagem: "Já existe um termo aguardando assinatura para essa pessoa",
        id: pendente.id,
      });
    }

    const itens: ItemTermo[] = pessoa.equipamentos.map((a) => ({
      codigo: a.codigo,
      serial: a.serial,
      nome: a.nome,
      local: a.local,
      status: ROTULO_STATUS[a.status as keyof typeof ROTULO_STATUS] ?? a.status,
      // Para celular, a linha faz parte do que a pessoa recebeu.
      telefone: a.telefone,
    }));

    return this.prisma.termo.create({
      data: {
        responsavelId,
        criadoPorId: usuarioId,
        // 32 bytes aleatórios: quem tem o link assina, então ele precisa
        // ser impossível de adivinhar.
        token: randomBytes(32).toString("base64url"),
        itens: itens as any,
      },
    });
  }

  async listar() {
    const termos = await this.prisma.termo.findMany({
      orderBy: { criadoEm: "desc" },
      take: 200,
      include: { responsavel: true },
    });

    return termos.map((t) => ({
      id: t.id,
      responsavelNome: t.responsavel.nome,
      responsavelEmail: t.responsavel.email,
      status: t.status,
      quantidade: Array.isArray(t.itens) ? (t.itens as any[]).length : 0,
      criadoEm: t.criadoEm,
      enviadoEm: t.enviadoEm,
      abertoEm: t.abertoEm,
      assinadoEm: t.assinadoEm,
      link: this.link(t.token),
    }));
  }

  async detalhe(id: string) {
    const termo = await this.prisma.termo.findUnique({
      where: { id },
      include: { responsavel: true, criadoPor: { select: { nome: true } } },
    });
    if (!termo) throw new NotFoundException("Termo não encontrado");
    return { ...termo, link: this.link(termo.token) };
  }

  async enviar(id: string) {
    const termo = await this.prisma.termo.findUnique({
      where: { id },
      include: { responsavel: true },
    });
    if (!termo) throw new NotFoundException("Termo não encontrado");
    if (!termo.responsavel.email) {
      throw new BadRequestException("Essa pessoa não tem e-mail cadastrado");
    }

    const quantidade = Array.isArray(termo.itens) ? (termo.itens as any[]).length : 0;
    const endereco = this.link(termo.token);

    const html = [
      "<p>Olá, " + termo.responsavel.nome + ".</p>",
      "<p>Segue o termo de responsabilidade dos " + quantidade +
        " equipamento(s) registrados em seu nome.</p>",
      "<p>Confira a lista e assine pelo link abaixo. Dá para assinar pelo celular.</p>",
      '<p><a href="' + endereco + '">Abrir e assinar o termo</a></p>',
      "<p style=\"color:#5a7285;font-size:13px\">Se o link não abrir, copie e cole no navegador:<br>" +
        endereco + "</p>",
    ].join("");

    const resultado = await this.email.enviar(
      termo.responsavel.email,
      "Termo de responsabilidade de equipamentos — " + EMPRESA,
      html
    );

    if (resultado.enviado) {
      await this.prisma.termo.update({
        where: { id },
        data: { enviadoEm: new Date() },
      });
    }

    return { ...resultado, link: endereco };
  }

  async cancelar(id: string) {
    return this.prisma.termo.update({
      where: { id },
      data: { status: "CANCELADO" },
    });
  }

  /* ---------- acesso público, pelo link ---------- */

  async porToken(token: string) {
    const termo = await this.prisma.termo.findUnique({
      where: { token },
      include: { responsavel: true },
    });
    if (!termo) throw new NotFoundException("Termo não encontrado ou link inválido");
    if (termo.status === "CANCELADO") {
      throw new BadRequestException("Este termo foi cancelado");
    }

    if (!termo.abertoEm) {
      await this.prisma.termo.update({
        where: { id: termo.id },
        data: { abertoEm: new Date() },
      });
    }

    const itens = (termo.itens as any as ItemTermo[]) ?? [];

    return {
      id: termo.id,
      responsavel: termo.responsavel.nome,
      criadoEm: termo.criadoEm,
      assinadoEm: termo.assinadoEm,
      assinanteNome: termo.assinanteNome,
      assinatura: termo.assinatura,
      itens,
      empresa: EMPRESA,
      texto: montarTexto(termo.responsavel.nome, itens.length, termo.criadoEm),
    };
  }

  async assinar(
    token: string,
    dados: AssinarTermo,
    contexto: { ip?: string; navegador?: string }
  ) {
    const termo = await this.prisma.termo.findUnique({ where: { token } });
    if (!termo) throw new NotFoundException("Termo não encontrado");
    if (termo.status === "CANCELADO") {
      throw new BadRequestException("Este termo foi cancelado");
    }
    // Assinar duas vezes não sobrescreve a primeira: o que vale é o que
    // foi assinado, e mudar isso depois destruiria a prova.
    if (termo.status === "ASSINADO") {
      throw new ConflictException("Este termo já foi assinado");
    }

    await this.prisma.termo.update({
      where: { id: termo.id },
      data: {
        status: "ASSINADO",
        assinadoEm: new Date(),
        assinatura: dados.assinatura,
        assinanteNome: dados.nome,
        enderecoIp: contexto.ip ?? null,
        navegador: contexto.navegador ?? null,
      },
    });

    return { ok: true };
  }
}
