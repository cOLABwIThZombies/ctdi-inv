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

const COM_QUEM_ABRIU = {
  abertaPor: { select: { nome: true } },
} satisfies Prisma.ConferenciaInclude;

type ConferenciaComQuemAbriu = Prisma.ConferenciaGetPayload<{
  include: typeof COM_QUEM_ABRIU;
}>;

/** Mesmo teto da exportação de ativos. */
const LIMITE_EXPORTACAO = 10000;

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
      include: COM_QUEM_ABRIU,
    });
    if (!conf) return null;
    return this.montarResumo(conf);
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
      include: COM_QUEM_ABRIU,
    });
    if (!conf) throw new NotFoundException("Conferência não encontrada");
    return this.montarResumo(conf);
  }

  /**
   * Os números da tela, contados no próprio banco.
   *
   * Esta rota é consultada a cada poucos segundos por todo aparelho da
   * equipe. Trazer a lista inteira de códigos para contar em memória
   * custava mais a cada item cadastrado; três COUNT resolvidos pelos
   * índices custam o mesmo com 100 ou com 10 mil ativos.
   */
  private async montarResumo(conf: ConferenciaComQuemAbriu) {
    const esperado = this.filtroEsperados(conf.filtroLocal);

    const [esperados, vistos, conferidos] = await Promise.all([
      this.prisma.ativo.count({ where: esperado }),
      this.prisma.conferenciaItem.count({ where: { conferenciaId: conf.id } }),
      this.prisma.conferenciaItem.count({
        where: { conferenciaId: conf.id, ativo: esperado },
      }),
    ]);

    return {
      id: conf.id,
      nome: conf.nome,
      filtroLocal: conf.filtroLocal,
      abertaEm: conf.abertaEm,
      fechadaEm: conf.fechadaEm,
      abertaPor: conf.abertaPor.nome,
      esperados,
      conferidos,
      // As contagens correm em paralelo: uma bipada que chegue entre
      // elas não pode produzir número negativo na tela.
      faltantes: Math.max(0, esperados - conferidos),
      // Bipado mas fora do escopo: em conferência de setor, é o item que
      // estava no lugar errado. É informação, não erro.
      forasteiros: Math.max(0, vistos - conferidos),
    };
  }

  async faltantes(id: string, limite = 500) {
    const conf = await this.prisma.conferencia.findUnique({
      where: { id },
      select: { filtroLocal: true },
    });
    if (!conf) throw new NotFoundException("Conferência não encontrada");

    return this.prisma.ativo.findMany({
      where: {
        ...this.filtroEsperados(conf.filtroLocal),
        // Resolvido no banco, em vez de devolver a lista de códigos já
        // vistos numa cláusula NOT IN que cresce a cada bipada.
        conferenciaItens: { none: { conferenciaId: id } },
      },
      orderBy: { codigo: "asc" },
      take: limite,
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
    const codigo = normalizarCodigo(bruto);

    // As duas buscas não dependem uma da outra: em paralelo, a bipada
    // responde numa ida ao banco a menos.
    const [conf, ativo] = await Promise.all([
      this.prisma.conferencia.findUnique({ where: { id } }),
      this.prisma.ativo.findFirst({
        where: { OR: [{ codigo }, { serial: codigo }] },
      }),
    ]);

    if (!conf) throw new NotFoundException("Conferência não encontrada");
    if (conf.fechadaEm) {
      throw new ConflictException("Esta conferência já foi encerrada");
    }
    if (!ativo) {
      throw new NotFoundException({
        mensagem: "Etiqueta não encontrada no inventário",
        codigoLido: codigo,
      });
    }

    // Tenta gravar direto e deixa o índice único dizer se já foi visto.
    // Além de poupar uma consulta, resolve a corrida de dois colegas
    // bipando o mesmo item no mesmo segundo: o segundo recebe "repetido"
    // em vez de um erro.
    let repetido = false;
    try {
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
    } catch (e: any) {
      if (e?.code !== "P2002") throw e;
      repetido = true;
    }

    return {
      ativo,
      // Bipar duas vezes o mesmo item não é erro: a pessoa perdeu a conta.
      // Mas ela precisa saber, senão fica procurando o que já contou.
      repetido,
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
    // A tela mostra os 500 primeiros; a planilha leva todos.
    const lista = await this.faltantes(id, LIMITE_EXPORTACAO);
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
