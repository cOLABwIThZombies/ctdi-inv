import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { compare, hash } from "bcryptjs";
import type { CriarUsuario, Login, TrocarSenha, UsuarioPublico } from "@ctdi/shared";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService
  ) {}

  async login(dados: Login) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { email: dados.email },
    });

    // Mesma mensagem para e-mail inexistente e senha errada, de propósito:
    // respostas diferentes permitem descobrir quais e-mails existem.
    const generico = "E-mail ou senha incorretos";
    if (!usuario || !usuario.ativo) throw new UnauthorizedException(generico);

    const confere = await compare(dados.senha, usuario.senhaHash);
    if (!confere) throw new UnauthorizedException(generico);

    const token = await this.jwt.signAsync({
      sub: usuario.id,
      nome: usuario.nome,
      papel: usuario.papel,
    });

    return { token, usuario: this.semSenha(usuario) };
  }

  async criarUsuario(dados: CriarUsuario): Promise<UsuarioPublico> {
    try {
      const usuario = await this.prisma.usuario.create({
        data: {
          nome: dados.nome,
          email: dados.email,
          senhaHash: await hash(dados.senha, 10),
          papel: dados.papel,
        },
      });
      return this.semSenha(usuario);
    } catch (e: any) {
      if (e?.code === "P2002") {
        throw new ConflictException("Já existe um usuário com esse e-mail");
      }
      throw e;
    }
  }

  async listarUsuarios(): Promise<UsuarioPublico[]> {
    const usuarios = await this.prisma.usuario.findMany({
      orderBy: [{ ativo: "desc" }, { nome: "asc" }],
    });
    return usuarios.map((u) => this.semSenha(u));
  }

  async trocarSenha(usuarioId: string, dados: TrocarSenha) {
    const usuario = await this.prisma.usuario.findUniqueOrThrow({
      where: { id: usuarioId },
    });

    const confere = await compare(dados.senhaAtual, usuario.senhaHash);
    if (!confere) throw new UnauthorizedException("Senha atual incorreta");

    await this.prisma.usuario.update({
      where: { id: usuarioId },
      data: { senhaHash: await hash(dados.novaSenha, 10) },
    });

    return { ok: true };
  }

  /**
   * Redefinição pelo administrador, para quem esqueceu a senha.
   * Não exige a senha antiga — quem pede não a tem.
   */
  async redefinirSenha(alvoId: string, novaSenha: string): Promise<UsuarioPublico> {
    const usuario = await this.prisma.usuario.update({
      where: { id: alvoId },
      data: { senhaHash: await hash(novaSenha, 10) },
    });
    return this.semSenha(usuario);
  }

  async definirAtivo(
    alvoId: string,
    ativo: boolean,
    quemPediu: string
  ): Promise<UsuarioPublico> {
    // Sem esta trava, um administrador sozinho consegue se desativar e
    // deixar o sistema sem ninguém que possa criar usuários.
    if (alvoId === quemPediu && !ativo) {
      throw new BadRequestException("Você não pode desativar a si mesmo");
    }

    // Desativa em vez de apagar: o usuário é dono de eventos no
    // histórico, e o histórico não pode ficar órfão.
    const usuario = await this.prisma.usuario.update({
      where: { id: alvoId },
      data: { ativo },
    });
    return this.semSenha(usuario);
  }

  /**
   * Confere a senha sem emitir token. Usada quando alguém confirma uma
   * ação sensível pela senha, em vez da biometria.
   */
  async conferirSenha(usuarioId: string, senha: string) {
    const usuario = await this.prisma.usuario.findUniqueOrThrow({
      where: { id: usuarioId },
    });
    const confere = await compare(senha, usuario.senhaHash);
    if (!confere) throw new UnauthorizedException("Senha incorreta");
    return true;
  }

  private semSenha(u: {
    id: string;
    nome: string;
    email: string;
    papel: string;
    ativo: boolean;
  }): UsuarioPublico {
    return {
      id: u.id,
      nome: u.nome,
      email: u.email,
      papel: u.papel as UsuarioPublico["papel"],
      ativo: u.ativo,
    };
  }
}
