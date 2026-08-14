import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { PrismaService } from "../prisma/prisma.service";

/**
 * WebAuthn: o padrão que o navegador usa para digital e reconhecimento
 * facial. Vale registrar o que ele NÃO faz — a digital não é enviada,
 * não é armazenada e não pode ser reconstruída a partir do que
 * guardamos. O aparelho cria um par de chaves protegido pela biometria
 * e nos entrega só a chave pública.
 */
@Injectable()
export class BiometriaService {
  constructor(private readonly prisma: PrismaService) {}

  /** Domínio do painel. Precisa bater exatamente com o endereço aberto. */
  private get rpID() {
    const valor = process.env.RP_ID;
    if (!valor) {
      throw new BadRequestException(
        "RP_ID não configurado no servidor. Sem ele a biometria não funciona."
      );
    }
    return valor;
  }

  private get origem() {
    const valor = process.env.ORIGEM_PAINEL ?? process.env.ORIGENS_PERMITIDAS;
    if (!valor) {
      throw new BadRequestException("ORIGEM_PAINEL não configurado no servidor.");
    }
    return valor.split(",")[0].trim();
  }

  async opcoesRegistro(usuarioId: string) {
    const usuario = await this.prisma.usuario.findUniqueOrThrow({
      where: { id: usuarioId },
      include: { credenciais: true },
    });

    const opcoes = await generateRegistrationOptions({
      rpName: "CTDI Inv Ativos",
      rpID: this.rpID,
      userName: usuario.email,
      userDisplayName: usuario.nome,
      attestationType: "none",
      // Impede cadastrar o mesmo aparelho duas vezes.
      excludeCredentials: usuario.credenciais.map((c) => ({ id: c.credencialId })),
      authenticatorSelection: {
        // "platform" = o leitor do próprio aparelho, não chave USB.
        authenticatorAttachment: "platform",
        userVerification: "required",
        residentKey: "preferred",
      },
    });

    await this.prisma.usuario.update({
      where: { id: usuarioId },
      data: { desafioAtual: opcoes.challenge },
    });

    return opcoes;
  }

  async confirmarRegistro(usuarioId: string, resposta: any, apelido?: string) {
    const usuario = await this.prisma.usuario.findUniqueOrThrow({
      where: { id: usuarioId },
    });
    if (!usuario.desafioAtual) {
      throw new BadRequestException("Nenhum cadastro de biometria em andamento");
    }

    const verificacao = await verifyRegistrationResponse({
      response: resposta,
      expectedChallenge: usuario.desafioAtual,
      expectedOrigin: this.origem,
      expectedRPID: this.rpID,
      requireUserVerification: true,
    });

    if (!verificacao.verified || !verificacao.registrationInfo) {
      throw new BadRequestException("Não consegui validar a biometria");
    }

    const info: any = verificacao.registrationInfo;
    const credencial = info.credential ?? info;
    const idCredencial: string =
      typeof credencial.id === "string" ? credencial.id : credencial.credentialID;
    const chave: Uint8Array = credencial.publicKey ?? credencial.credentialPublicKey;

    await this.prisma.$transaction([
      this.prisma.credencial.create({
        data: {
          usuarioId,
          credencialId: idCredencial,
          chavePublica: Buffer.from(chave).toString("base64"),
          contador: credencial.counter ?? 0,
          transportes: (resposta?.response?.transports ?? []).join(","),
          apelido: apelido ?? null,
        },
      }),
      this.prisma.usuario.update({
        where: { id: usuarioId },
        data: { desafioAtual: null },
      }),
    ]);

    return { ok: true };
  }

  async opcoesAutenticacao(usuarioId: string) {
    const credenciais = await this.prisma.credencial.findMany({
      where: { usuarioId },
    });

    if (credenciais.length === 0) {
      throw new BadRequestException({
        mensagem: "Nenhuma biometria cadastrada neste usuário",
        precisaCadastrar: true,
      });
    }

    const opcoes = await generateAuthenticationOptions({
      rpID: this.rpID,
      userVerification: "required",
      allowCredentials: credenciais.map((c) => ({
        id: c.credencialId,
        transports: c.transportes
          ? (c.transportes.split(",").filter(Boolean) as any)
          : undefined,
      })),
    });

    await this.prisma.usuario.update({
      where: { id: usuarioId },
      data: { desafioAtual: opcoes.challenge },
    });

    return opcoes;
  }

  /** Lança exceção se a confirmação não for válida. */
  async confirmarAutenticacao(usuarioId: string, resposta: any) {
    const usuario = await this.prisma.usuario.findUniqueOrThrow({
      where: { id: usuarioId },
    });
    if (!usuario.desafioAtual) {
      throw new UnauthorizedException("Nenhuma confirmação em andamento");
    }

    const credencial = await this.prisma.credencial.findUnique({
      where: { credencialId: resposta?.id },
    });
    if (!credencial || credencial.usuarioId !== usuarioId) {
      throw new UnauthorizedException("Biometria não reconhecida para este usuário");
    }

    let verificacao;
    try {
      verificacao = await verifyAuthenticationResponse({
        response: resposta,
        expectedChallenge: usuario.desafioAtual,
        expectedOrigin: this.origem,
        expectedRPID: this.rpID,
        requireUserVerification: true,
        credential: {
          id: credencial.credencialId,
          publicKey: new Uint8Array(Buffer.from(credencial.chavePublica, "base64")),
          counter: credencial.contador,
        },
      } as any);
    } catch {
      throw new UnauthorizedException("Não consegui validar a biometria");
    }

    if (!verificacao.verified) {
      throw new UnauthorizedException("Biometria não confere");
    }

    // O contador crescente é o que detecta credencial clonada.
    await this.prisma.$transaction([
      this.prisma.credencial.update({
        where: { id: credencial.id },
        data: {
          contador: verificacao.authenticationInfo.newCounter,
          ultimoUso: new Date(),
        },
      }),
      this.prisma.usuario.update({
        where: { id: usuarioId },
        data: { desafioAtual: null },
      }),
    ]);

    return { ok: true };
  }

  async listar(usuarioId: string) {
    const lista = await this.prisma.credencial.findMany({
      where: { usuarioId },
      orderBy: { criadoEm: "desc" },
    });
    return lista.map((c) => ({
      id: c.id,
      apelido: c.apelido,
      criadoEm: c.criadoEm,
      ultimoUso: c.ultimoUso,
    }));
  }

  async remover(usuarioId: string, id: string) {
    await this.prisma.credencial.deleteMany({ where: { id, usuarioId } });
    return { ok: true };
  }
}
