import {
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
      orderBy: { nome: "asc" },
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

  async desativar(usuarioId: string): Promise<UsuarioPublico> {
    // Desativa em vez de apagar: o usuário é dono de eventos no histórico,
    // e o histórico não pode ficar órfão.
    const usuario = await this.prisma.usuario.update({
      where: { id: usuarioId },
      data: { ativo: false },
    });
    return this.semSenha(usuario);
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
