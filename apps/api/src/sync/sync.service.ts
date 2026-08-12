import { Injectable } from "@nestjs/common";
import {
  CAMPOS_SINCRONIZAVEIS,
  StatusAtivo,
  normalizarCodigo,
  type EventoEntrada,
  type LoteSincronizacao,
} from "@ctdi/shared";
import { PrismaService } from "../prisma/prisma.service";

type Rejeitado = { clienteEventoId: string; motivo: string };

@Injectable()
export class SyncService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Recebe a fila acumulada no aparelho.
   *
   * Cada evento é processado em sua própria transação, e não o lote
   * inteiro numa só. É mais lento, mas garante que uma etiqueta
   * desconhecida no meio da fila não derrube as outras 49 leituras
   * que o operador fez corretamente.
   */
  async receber(lote: LoteSincronizacao, usuarioId: string) {
    // Ordem cronológica do APARELHO, não de chegada. Duas bipadas do
    // mesmo item feitas offline precisam ser aplicadas na ordem em que
    // aconteceram na bancada.
    const eventos = [...lote.eventos].sort((a, b) =>
      a.ocorridoEm.localeCompare(b.ocorridoEm)
    );

    const aceitos: string[] = [];
    const duplicados: string[] = [];
    const rejeitados: Rejeitado[] = [];
    const tocados = new Set<string>();

    for (const ev of eventos) {
      const resultado = await this.processar(ev, usuarioId);
      if (resultado.situacao === "aceito") {
        aceitos.push(ev.clienteEventoId);
        tocados.add(resultado.codigo);
      } else if (resultado.situacao === "duplicado") {
        duplicados.push(ev.clienteEventoId);
      } else {
        rejeitados.push({
          clienteEventoId: ev.clienteEventoId,
          motivo: resultado.motivo,
        });
      }
    }

    const ativos = await this.prisma.ativo.findMany({
      where: { codigo: { in: [...tocados] } },
      orderBy: { codigo: "asc" },
    });

    return { aceitos, duplicados, rejeitados, ativos };
  }

  private async processar(
    ev: EventoEntrada,
    usuarioId: string
  ): Promise<
    | { situacao: "aceito"; codigo: string }
    | { situacao: "duplicado" }
    | { situacao: "rejeitado"; motivo: string }
  > {
    const codigo = normalizarCodigo(ev.ativoCodigo);

    // Trava de segurança: campo vem do cliente.
    if (ev.campo && !CAMPOS_SINCRONIZAVEIS.includes(ev.campo as any)) {
      return { situacao: "rejeitado", motivo: "Campo não permitido: " + ev.campo };
    }
    if (ev.campo === "status" && ev.para && !StatusAtivo.safeParse(ev.para).success) {
      return { situacao: "rejeitado", motivo: "Status inválido: " + ev.para };
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const jaRecebido = await tx.evento.findUnique({
          where: { clienteEventoId: ev.clienteEventoId },
        });
        if (jaRecebido) return { situacao: "duplicado" as const };

        const ativo = await tx.ativo.findUnique({ where: { codigo } });
        if (!ativo) {
          return {
            situacao: "rejeitado" as const,
            motivo: "Etiqueta não cadastrada: " + codigo,
          };
        }

        // Vínculo precisa da mesma checagem de exclusividade que a rota
        // online tem — senão o offline vira a porta dos fundos.
        if (ev.tipo === "VINCULO" && ev.para) {
          const dono = await tx.ativo.findUnique({ where: { serial: ev.para } });
          if (dono && dono.codigo !== codigo) {
            return {
              situacao: "rejeitado" as const,
              motivo: "Serial já vinculado ao ativo " + dono.codigo,
            };
          }
        }

        /**
         * Chegada atrasada não sobrescreve estado mais novo.
         *
         * Cenário real: o operador A move o item no celular sem sinal às
         * 9h. O operador B move o mesmo item pelo painel às 10h. Quando o
         * celular de A finalmente sincroniza às 11h, a leitura dele é
         * registrada no histórico, mas NÃO desfaz o que B fez depois.
         */
        let aplicar = true;
        if (ev.campo) {
          const ultimo = await tx.evento.findFirst({
            where: { ativoCodigo: codigo, campo: ev.campo },
            orderBy: { ocorridoEm: "desc" },
          });
          aplicar =
            !ultimo || ultimo.ocorridoEm.getTime() <= new Date(ev.ocorridoEm).getTime();
        }

        await tx.evento.create({
          data: {
            clienteEventoId: ev.clienteEventoId,
            ativoCodigo: codigo,
            tipo: ev.tipo,
            campo: ev.campo ?? null,
            de: ev.de ?? null,
            para: ev.para ?? null,
            usuarioId,
            ocorridoEm: new Date(ev.ocorridoEm),
          },
        });

        if (ev.campo && aplicar) {
          await tx.ativo.update({
            where: { codigo },
            data: { [ev.campo]: ev.para || null } as any,
          });
        }

        return { situacao: "aceito" as const, codigo };
      });
    } catch (e: any) {
      // Corrida: dois aparelhos enviaram o mesmo evento ao mesmo tempo e
      // o índice único do banco barrou o segundo. Isso é sucesso, não erro.
      if (e?.code === "P2002") return { situacao: "duplicado" };
      return {
        situacao: "rejeitado",
        motivo: "Falha ao gravar: " + (e?.message ?? "erro desconhecido"),
      };
    }
  }

  /**
   * O outro lado da sincronização: o aparelho pede o que mudou desde a
   * última vez, para atualizar o cache local sem baixar tudo de novo.
   */
  async puxar(desde?: string) {
    const LIMITE = 1000;
    const ativos = await this.prisma.ativo.findMany({
      where: desde ? { atualizadoEm: { gt: new Date(desde) } } : {},
      orderBy: { atualizadoEm: "asc" },
      take: LIMITE,
    });

    return {
      servidorEm: new Date().toISOString(),
      // Se veio cheio, há mais para buscar: o aparelho chama de novo
      // usando o atualizadoEm do último item recebido.
      completo: ativos.length < LIMITE,
      ativos,
    };
  }
}
