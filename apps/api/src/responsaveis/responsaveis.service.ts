import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { AtualizarResponsavel, CriarResponsavel } from "@ctdi/shared";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class ResponsaveisService {
  constructor(private readonly prisma: PrismaService) {}

  async listar() {
    const lista = await this.prisma.responsavel.findMany({
      orderBy: [{ ativo: "desc" }, { nome: "asc" }],
      include: { _count: { select: { equipamentos: true } } },
    });

    return lista.map((r) => ({
      id: r.id,
      nome: r.nome,
      email: r.email,
      ativo: r.ativo,
      equipamentos: r._count.equipamentos,
    }));
  }

  async criar(dados: CriarResponsavel) {
    try {
      return await this.prisma.responsavel.create({
        data: { nome: dados.nome, email: dados.email ?? null },
      });
    } catch (e: any) {
      if (e?.code === "P2002") {
        throw new ConflictException("Já existe um responsável com esse nome ou e-mail");
      }
      throw e;
    }
  }

  async atualizar(id: string, dados: AtualizarResponsavel) {
    const atual = await this.prisma.responsavel.findUnique({ where: { id } });
    if (!atual) throw new NotFoundException("Responsável não encontrado");

    try {
      const novo = await this.prisma.responsavel.update({
        where: { id },
        data: {
          ...(dados.nome !== undefined ? { nome: dados.nome } : {}),
          ...(dados.email !== undefined ? { email: dados.email ?? null } : {}),
          ...(dados.ativo !== undefined ? { ativo: dados.ativo } : {}),
        },
      });

      // O nome fica copiado em cada equipamento para a busca e a planilha
      // seguirem simples. Renomear exige atualizar as duas pontas.
      if (dados.nome && dados.nome !== atual.nome) {
        await this.prisma.ativo.updateMany({
          where: { responsavelId: id },
          data: { responsavel: novo.nome },
        });
      }

      return novo;
    } catch (e: any) {
      if (e?.code === "P2002") {
        throw new ConflictException("Já existe um responsável com esse nome ou e-mail");
      }
      throw e;
    }
  }

  /**
   * Cria o cadastro a partir dos nomes que já foram digitados nos
   * equipamentos, e liga um ao outro. Evita redigitar tudo à mão.
   */
  async importarDosAtivos() {
    const nomes = await this.prisma.ativo.findMany({
      where: { responsavel: { not: null }, responsavelId: null },
      distinct: ["responsavel"],
      select: { responsavel: true },
    });

    let criados = 0;
    let vinculados = 0;

    for (const { responsavel } of nomes) {
      const nome = (responsavel ?? "").trim();
      if (!nome) continue;

      let pessoa = await this.prisma.responsavel.findUnique({ where: { nome } });
      if (!pessoa) {
        pessoa = await this.prisma.responsavel.create({ data: { nome } });
        criados++;
      }

      const r = await this.prisma.ativo.updateMany({
        where: { responsavel: nome, responsavelId: null },
        data: { responsavelId: pessoa.id },
      });
      vinculados += r.count;
    }

    return { criados, vinculados };
  }

  async equipamentos(id: string) {
    const pessoa = await this.prisma.responsavel.findUnique({
      where: { id },
      include: {
        equipamentos: {
          orderBy: { codigo: "asc" },
        },
      },
    });
    if (!pessoa) throw new NotFoundException("Responsável não encontrado");
    return pessoa;
  }

  /** Muda o responsável de um equipamento, mantendo as duas pontas iguais. */
  async atribuir(codigo: string, responsavelId: string | null, usuarioId: string) {
    const ativo = await this.prisma.ativo.findUnique({ where: { codigo } });
    if (!ativo) throw new NotFoundException("Equipamento não encontrado");

    let nome: string | null = null;
    if (responsavelId) {
      const pessoa = await this.prisma.responsavel.findUnique({
        where: { id: responsavelId },
      });
      if (!pessoa) throw new NotFoundException("Responsável não encontrado");
      nome = pessoa.nome;
    }

    if ((ativo.responsavelId ?? null) === responsavelId) return ativo;

    const [atualizado] = await this.prisma.$transaction([
      this.prisma.ativo.update({
        where: { codigo },
        data: { responsavelId, responsavel: nome },
      }),
      this.prisma.evento.create({
        data: {
          clienteEventoId: randomUUID(),
          ativoCodigo: codigo,
          tipo: "EDICAO",
          campo: "responsavel",
          de: ativo.responsavel,
          para: nome,
          usuarioId,
          ocorridoEm: new Date(),
        },
      }),
    ]);

    return atualizado;
  }
}
