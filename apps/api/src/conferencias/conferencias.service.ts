import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import {
  ROTULO_STATUS,
  normalizarCodigo,
  type AbrirConferencia,
  type StatusAtivo,
} from "@ctdi/shared";
import type { ConfirmacaoEncerramento } from "@ctdi/shared";
import { AuthService } from "../auth/auth.service";
import { BiometriaService } from "../biometria/biometria.service";
import { PrismaService } from "../prisma/prisma.service";
import { montarCsv } from "../ativos/csv";

@Injectable()
export class ConferenciasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly biometria: BiometriaService
  ) {}

  /**
   * Só existe uma conferência aberta por vez, e isso é proposital:
   * a sessão é compartilhada por todo mundo que estiver contando.
   * Duas sessões simultâneas dividiriam as leituras em duas listas
   * e ninguém saberia qual é a boa.
   */
  async abrir(dados: AbrirConferencia, usuarioId: string) {
    const jaAberta = await this.prisma.conferencia.findFirst({
      where: { fechadaEm: null },
    });
    if (jaAberta) {
      throw new ConflictException({
        mensagem: "Já existe uma conferência em andamento",
        id: jaAberta.id,
      });
    }

    return this.prisma.conferencia.create({
      data: {
        nome: dados.nome ?? null,
        filtroLocal: dados.filtroLocal || null,
        abertaPorId: usuarioId,
      },
    });
  }

  async aberta() {
    const conf = await this.prisma.conferencia.findFirst({
      where: { fechadaEm: null },
      include: { abertaPor: { select: { nome: true } } },
    });
    if (!conf) return null;
    return this.resumo(conf.id);
  }

  async listar() {
    return this.prisma.conferencia.findMany({
      orderBy: { abertaEm: "desc" },
      take: 30,
      include: {
        abertaPor: { select: { nome: true } },
        _count: { select: { itens: true } },
      },
    });
  }

  /** Ativos que deveriam ser encontrados nesta conferência. */
  private filtroEsperados(filtroLocal: string | null): Prisma.AtivoWhereInput {
    return {
      // Ativo baixado não é procurado: ele já saiu do inventário de
      // propósito, e contá-lo como faltante polui o resultado.
      status: { not: "BAIXADO" },
      ...(filtroLocal ? { local: filtroLocal } : {}),
    };
  }

  async resumo(id: string) {
    const conf = await this.prisma.conferencia.findUnique({
      where: { id },
      include: { abertaPor: { select: { nome: true } } },
    });
    if (!conf) throw new NotFoundException("Conferência não encontrada");

    const [esperados, vistos] = await Promise.all([
      this.prisma.ativo.findMany({
        where: this.filtroEsperados(conf.filtroLocal),
        select: { codigo: true },
      }),
      this.prisma.conferenciaItem.findMany({
        where: { conferenciaId: id },
        select: { ativoCodigo: true },
      }),
    ]);

    const codigosVistos = new Set(vistos.map((v) => v.ativoCodigo));
    const codigosEsperados = new Set(esperados.map((e) => e.codigo));

    const faltantes = esperados.filter((e) => !codigosVistos.has(e.codigo));
    // Bipado mas fora do escopo: em conferência de setor, é o item que
    // estava no lugar errado. É informação, não erro.
    const forasteiros = vistos.filter((v) => !codigosEsperados.has(v.ativoCodigo));

    return {
      id: conf.id,
      nome: conf.nome,
      filtroLocal: conf.filtroLocal,
      abertaEm: conf.abertaEm,
      fechadaEm: conf.fechadaEm,
      abertaPor: conf.abertaPor.nome,
      esperados: esperados.length,
      conferidos: esperados.length - faltantes.length,
      faltantes: faltantes.length,
      forasteiros: forasteiros.length,
    };
  }

  async faltantes(id: string) {
    const conf = await this.prisma.conferencia.findUnique({ where: { id } });
    if (!conf) throw new NotFoundException("Conferência não encontrada");

    const vistos = await this.prisma.conferenciaItem.findMany({
      where: { conferenciaId: id },
      select: { ativoCodigo: true },
    });

    return this.prisma.ativo.findMany({
      where: {
        ...this.filtroEsperados(conf.filtroLocal),
        codigo: { notIn: vistos.map((v) => v.ativoCodigo) },
      },
      orderBy: { codigo: "asc" },
      take: 500,
    });
  }

  /**
   * O que já foi conferido, do mais recente para o mais antigo.
   * Traz quem bipou e quando: numa contagem em equipe, saber quem
   * registrou o item é metade da conversa quando algo não bate.
   */
  async conferidos(id: string) {
    const itens = await this.prisma.conferenciaItem.findMany({
      where: { conferenciaId: id },
      orderBy: { vistoEm: "desc" },
      take: 500,
      include: {
        ativo: true,
        usuario: { select: { nome: true } },
      },
    });

    return itens.map((i) => ({
      ...i.ativo,
      vistoEm: i.vistoEm,
      vistoPor: i.usuario.nome,
    }));
  }

  async bipar(id: string, bruto: string, usuarioId: string) {
    const conf = await this.prisma.conferencia.findUnique({ where: { id } });
    if (!conf) throw new NotFoundException("Conferência não encontrada");
    if (conf.fechadaEm) {
      throw new ConflictException("Esta conferência já foi encerrada");
    }

    const codigo = normalizarCodigo(bruto);
    const ativo = await this.prisma.ativo.findFirst({
      where: { OR: [{ codigo }, { serial: codigo }] },
    });
    if (!ativo) {
      throw new NotFoundException({
        mensagem: "Etiqueta não encontrada no inventário",
        codigoLido: codigo,
      });
    }

    const jaVisto = await this.prisma.conferenciaItem.findUnique({
      where: {
        conferenciaId_ativoCodigo: { conferenciaId: id, ativoCodigo: ativo.codigo },
      },
    });

    if (!jaVisto) {
      await this.prisma.$transaction([
        this.prisma.conferenciaItem.create({
          data: { conferenciaId: id, ativoCodigo: ativo.codigo, usuarioId },
        }),
        this.prisma.evento.create({
          data: {
            clienteEventoId: randomUUID(),
            ativoCodigo: ativo.codigo,
            tipo: "CONFERENCIA",
            usuarioId,
            para: conf.filtroLocal ?? "inventário completo",
            ocorridoEm: new Date(),
          },
        }),
      ]);
    }

    return {
      ativo,
      // Bipar duas vezes o mesmo item não é erro: a pessoa perdeu a conta.
      // Mas ela precisa saber, senão fica procurando o que já contou.
      repetido: !!jaVisto,
      foraDoFiltro: !!conf.filtroLocal && ativo.local !== conf.filtroLocal,
      statusLegivel: ROTULO_STATUS[ativo.status as StatusAtivo],
    };
  }

  /**
   * Encerrar exige confirmação de identidade.
   *
   * O motivo é simples: encerrar congela o resultado da contagem para
   * toda a equipe. Precisa ficar registrado quem tomou essa decisão, de
   * um jeito que não seja só "estava logado no celular de alguém".
   */
  async fechar(
    id: string,
    usuarioId: string,
    confirmacao: ConfirmacaoEncerramento
  ) {
    const conf = await this.prisma.conferencia.findUnique({ where: { id } });
    if (!conf) throw new NotFoundException("Conferência não encontrada");
    if (conf.fechadaEm) return conf;

    if (confirmacao.tipo === "BIOMETRIA") {
      await this.biometria.confirmarAutenticacao(usuarioId, confirmacao.resposta);
    } else {
      await this.auth.conferirSenha(usuarioId, confirmacao.senha);
    }

    return this.prisma.conferencia.update({
      where: { id },
      data: {
        fechadaEm: new Date(),
        fechadaPorId: usuarioId,
        confirmacao: confirmacao.tipo,
      },
    });
  }

  /** Planilha dos faltantes, que é o resultado que interessa no fim. */
  async exportarFaltantes(id: string) {
    const lista = await this.faltantes(id);
    return montarCsv(
      [
        { chave: "codigo", titulo: "Etiqueta CTDI" },
        { chave: "serial", titulo: "Etiqueta do produto" },
        { chave: "nome", titulo: "Equipamento" },
        { chave: "local", titulo: "Local registrado" },
        { chave: "status", titulo: "Status" },
        { chave: "responsavel", titulo: "Responsável" },
      ],
      lista.map((a) => ({
        ...a,
        status: ROTULO_STATUS[a.status as StatusAtivo] ?? a.status,
      }))
    );
  }
}
