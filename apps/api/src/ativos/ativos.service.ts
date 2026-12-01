import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import {
  ROTULO_STATUS,
  formatarTelefone,
  normalizarCodigo,
  normalizarTelefone,
  type AtualizarAtivo,
  type CriarFaixa,
  type EdicaoEmLote,
  type FiltroAtivos,
  type StatusAtivo,
} from "@ctdi/shared";
import { PrismaService } from "../prisma/prisma.service";
import { montarEvento, tipoPorCampo } from "../eventos/registro";
import { montarCsv } from "./csv";

/** Teto da exportação. Acima disso o navegador engasga antes do banco. */
const LIMITE_EXPORTACAO = 10000;

const COLUNAS_CSV = [
  { chave: "codigo", titulo: "Etiqueta CTDI" },
  { chave: "serial", titulo: "Etiqueta do produto" },
  { chave: "telefone", titulo: "Linha (chip)" },
  { chave: "nome", titulo: "Equipamento" },
  { chave: "categoria", titulo: "Categoria" },
  { chave: "local", titulo: "Local" },
  { chave: "status", titulo: "Status" },
  { chave: "responsavel", titulo: "Responsável" },
  { chave: "obs", titulo: "Observações" },
  { chave: "atualizadoEm", titulo: "Última atualização" },
];

@Injectable()
export class AtivosService {
  constructor(private readonly prisma: PrismaService) {}

  /** Mesma regra de filtro para listar e para exportar. */
  private montarFiltro(f: FiltroAtivos): Prisma.AtivoWhereInput {
    const where: Prisma.AtivoWhereInput = {};

    if (f.status) where.status = f.status;
    if (f.local) where.local = f.local;
    if (f.categoria) where.categoria = f.categoria;
    if (f.semSerial) where.serial = null;

    if (f.q) {
      const contem = { contains: f.q, mode: "insensitive" as const };
      where.OR = [
        // Digitar "1" precisa achar "0001": é o que o operador faz.
        { codigo: normalizarCodigo(f.q) },
        { codigo: contem },
        { serial: contem },
        { nome: contem },
        { local: contem },
        { responsavel: contem },
      ];

      // O número fica guardado só com dígitos; a busca também, para
      // "98765-4321" achar a linha gravada como 11987654321. Com menos
      // de quatro dígitos o resultado seria ruído.
      const digitos = normalizarTelefone(f.q);
      if (digitos.length >= 4) where.OR.push({ telefone: { contains: digitos } });
    }

    return where;
  }

  async listar(f: FiltroAtivos) {
    const where = this.montarFiltro(f);

    // Em paralelo, cada consulta na sua conexão. Dentro de uma transação
    // elas rodariam uma depois da outra, e a página esperaria pelas duas.
    const [itens, total] = await Promise.all([
      this.prisma.ativo.findMany({
        where,
        orderBy: { codigo: "asc" },
        skip: (f.pagina - 1) * f.tamanho,
        take: f.tamanho,
      }),
      this.prisma.ativo.count({ where }),
    ]);

    return { itens, total, pagina: f.pagina, tamanho: f.tamanho };
  }

  /**
   * Exporta TUDO que os filtros selecionam, ignorando a paginação.
   * O relatório que a diretoria pede é a lista inteira; ninguém cola
   * sete páginas de CSV numa planilha.
   */
  async exportarCsv(f: FiltroAtivos) {
    const itens = await this.prisma.ativo.findMany({
      where: this.montarFiltro(f),
      orderBy: { codigo: "asc" },
      take: LIMITE_EXPORTACAO,
    });

    return montarCsv(
      COLUNAS_CSV,
      itens.map((a) => ({
        ...a,
        // Quem abre a planilha lê "Em uso", não "EM_USO".
        status: ROTULO_STATUS[a.status as StatusAtivo] ?? a.status,
        telefone: formatarTelefone(a.telefone),
        atualizadoEm: a.atualizadoEm.toLocaleString("pt-BR"),
      }))
    );
  }

  /**
   * Busca por QUALQUER uma das duas etiquetas. É o endpoint que o
   * celular chama a cada bipada: ele não sabe se leu a etiqueta CTDI
   * ou a do fabricante, e não precisa saber.
   */
  async porEtiqueta(bruto: string) {
    const codigo = normalizarCodigo(bruto);

    const ativo = await this.prisma.ativo.findFirst({
      where: { OR: [{ codigo }, { serial: codigo }] },
    });

    if (!ativo) {
      throw new NotFoundException({
        mensagem: "Etiqueta não encontrada",
        codigoLido: codigo,
      });
    }
    return ativo;
  }

  async atualizar(bruto: string, dados: AtualizarAtivo, usuarioId: string) {
    const codigo = normalizarCodigo(bruto);
    const atual = await this.prisma.ativo.findUnique({ where: { codigo } });
    if (!atual) throw new NotFoundException("Ativo não encontrado");

    // Só registra no histórico o que realmente mudou.
    const eventos = Object.entries(dados)
      .filter(([campo, novo]) => {
        const antigo = (atual as any)[campo];
        return (novo ?? null) !== (antigo ?? null);
      })
      .map(([campo, novo]) =>
        montarEvento({
          ativoCodigo: codigo,
          tipo: tipoPorCampo(campo),
          usuarioId,
          campo,
          de: (atual as any)[campo] ?? null,
          para: (novo as any) ?? null,
        })
      );

    if (eventos.length === 0) return atual;

    // Um chip está em um aparelho só. Dizer em qual é o que permite à
    // pessoa resolver: ou o número foi digitado errado, ou o chip mudou
    // de aparelho e precisa sair do antigo primeiro.
    if (dados.telefone && dados.telefone !== atual.telefone) {
      const dono = await this.prisma.ativo.findUnique({
        where: { telefone: dados.telefone },
        select: { codigo: true },
      });
      if (dono && dono.codigo !== codigo) {
        throw new ConflictException(
          "Esse número de linha já está cadastrado no ativo " + dono.codigo
        );
      }
    }

    try {
      const [ativo] = await this.prisma.$transaction([
        this.prisma.ativo.update({ where: { codigo }, data: dados as any }),
        this.prisma.evento.createMany({ data: eventos }),
      ]);
      return ativo;
    } catch (e: any) {
      // Dois aparelhos recebendo o mesmo número ao mesmo tempo.
      if (e?.code === "P2002") {
        throw new ConflictException("Esse número de linha já está em outro ativo");
      }
      throw e;
    }
  }

  async vincular(bruto: string, serial: string, usuarioId: string) {
    const codigo = normalizarCodigo(bruto);
    const atual = await this.prisma.ativo.findUnique({ where: { codigo } });
    if (!atual) throw new NotFoundException("Ativo não encontrado");

    if (serial === codigo) {
      throw new BadRequestException(
        "O serial do produto não pode ser igual à etiqueta CTDI"
      );
    }

    const dono = await this.prisma.ativo.findUnique({ where: { serial } });
    if (dono && dono.codigo !== codigo) {
      throw new ConflictException(
        "Esse serial já está vinculado ao ativo " + dono.codigo
      );
    }

    const [ativo] = await this.prisma.$transaction([
      this.prisma.ativo.update({ where: { codigo }, data: { serial } }),
      this.prisma.evento.createMany({
        data: [
          montarEvento({
            ativoCodigo: codigo,
            tipo: "VINCULO",
            usuarioId,
            campo: "serial",
            // Guardar o serial anterior forma a cadeia de peças que já
            // passaram por este patrimônio, sem tabela extra.
            de: atual.serial,
            para: serial,
          }),
        ],
      }),
    ]);

    return ativo;
  }

  async desvincular(bruto: string, usuarioId: string) {
    const codigo = normalizarCodigo(bruto);
    const atual = await this.prisma.ativo.findUnique({ where: { codigo } });
    if (!atual) throw new NotFoundException("Ativo não encontrado");
    if (!atual.serial) throw new BadRequestException("Não há serial vinculado");

    const [ativo] = await this.prisma.$transaction([
      this.prisma.ativo.update({ where: { codigo }, data: { serial: null } }),
      this.prisma.evento.createMany({
        data: [
          montarEvento({
            ativoCodigo: codigo,
            tipo: "DESVINCULO",
            usuarioId,
            campo: "serial",
            de: atual.serial,
            para: null,
          }),
        ],
      }),
    ]);

    return ativo;
  }

  async editarEmLote(dados: EdicaoEmLote, usuarioId: string) {
    const codigos = dados.codigos.map(normalizarCodigo);

    const atuais = await this.prisma.ativo.findMany({
      where: { codigo: { in: codigos } },
      select: {
        codigo: true,
        status: true,
        local: true,
        categoria: true,
        responsavel: true,
      },
    });

    const faltando = codigos.filter((c) => !atuais.some((a) => a.codigo === c));
    if (faltando.length) {
      throw new NotFoundException({
        mensagem: "Alguns códigos não existem",
        codigos: faltando.slice(0, 20),
      });
    }

    const mudaram = atuais.filter(
      (a) => ((a as any)[dados.campo] ?? null) !== (dados.valor || null)
    );

    if (mudaram.length === 0) {
      return { atualizados: 0, semMudanca: atuais.length };
    }

    const eventos = mudaram.map((a) =>
      montarEvento({
        ativoCodigo: a.codigo,
        tipo: tipoPorCampo(dados.campo),
        usuarioId,
        campo: dados.campo,
        de: (a as any)[dados.campo] ?? null,
        para: dados.valor || null,
      })
    );

    await this.prisma.$transaction([
      this.prisma.ativo.updateMany({
        where: { codigo: { in: mudaram.map((a) => a.codigo) } },
        data: { [dados.campo]: dados.valor || null } as any,
      }),
      this.prisma.evento.createMany({ data: eventos }),
    ]);

    return {
      atualizados: mudaram.length,
      semMudanca: atuais.length - mudaram.length,
    };
  }

  /** Para quando chegar o próximo rolo: cria 0201 em diante. */
  async criarFaixa(dados: CriarFaixa, usuarioId: string) {
    const codigos: string[] = [];
    for (let n = dados.de; n <= dados.ate; n++) {
      codigos.push(String(n).padStart(4, "0"));
    }

    const existentes = await this.prisma.ativo.findMany({
      where: { codigo: { in: codigos } },
      select: { codigo: true },
    });
    const jaExiste = new Set(existentes.map((e) => e.codigo));
    const criar = codigos.filter((c) => !jaExiste.has(c));

    if (criar.length === 0) {
      return { criados: 0, jaExistiam: codigos.length };
    }

    await this.prisma.$transaction([
      this.prisma.ativo.createMany({
        data: criar.map((codigo) => ({
          codigo,
          nome: dados.nome ? dados.nome + " " + codigo : "",
          local: dados.local ?? null,
        })),
      }),
      this.prisma.evento.createMany({
        data: criar.map((codigo) =>
          montarEvento({
            ativoCodigo: codigo,
            tipo: "CADASTRO",
            usuarioId,
            para: "criado em lote",
          })
        ),
      }),
    ]);

    return { criados: criar.length, jaExistiam: jaExiste.size };
  }

  async historico(bruto: string) {
    const codigo = normalizarCodigo(bruto);
    return this.prisma.evento.findMany({
      where: { ativoCodigo: codigo },
      orderBy: { ocorridoEm: "desc" },
      take: 200,
      include: { usuario: { select: { nome: true } } },
    });
  }

  async opcoes() {
    const [locais, categorias] = await Promise.all([
      this.prisma.ativo.findMany({
        where: { local: { not: null } },
        distinct: ["local"],
        select: { local: true },
        orderBy: { local: "asc" },
      }),
      this.prisma.ativo.findMany({
        where: { categoria: { not: null } },
        distinct: ["categoria"],
        select: { categoria: true },
        orderBy: { categoria: "asc" },
      }),
    ]);

    return {
      locais: locais.map((l) => l.local!).filter(Boolean),
      categorias: categorias.map((c) => c.categoria!).filter(Boolean),
    };
  }
}
